import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../core/prisma';
import { env } from '../../config/env';
import {
  AuthenticatedRequest,
  AuthUser,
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

async function findOrProvisionGoogleUser(
  req: Request,
  profile: { email: string; name?: string }
): Promise<AuthUser> {
  const cleanEmail = (normalizeEmail(profile.email).value ?? profile.email).toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: cleanEmail },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });

  if (existing) {
    if (!existing.isActive) {
      throw Object.assign(new Error('Account is disabled'), { status: 403 });
    }
    await prisma.user.update({
      where: { id: existing.id },
      data: { lastLoginAt: new Date() },
    });
    await recordAudit({
      req,
      actorUserId: existing.id,
      action: 'USER_GOOGLE_LOGIN',
      resourceType: 'user',
      resourceId: existing.id,
    });
    return {
      id: existing.id,
      email: existing.email,
      fullName: existing.fullName,
      roleCode: existing.role.code,
      customerId: existing.customerId,
      permissions: existing.role.permissions.map((rp) => rp.permission.code),
    };
  }

  const customerRole = await prisma.role.findUnique({
    where: { code: 'customer' },
    include: { permissions: { include: { permission: true } } },
  });
  if (!customerRole) {
    throw Object.assign(new Error('Customer role is not configured'), { status: 500 });
  }

  const displayName = normalizeWhitespace(profile.name || cleanEmail.split('@')[0]);
  const domainPart = cleanEmail.split('@')[1]?.split('.')[0] || 'Organization';
  const orgName = `${displayName} (${domainPart})`;
  const randomPassword = crypto.randomBytes(32).toString('hex');

  const createdUser = await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        organizationName: orgName,
        contactPerson: displayName,
        email: cleanEmail,
        customerType: 'enterprise',
        accountStatus: 'active',
      },
    });
    return tx.user.create({
      data: {
        email: cleanEmail,
        fullName: displayName,
        passwordHash: hashPassword(randomPassword),
        roleId: customerRole.id,
        customerId: customer.id,
        lastLoginAt: new Date(),
      },
    });
  });

  await recordAudit({
    req,
    actorUserId: createdUser.id,
    action: 'USER_GOOGLE_SIGNUP',
    resourceType: 'user',
    resourceId: createdUser.id,
    details: { email: cleanEmail },
  });

  return {
    id: createdUser.id,
    email: createdUser.email,
    fullName: createdUser.fullName,
    roleCode: customerRole.code,
    customerId: createdUser.customerId,
    permissions: customerRole.permissions.map((rp) => rp.permission.code),
  };
}

function getGoogleRedirectUri(req: Request): string {
  if (env.GOOGLE_REDIRECT_URI) return env.GOOGLE_REDIRECT_URI;
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  return `${proto}://${host}/api/v1/auth/google/callback`;
}

// Google OAuth Status
authRouter.get('/google/status', (_req, res: Response) => {
  res.json({
    enabled: Boolean(env.GOOGLE_CLIENT_ID),
    redirectFlowEnabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    clientId: env.GOOGLE_CLIENT_ID || null,
  });
});

// Google OAuth 2.0 Redirect Start
authRouter.get('/google/start', (req: Request, res: Response) => {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    res.redirect('/login?oauth_error=google_not_configured');
    return;
  }
  const state = crypto.randomBytes(24).toString('hex');
  res.cookie('dataintel_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 10 * 60 * 1000,
    path: '/',
  });
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: getGoogleRedirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

// Google OAuth 2.0 Callback
authRouter.get('/google/callback', async (req: Request, res: Response) => {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    res.redirect('/login?oauth_error=google_not_configured');
    return;
  }
  const code = String(req.query.code || '');
  const state = String(req.query.state || '');
  const cookieState = String((req as any).cookies?.dataintel_oauth_state || '');
  res.clearCookie('dataintel_oauth_state', { path: '/' });

  if (!code || !state || !cookieState || state !== cookieState) {
    res.redirect('/login?oauth_error=invalid_state');
    return;
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: getGoogleRedirectUri(req),
        grant_type: 'authorization_code',
      }),
    });
    const tokenJson = (await tokenRes.json()) as any;
    if (!tokenRes.ok || !tokenJson.access_token) {
      res.redirect('/login?oauth_error=token_exchange_failed');
      return;
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = (await userRes.json()) as any;
    if (!userRes.ok || !profile.email || !profile.email_verified) {
      res.redirect('/login?oauth_error=unverified_google_email');
      return;
    }

    const authUser = await findOrProvisionGoogleUser(req, {
      email: profile.email,
      name: profile.name,
    });
    const token = signAuthToken(authUser);
    setAuthCookie(res, token);

    res.redirect(authUser.roleCode === 'customer' ? '/portal' : '/');
  } catch {
    res.redirect('/login?oauth_error=google_auth_failed');
  }
});

// Google Identity Services ID Token Sign-In
authRouter.post('/google', async (req: Request, res: Response) => {
  if (!env.GOOGLE_CLIENT_ID) {
    res.status(503).json({
      error: 'Google Authentication requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend .env.',
    });
    return;
  }
  const schema = z.object({ credential: z.string().min(10) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(parsed.data.credential)}`
    );
    const info = (await verifyRes.json()) as any;
    if (
      !verifyRes.ok ||
      info.aud !== env.GOOGLE_CLIENT_ID ||
      info.email_verified !== 'true' ||
      !info.email
    ) {
      res.status(401).json({ error: 'Invalid or unverified Google credential.' });
      return;
    }

    const authUser = await findOrProvisionGoogleUser(req, {
      email: info.email,
      name: info.name,
    });
    const token = signAuthToken(authUser);
    setAuthCookie(res, token);
    res.json({ user: authUser, token });
  } catch (err: any) {
    res.status(err.status ?? 500).json({ error: err.message || 'Google sign-in failed' });
  }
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
