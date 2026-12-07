import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../core/prisma';
import {
  AuthenticatedRequest,
  clearAuthCookie,
  hashPassword,
  requireAuth,
  requirePermission,
  setAuthCookie,
  signAuthToken,
  verifyPassword,
} from '../../core/auth';
import { recordAudit } from '../../core/audit';
import { normalizeEmail, normalizePhone, normalizeWhitespace } from '../../core/normalization';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

authRouter.post('/login', async (req, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    include: {
      role: { include: { permissions: { include: { permission: true } } } },
    },
  });

  if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const authUser = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    roleCode: user.role.code,
    customerId: user.customerId,
    permissions: user.role.permissions.map((rp) => rp.permission.code),
  };

  const token = signAuthToken(authUser);
  setAuthCookie(res, token);

  await recordAudit({
    req,
    actorUserId: user.id,
    action: 'USER_LOGIN',
    resourceType: 'user',
    resourceId: user.id,
  });

  res.json({ user: authUser, token });
});

authRouter.post('/signup', async (req, res: Response) => {
  const signupSchema = z.object({
    fullName: z.string().min(2).max(200),
    organizationName: z.string().min(2).max(255),
    email: z.string().email(),
    mobile: z.string().optional(),
    customerType: z.enum(['recruiter', 'edtech', 'enterprise', 'agency']).default('enterprise'),
    password: z.string().min(8).max(100),
  });
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const emailNorm = normalizeEmail(parsed.data.email);
  const cleanEmail = emailNorm.value ?? parsed.data.email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const customerRole = await prisma.role.findUnique({
    where: { code: 'customer' },
    include: { permissions: { include: { permission: true } } },
  });
  if (!customerRole) {
    res.status(500).json({ error: 'Customer role is not configured.' });
    return;
  }

  const phoneNorm = normalizePhone(parsed.data.mobile);

  const createdUser = await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        organizationName: normalizeWhitespace(parsed.data.organizationName),
        contactPerson: normalizeWhitespace(parsed.data.fullName),
        email: cleanEmail,
        mobileE164: phoneNorm.value,
        customerType: parsed.data.customerType,
        accountStatus: 'active',
      },
    });

    return tx.user.create({
      data: {
        email: cleanEmail,
        fullName: normalizeWhitespace(parsed.data.fullName),
        passwordHash: hashPassword(parsed.data.password),
        roleId: customerRole.id,
        customerId: customer.id,
      },
    });
  });

  const authUser = {
    id: createdUser.id,
    email: createdUser.email,
    fullName: createdUser.fullName,
    roleCode: customerRole.code,
    customerId: createdUser.customerId,
    permissions: customerRole.permissions.map((rp) => rp.permission.code),
  };

  const token = signAuthToken(authUser);
  setAuthCookie(res, token);

  await recordAudit({
    req,
    actorUserId: createdUser.id,
    action: 'USER_SIGNUP',
    resourceType: 'user',
    resourceId: createdUser.id,
    details: { organizationName: parsed.data.organizationName, customerType: parsed.data.customerType },
  });

  res.status(201).json({ user: authUser, token });
});

authRouter.post('/logout', (_req, res: Response) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

// User & Role Management (Super Admin only)
authRouter.get('/roles', requireAuth, requirePermission('users:manage'), async (_req, res: Response) => {
  const roles = await prisma.role.findMany({
    include: { permissions: { include: { permission: true } } },
    orderBy: { code: 'asc' },
  });
  res.json({ roles });
});

authRouter.get('/users', requireAuth, requirePermission('users:manage'), async (_req, res: Response) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      fullName: true,
      isActive: true,
      mfaEnabled: true,
      customerId: true,
      lastLoginAt: true,
      createdAt: true,
      role: { select: { id: true, code: true, name: true } },
      customer: { select: { id: true, organizationName: true, customerUid: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ users });
});

const createUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2),
  password: z.string().min(8),
  roleCode: z.enum(['super_admin', 'customer']),
  customerId: z.string().uuid().nullable().optional(),
});

authRouter.post('/users', requireAuth, requirePermission('users:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const role = await prisma.role.findUnique({ where: { code: parsed.data.roleCode } });
  if (!role) {
    res.status(400).json({ error: 'Unknown role code' });
    return;
  }
  if (parsed.data.roleCode === 'customer' && !parsed.data.customerId) {
    res.status(400).json({ error: 'Customer role requires customerId' });
    return;
  }

  const created = await prisma.user.create({
    data: {
      email: parsed.data.email.toLowerCase(),
      fullName: parsed.data.fullName,
      passwordHash: hashPassword(parsed.data.password),
      roleId: role.id,
      customerId: parsed.data.customerId ?? null,
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      isActive: true,
      role: { select: { code: true, name: true } },
      customerId: true,
    },
  });

  await recordAudit({
    req,
    action: 'USER_CREATED',
    resourceType: 'user',
    resourceId: created.id,
    details: { email: created.email, roleCode: parsed.data.roleCode },
  });

  res.status(201).json({ user: created });
});

authRouter.patch('/users/:id', requireAuth, requirePermission('users:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const bodySchema = z.object({
    isActive: z.boolean().optional(),
    roleCode: z.enum(['super_admin', 'customer']).optional(),
    mfaEnabled: z.boolean().optional(),
  });
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  let roleId: string | undefined;
  if (parsed.data.roleCode) {
    const role = await prisma.role.findUnique({ where: { code: parsed.data.roleCode } });
    if (!role) {
      res.status(400).json({ error: 'Unknown roleCode' });
      return;
    }
    roleId = role.id;
  }

  const updated = await prisma.user.update({
    where: { id: String(req.params.id) },
    data: {
      isActive: parsed.data.isActive,
      mfaEnabled: parsed.data.mfaEnabled,
      roleId,
    },
    select: { id: true, email: true, fullName: true, isActive: true, mfaEnabled: true, role: true },
  });

  await recordAudit({
    req,
    action: 'USER_UPDATED',
    resourceType: 'user',
    resourceId: updated.id,
    details: parsed.data,
  });

  res.json({ user: updated });
});
