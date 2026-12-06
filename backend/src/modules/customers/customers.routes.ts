import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import { canonicalizeLocation, normalizeEmail, normalizePhone, normalizeWhitespace } from '../../core/normalization';
import { recordAudit } from '../../core/audit';

export const customersRouter = Router();

customersRouter.get('/', requireAuth, requirePermission('customers:manage'), async (req, res: Response) => {
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const customers = await prisma.customer.findMany({
    where: q
      ? {
          OR: [
            { organizationName: { contains: q, mode: 'insensitive' } },
            { contactPerson: { contains: q, mode: 'insensitive' } },
            { customerUid: { contains: q, mode: 'insensitive' } },
          ],
        }
      : undefined,
    include: {
      industry: true,
      location: true,
      _count: { select: { orders: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ customers });
});

customersRouter.get('/:id', requireAuth, requirePermission('customers:manage'), async (req, res: Response) => {
  const customer = await prisma.customer.findUnique({
    where: { id: String(req.params.id) },
    include: {
      industry: true,
      location: true,
      orders: {
        include: { exports: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
  if (!customer) {
    res.status(404).json({ error: 'Customer not found' });
    return;
  }
  res.json({ customer });
});

const customerSchema = z.object({
  organizationName: z.string().min(2).max(255),
  contactPerson: z.string().min(2).max(200),
  email: z.string().email(),
  mobile: z.string().nullable().optional(),
  industryId: z.string().uuid().nullable().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  customerType: z.enum(['recruiter', 'edtech', 'enterprise', 'agency']).default('enterprise'),
  internalRemarks: z.string().nullable().optional(),
});

customersRouter.post('/', requireAuth, requirePermission('customers:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = customerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  let locationId: string | null = null;
  if (parsed.data.city || parsed.data.state) {
    const canon = canonicalizeLocation({ city: parsed.data.city, state: parsed.data.state });
    const loc = await prisma.location.upsert({
      where: { normalizedKey: canon.normalizedKey },
      update: {},
      create: canon,
    });
    locationId = loc.id;
  }

  const emailRes = normalizeEmail(parsed.data.email);
  const phoneRes = normalizePhone(parsed.data.mobile);

  const customer = await prisma.customer.create({
    data: {
      organizationName: normalizeWhitespace(parsed.data.organizationName),
      contactPerson: normalizeWhitespace(parsed.data.contactPerson),
      email: emailRes.value ?? parsed.data.email.toLowerCase(),
      mobileE164: phoneRes.value,
      industryId: parsed.data.industryId ?? null,
      locationId,
      customerType: parsed.data.customerType,
      internalRemarks: parsed.data.internalRemarks ?? null,
    },
  });

  await recordAudit({
    req,
    action: 'CUSTOMER_CREATED',
    resourceType: 'customer',
    resourceId: customer.id,
    details: { customerUid: customer.customerUid, organizationName: customer.organizationName },
  });

  res.status(201).json({ customer });
});
