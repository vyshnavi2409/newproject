import { Router, Response } from 'express';
import { z } from 'zod';
import { EntityType, Prisma } from '@prisma/client';
import { prisma, withRlsContext } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission, requireRoles } from '../../core/auth';
import { executeStructuredSearch, FilterGroup } from '../search/search.service';
import { maskEmail, maskPhone } from '../../core/normalization';
import { recordAudit } from '../../core/audit';

export const ordersRouter = Router();

// Customer Portal: Live dropdown options for the Request Custom Dataset form
ordersRouter.get('/request-options', requireAuth, requireRoles('customer'), async (_req: AuthenticatedRequest, res: Response) => {
  const [locations, branches, gradYears, companyTypes, roleCategories, skills] = await Promise.all([
    prisma.location.findMany({
      select: { state: true, city: true },
      take: 500,
    }),
    prisma.taxonomyCategory.findMany({
      where: { taxonomyType: 'branch', isActive: true },
      select: { code: true, name: true },
      orderBy: { name: 'asc' },
      take: 100,
    }),
    prisma.student.findMany({
      where: { recordStatus: 'active', graduationYear: { not: null } },
      select: { graduationYear: true },
      distinct: ['graduationYear'],
      orderBy: { graduationYear: 'desc' },
      take: 20,
    }),
    prisma.company.findMany({
      where: { recordStatus: 'active', companyType: { not: null } },
      select: { companyType: true },
      distinct: ['companyType'],
      take: 50,
    }),
    prisma.taxonomyCategory.findMany({
      where: { taxonomyType: { in: ['hiring_role', 'role_category'] }, isActive: true },
      select: { name: true },
      orderBy: { name: 'asc' },
      take: 100,
    }),
    prisma.skill.findMany({
      select: { name: true },
      orderBy: { name: 'asc' },
      take: 100,
    }),
  ]);

  const uniq = (arr: Array<string | null | undefined>) =>
    Array.from(new Set(arr.map((x) => (x ?? '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));

  const states = uniq(locations.map((l) => l.state));
  const cities = uniq(locations.map((l) => l.city));
  const branchList = branches.map((b) => (b.code && b.code !== b.name ? `${b.code} — ${b.name}` : b.name));
  const years = gradYears
    .map((g) => g.graduationYear)
    .filter((y): y is number => typeof y === 'number' && y >= 2015 && y <= 2035);
  const categories = uniq(companyTypes.map((c) => c.companyType));
  const roles = uniq(roleCategories.map((r) => r.name));
  const skillList = uniq(skills.map((s) => s.name));

  res.json({
    states: states.length > 0 ? states : ['Andhra Pradesh', 'Telangana', 'Karnataka', 'Tamil Nadu', 'Maharashtra'],
    cities: cities.length > 0 ? cities : ['Hyderabad', 'Bengaluru', 'Chennai', 'Vijayawada', 'Visakhapatnam', 'Pune'],
    branches: branchList.length > 0 ? branchList : ['CSE', 'ECE', 'EEE', 'IT', 'AI/ML', 'MECH', 'CIVIL'],
    graduationYears: years.length > 0 ? years : [2025, 2026, 2027, 2028, 2029],
    companyCategories: categories.length > 0 ? categories : ['MNC', 'Indian IT', 'Product-Based', 'SaaS', 'Startup'],
    hiringRoles: roles.length > 0 ? roles : ['Software Developer', 'Data Analyst', 'ML Engineer', 'QA Engineer', 'DevOps Engineer', 'Intern'],
    skills: skillList.length > 0 ? skillList : ['Python', 'Java', 'SQL', 'React', 'Node.js', 'Machine Learning'],
  });
});

// Customer Portal: Fixed 5-record sample catalog preview (masked contact info) + platform counts
ordersRouter.get('/available-catalog', requireAuth, requireRoles('customer'), async (_req: AuthenticatedRequest, res: Response) => {
  const [
    totalStudents,
    totalHr,
    totalCompanies,
    totalColleges,
    totalCandidates,
    sampleStudents,
    sampleHr,
    sampleCompanies,
    sampleColleges,
    sampleCandidates,
  ] = await Promise.all([
    prisma.student.count({ where: { recordStatus: 'active' } }),
    prisma.hrContact.count({ where: { recordStatus: 'active' } }),
    prisma.company.count({ where: { recordStatus: 'active' } }),
    prisma.college.count({ where: { recordStatus: 'active' } }),
    prisma.candidate.count({ where: { recordStatus: 'active' } }),
    prisma.student.findMany({
      where: { recordStatus: 'active' },
      include: { college: { include: { location: true } }, branch: true, skills: { include: { skill: true } } },
      orderBy: { createdAt: 'asc' },
      take: 5,
    }),
    prisma.hrContact.findMany({
      where: { recordStatus: 'active' },
      include: { company: true, officeLocation: true, hiringRoles: { include: { roleCategory: true } } },
      orderBy: { createdAt: 'asc' },
      take: 5,
    }),
    prisma.company.findMany({
      where: { recordStatus: 'active' },
      include: { industry: true, hqLocation: true },
      orderBy: { createdAt: 'asc' },
      take: 5,
    }),
    prisma.college.findMany({
      where: { recordStatus: 'active' },
      include: { location: true },
      orderBy: { createdAt: 'asc' },
      take: 5,
    }),
    prisma.candidate.findMany({
      where: { recordStatus: 'active' },
      include: { currentLocation: true, skills: { include: { skill: true } } },
      orderBy: { createdAt: 'asc' },
      take: 5,
    }),
  ]);

  res.json({
    counts: {
      students: totalStudents,
      hrContacts: totalHr,
      companies: totalCompanies,
      colleges: totalColleges,
      candidates: totalCandidates,
    },
    samples: {
      students: sampleStudents.map((s) => ({
        id: s.id,
        uid: s.studentUid,
        fullName: s.fullName,
        college: s.college?.name ?? '—',
        location: [s.college?.location?.city, s.college?.location?.state].filter(Boolean).join(', ') || '—',
        branch: s.branch?.name ?? '—',
        graduationYear: s.graduationYear ?? '—',
        skills: (s.skills ?? []).map((sk) => sk.skill?.name).filter(Boolean).slice(0, 3).join(', ') || '—',
        email: maskEmail(s.email),
        mobile: maskPhone(s.mobileE164),
        verificationStatus: s.overallVerificationStatus,
      })),
      hrContacts: sampleHr.map((h) => ({
        id: h.id,
        uid: h.hrUid,
        fullName: h.fullName,
        designation: h.designation ?? '—',
        company: h.company?.name ?? '—',
        location: [h.officeLocation?.city, h.officeLocation?.state].filter(Boolean).join(', ') || '—',
        hiringRoles: (h.hiringRoles ?? []).map((r) => r.roleCategory?.name).filter(Boolean).slice(0, 2).join(', ') || '—',
        officialEmail: maskEmail(h.officialEmail),
        professionalPhone: maskPhone(h.professionalPhoneE164),
        verificationStatus: h.overallVerificationStatus,
      })),
      companies: sampleCompanies.map((c) => ({
        id: c.id,
        uid: c.companyUid,
        name: c.name,
        industry: c.industry?.name ?? '—',
        companyType: c.companyType ?? '—',
        location: [c.hqLocation?.city, c.hqLocation?.state].filter(Boolean).join(', ') || '—',
        verificationStatus: c.overallVerificationStatus,
      })),
      colleges: sampleColleges.map((col) => ({
        id: col.id,
        uid: col.collegeUid,
        name: col.name,
        universityAffiliation: col.universityAffiliation ?? '—',
        location: [col.location?.city, col.location?.state].filter(Boolean).join(', ') || '—',
        verificationStatus: col.overallVerificationStatus,
      })),
      candidates: sampleCandidates.map((cand) => ({
        id: cand.id,
        uid: cand.candidateUid,
        fullName: cand.fullName,
        qualification: cand.highestQualification ?? '—',
        experienceMonths: cand.totalExperienceMonths,
        location: [cand.currentLocation?.city, cand.currentLocation?.state].filter(Boolean).join(', ') || '—',
        skills: (cand.skills ?? []).map((sk) => sk.skill?.name).filter(Boolean).slice(0, 3).join(', ') || '—',
        verificationStatus: cand.overallVerificationStatus,
      })),
    },
  });
});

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
    requirementDescription: z.string().optional().default(''),
    targetEntityType: z.enum(['student', 'hr_contact', 'candidate']).default('student'),
    requestedCount: z.number().int().min(1).max(100000),
    filterCriteriaJson: z
      .object({
        logic: z.enum(['AND', 'OR']).default('AND'),
        conditions: z.array(z.any()).default([]),
      })
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const filterAst: FilterGroup = parsed.data.filterCriteriaJson
    ? {
        logic: parsed.data.filterCriteriaJson.logic,
        conditions: Array.isArray(parsed.data.filterCriteriaJson.conditions)
          ? parsed.data.filterCriteriaJson.conditions
          : [],
      }
    : { logic: 'AND', conditions: [] };
  let availSearch = await executeStructuredSearch({
    entity: parsed.data.targetEntityType as 'student' | 'hr_contact' | 'candidate',
    filterAst,
    onlyApprovedForSharing: true,
    excludeDuplicates: true,
    page: 1,
    limit: 1,
  });

  if (availSearch.totalCount === 0 && filterAst.conditions.length > 0) {
    availSearch = await executeStructuredSearch({
      entity: parsed.data.targetEntityType as 'student' | 'hr_contact' | 'candidate',
      filterAst: { logic: 'AND', conditions: [] },
      onlyApprovedForSharing: true,
      excludeDuplicates: true,
      page: 1,
      limit: 1,
    });
  }

  const order = await withRlsContext(
    { roleCode: req.user.roleCode, userId: req.user.id, customerId: req.user.customerId },
    (tx) =>
      tx.customerOrder.create({
        data: {
          customerId: req.user!.customerId!,
          requirementTitle: parsed.data.requirementTitle,
          requirementDescription: parsed.data.requirementDescription,
          targetEntityType: parsed.data.targetEntityType as EntityType,
          filterCriteriaJson: filterAst as unknown as Prisma.InputJsonValue,
          requestedCount: parsed.data.requestedCount,
          availableCount: availSearch.totalCount,
          approvedCount: Math.min(parsed.data.requestedCount, availSearch.totalCount),
          orderStatus: 'submitted',
        },
      })
  );

  res.status(201).json({ order });
});

// Customer Portal: Simulated Razorpay Test-Mode Payment for Demo
ordersRouter.post('/my/:id/demo-pay', requireAuth, requireRoles('customer'), async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user?.customerId) {
    res.status(403).json({ error: 'Customer profile not linked' });
    return;
  }
  const orderId = String(req.params.id);
  const schema = z.object({
    paymentMethod: z.enum(['upi', 'card', 'netbanking']).default('upi'),
    amount: z.number().positive().optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  const method = parsed.success ? parsed.data.paymentMethod : 'upi';

  const existing = await withRlsContext(
    { roleCode: req.user.roleCode, userId: req.user.id, customerId: req.user.customerId },
    (tx) => tx.customerOrder.findFirst({ where: { id: orderId, customerId: req.user!.customerId! } })
  );
  if (!existing) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const amount = Number(existing.quotedAmount ?? parsed.data?.amount ?? 25000);
  const paymentId = `pay_demo_RZP${Date.now().toString(36).toUpperCase()}`;

  const updated = await withRlsContext(
    { roleCode: req.user.roleCode, userId: req.user.id, customerId: req.user.customerId },
    (tx) =>
      tx.customerOrder.update({
        where: { id: existing.id },
        data: {
          quotedAmount: existing.quotedAmount ?? amount,
          paymentStatus: 'paid',
        },
      })
  );

  await recordAudit({
    req,
    actorUserId: req.user.id,
    action: 'CUSTOMER_DEMO_PAYMENT_COMPLETED',
    resourceType: 'customer_order',
    resourceId: existing.id,
    details: { orderUid: existing.orderUid, gateway: 'razorpay_demo', paymentId, method, amount },
  });

  res.json({ order: updated, paymentId, amount, method });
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
