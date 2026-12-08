import { Router, Response } from 'express';
import { z } from 'zod';
import { EntityType, Prisma } from '@prisma/client';
import { prisma, withRlsContext } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission, requireRoles } from '../../core/auth';
import { executeStructuredSearch, FilterGroup } from '../search/search.service';
import { recordAudit } from '../../core/audit';

export const ordersRouter = Router();

// Customer Portal: View ONLY own orders (enforced by app + PostgreSQL RLS)
ordersRouter.get('/my', requireAuth, requireRoles('customer'), async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user?.customerId) {
    res.status(403).json({ error: 'Customer profile not linked' });
    return;
  }
  const [orders, customer] = await withRlsContext(
    { roleCode: req.user.roleCode, userId: req.user.id, customerId: req.user.customerId },
    (tx) =>
      Promise.all([
        tx.customerOrder.findMany({
          where: { customerId: req.user!.customerId! },
          include: {
            exports: {
              select: {
                id: true,
                datasetUid: true,
                versionNumber: true,
                exportFormat: true,
                approvedFields: true,
                recordCount: true,
                sharedAt: true,
                createdAt: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        tx.customer.findUnique({
          where: { id: req.user!.customerId! },
          select: {
            id: true,
            customerUid: true,
            organizationName: true,
            contactPerson: true,
            email: true,
            mobileE164: true,
            customerType: true,
            accountStatus: true,
            createdAt: true,
          },
        }),
      ])
  );
  res.json({ orders, customer });
});

// Customer Portal: Submit own dataset requirement
ordersRouter.post('/my', requireAuth, requireRoles('customer'), async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user?.customerId) {
    res.status(403).json({ error: 'Customer profile not linked' });
    return;
  }
  const schema = z.object({
    requirementTitle: z.string().min(3).max(255),
    requirementDescription: z.string().min(5),
    targetEntityType: z.enum(['student', 'hr_contact', 'candidate']).default('student'),
    requestedCount: z.number().int().min(1).max(100000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const emptyAst: FilterGroup = { logic: 'AND', conditions: [] };
  const availSearch = await executeStructuredSearch({
    entity: parsed.data.targetEntityType as 'student' | 'hr_contact' | 'candidate',
    filterAst: emptyAst,
    onlyApprovedForSharing: true,
    excludeDuplicates: true,
    page: 1,
    limit: 1,
  });

  const order = await withRlsContext(
    { roleCode: req.user.roleCode, userId: req.user.id, customerId: req.user.customerId },
    (tx) =>
      tx.customerOrder.create({
        data: {
          customerId: req.user!.customerId!,
          requirementTitle: parsed.data.requirementTitle,
          requirementDescription: parsed.data.requirementDescription,
          targetEntityType: parsed.data.targetEntityType as EntityType,
          filterCriteriaJson: emptyAst as unknown as Prisma.InputJsonValue,
          requestedCount: parsed.data.requestedCount,
          availableCount: availSearch.totalCount,
          approvedCount: Math.min(parsed.data.requestedCount, availSearch.totalCount),
          orderStatus: 'submitted',
        },
      })
  );

  res.status(201).json({ order });
});

// Internal Team: List all orders
ordersRouter.get('/', requireAuth, requirePermission('orders:scope'), async (req, res: Response) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const orders = await prisma.customerOrder.findMany({
    where: status ? { orderStatus: status } : undefined,
    include: {
      customer: { select: { id: true, customerUid: true, organizationName: true, contactPerson: true } },
      exports: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ orders });
});

// Internal Team: Create order on behalf of customer
ordersRouter.post('/', requireAuth, requirePermission('orders:scope'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    customerId: z.string().uuid(),
    requirementTitle: z.string().min(3).max(255),
    requirementDescription: z.string().min(5),
    targetEntityType: z.enum(['student', 'hr_contact', 'candidate']),
    filterCriteriaJson: z.record(z.unknown()).default({ logic: 'AND', conditions: [] }),
    approvedColumns: z.array(z.string()).default([]),
    requestedCount: z.number().int().min(1).max(100000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const order = await prisma.customerOrder.create({
    data: {
      customerId: parsed.data.customerId,
      requirementTitle: parsed.data.requirementTitle,
      requirementDescription: parsed.data.requirementDescription,
      targetEntityType: parsed.data.targetEntityType as EntityType,
      filterCriteriaJson: parsed.data.filterCriteriaJson as Prisma.InputJsonValue,
      approvedColumns: parsed.data.approvedColumns,
      requestedCount: parsed.data.requestedCount,
      assignedSalesId: req.user!.id,
      orderStatus: 'scoping',
    },
  });

  await recordAudit({
    req,
    action: 'ORDER_CREATED',
    resourceType: 'customer_order',
    resourceId: order.id,
    details: { orderUid: order.orderUid, customerId: order.customerId },
  });

  res.status(201).json({ order });
});

// Step 2-5: Scope order filters, compute available & sharing-eligible record counts
ordersRouter.post('/:id/scope', requireAuth, requirePermission('orders:scope'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    filterCriteriaJson: z.object({
      logic: z.enum(['AND', 'OR']).default('AND'),
      conditions: z.array(z.any()),
    }),
    approvedColumns: z.array(z.string()).min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const order = await prisma.customerOrder.findUnique({ where: { id: String(req.params.id) } });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const searchRes = await executeStructuredSearch({
    entity: order.targetEntityType as 'student' | 'hr_contact' | 'candidate',
    filterAst: parsed.data.filterCriteriaJson as FilterGroup,
    onlyApprovedForSharing: true,
    excludeDuplicates: true,
    page: 1,
    limit: 10,
  });

  const approvedCount = Math.min(order.requestedCount, searchRes.totalCount);

  const updated = await prisma.customerOrder.update({
    where: { id: order.id },
    data: {
      filterCriteriaJson: parsed.data.filterCriteriaJson as Prisma.InputJsonValue,
      approvedColumns: parsed.data.approvedColumns,
      availableCount: searchRes.totalCount,
      approvedCount,
      orderStatus: 'scoping',
    },
  });

  res.json({ order: updated, previewSample: searchRes.items });
});

// Step 6: Generate Quotation
ordersRouter.patch('/:id/quote', requireAuth, requirePermission('orders:scope'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    quotedAmount: z.number().nonnegative(),
    currency: z.string().length(3).default('INR'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const order = await prisma.customerOrder.update({
    where: { id: String(req.params.id) },
    data: {
      quotedAmount: parsed.data.quotedAmount,
      currency: parsed.data.currency.toUpperCase(),
      orderStatus: 'quoted',
    },
  });

  res.json({ order });
});

// Step 7: Mark Payment Received
ordersRouter.patch('/:id/payment', requireAuth, requirePermission('orders:approve'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    paymentStatus: z.enum(['unpaid', 'invoiced', 'paid', 'refunded']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const order = await prisma.customerOrder.update({
    where: { id: String(req.params.id) },
    data: { paymentStatus: parsed.data.paymentStatus },
  });

  await recordAudit({
    req,
    action: 'ORDER_PAYMENT_UPDATED',
    resourceType: 'customer_order',
    resourceId: order.id,
    details: { paymentStatus: parsed.data.paymentStatus },
  });

  res.json({ order });
});

// Step 8: Super Admin Approve Order
ordersRouter.post('/:id/approve', requireAuth, requirePermission('orders:approve'), async (req: AuthenticatedRequest, res: Response) => {
  const order = await prisma.customerOrder.findUnique({ where: { id: String(req.params.id) } });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  let availableCount = order.availableCount;
  let approvedCount = order.approvedCount;
  if (availableCount === 0) {
    const countCheck = await executeStructuredSearch({
      entity: order.targetEntityType as 'student' | 'hr_contact' | 'candidate',
      filterAst: (order.filterCriteriaJson as unknown as FilterGroup) ?? { logic: 'AND', conditions: [] },
      onlyApprovedForSharing: true,
      excludeDuplicates: true,
      page: 1,
      limit: 1,
    });
    availableCount = countCheck.totalCount;
    approvedCount = Math.min(order.requestedCount, availableCount);
  }

  const updated = await prisma.customerOrder.update({
    where: { id: order.id },
    data: {
      availableCount,
      approvedCount,
      orderStatus: 'approved',
      approvedById: req.user!.id,
      approvedAt: new Date(),
    },
  });

  await recordAudit({
    req,
    action: 'ORDER_APPROVED',
    resourceType: 'customer_order',
    resourceId: order.id,
    details: { orderUid: order.orderUid, approvedColumns: order.approvedColumns },
  });

  res.json({ order: updated });
});
