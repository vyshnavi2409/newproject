import { Router, Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import { canonicalizeLocation, normalizeWhitespace } from '../../core/normalization';
import { recordAudit } from '../../core/audit';

export const taxonomyRouter = Router();

// Locations
taxonomyRouter.get('/locations', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const state = normalizeWhitespace(String(req.query.state ?? ''));
  const locations = await prisma.location.findMany({
    where: {
      ...(state ? { state: { equals: state, mode: 'insensitive' } } : {}),
      ...(q
        ? {
            OR: [
              { city: { contains: q, mode: 'insensitive' } },
              { district: { contains: q, mode: 'insensitive' } },
              { state: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: [{ state: 'asc' }, { district: 'asc' }, { city: 'asc' }],
    take: 100,
  });
  res.json({ locations });
});

taxonomyRouter.post('/locations', requireAuth, requirePermission('taxonomy:manage'), async (req, res: Response) => {
  const schema = z.object({
    country: z.string().default('India'),
    state: z.string().nullable().optional(),
    district: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    pincode: z.string().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const canon = canonicalizeLocation(parsed.data);
  const location = await prisma.location.upsert({
    where: { normalizedKey: canon.normalizedKey },
    update: { pincode: canon.pincode ?? undefined },
    create: canon,
  });
  res.status(201).json({ location });
});

// Configurable Categories (company_category, industry, degree, branch, specialization, job_role)
taxonomyRouter.get('/categories', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const type = req.query.type ? String(req.query.type) : undefined;
  const categories = await prisma.taxonomyCategory.findMany({
    where: {
      ...(type ? { taxonomyType: type } : {}),
      isActive: true,
    },
    orderBy: [{ taxonomyType: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
  });
  res.json({ categories });
});

taxonomyRouter.post('/categories', requireAuth, requirePermission('taxonomy:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    taxonomyType: z.string().min(2).max(60),
    code: z.string().min(1).max(80),
    name: z.string().min(1).max(150),
    parentId: z.string().uuid().nullable().optional(),
    sortOrder: z.number().int().default(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const normalizedName = normalizeWhitespace(parsed.data.name).toLowerCase();
  const category = await prisma.taxonomyCategory.upsert({
    where: {
      taxonomyType_normalizedName: {
        taxonomyType: parsed.data.taxonomyType,
        normalizedName,
      },
    },
    update: { isActive: true, name: parsed.data.name, code: parsed.data.code.toUpperCase() },
    create: {
      taxonomyType: parsed.data.taxonomyType,
      code: parsed.data.code.toUpperCase(),
      name: normalizeWhitespace(parsed.data.name),
      normalizedName,
      parentId: parsed.data.parentId ?? null,
      sortOrder: parsed.data.sortOrder,
    },
  });
  await recordAudit({
    req,
    action: 'CATEGORY_UPSERTED',
    resourceType: 'taxonomy_category',
    resourceId: category.id,
    details: { taxonomyType: category.taxonomyType, name: category.name },
  });
  res.status(201).json({ category });
});

// Skills Catalog
taxonomyRouter.get('/skills', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const skills = await prisma.skill.findMany({
    where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
    orderBy: { name: 'asc' },
    take: 200,
  });
  res.json({ skills });
});

taxonomyRouter.post('/skills', requireAuth, requirePermission('taxonomy:manage'), async (req, res: Response) => {
  const schema = z.object({
    name: z.string().min(1).max(120),
    skillType: z.enum(['programming_language', 'technical_skill', 'tool', 'certification', 'soft_skill']).default('technical_skill'),
    aliases: z.array(z.string()).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const name = normalizeWhitespace(parsed.data.name);
  const skill = await prisma.skill.upsert({
    where: { normalizedName: name.toLowerCase() },
    update: { aliases: parsed.data.aliases },
    create: {
      name,
      normalizedName: name.toLowerCase(),
      skillType: parsed.data.skillType,
      aliases: parsed.data.aliases.map((a) => a.toLowerCase()),
    },
  });
  res.status(201).json({ skill });
});

// Data Sources
taxonomyRouter.get('/sources', requireAuth, requirePermission('master_db:read'), async (_req, res: Response) => {
  const sources = await prisma.dataSource.findMany({ orderBy: { name: 'asc' } });
  res.json({ sources });
});

taxonomyRouter.post('/sources', requireAuth, requirePermission('taxonomy:manage'), async (req, res: Response) => {
  const schema = z.object({
    name: z.string().min(2).max(150),
    sourceType: z.enum([
      'whatsapp', 'apply_cloud', 'college_database', 'excel_import',
      'csv_import', 'google_sheets', 'manual_entry', 'external_api',
    ]),
    reliabilityScore: z.number().int().min(0).max(100).default(75),
    authorizationNotes: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const source = await prisma.dataSource.create({ data: parsed.data });
  res.status(201).json({ source });
});

// Extensible Dataset Domains (Future Categories without rebuilding app)
taxonomyRouter.get('/domains', requireAuth, requirePermission('master_db:read'), async (_req, res: Response) => {
  const domains = await prisma.datasetDomain.findMany({
    where: { isActive: true },
    include: { _count: { select: { records: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ domains });
});

taxonomyRouter.post('/domains', requireAuth, requirePermission('taxonomy:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    code: z.string().min(2).max(60),
    name: z.string().min(2).max(150),
    description: z.string().optional(),
    fieldSchemaJson: z.array(z.object({
      key: z.string(),
      label: z.string(),
      type: z.enum(['text', 'number', 'date', 'boolean', 'select']),
      required: z.boolean().default(false),
    })).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const domain = await prisma.datasetDomain.create({
    data: {
      code: parsed.data.code.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
      name: parsed.data.name,
      description: parsed.data.description,
      fieldSchemaJson: parsed.data.fieldSchemaJson as Prisma.InputJsonValue,
    },
  });
  await recordAudit({
    req,
    action: 'DATASET_DOMAIN_CREATED',
    resourceType: 'dataset_domain',
    resourceId: domain.id,
    details: { code: domain.code, name: domain.name },
  });
  res.status(201).json({ domain });
});

// Records inside Extensible Dataset Domains
taxonomyRouter.get('/domains/:domainId/records', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const domainId = String(req.params.domainId);
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const records = await prisma.customDomainRecord.findMany({
    where: {
      domainId,
      recordStatus: { not: 'merged' },
      ...(q ? { primaryName: { contains: q, mode: 'insensitive' } } : {}),
    },
    include: { location: true, primarySource: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json({ records });
});

taxonomyRouter.post('/domains/:domainId/records', requireAuth, requirePermission('master_db:write'), async (req, res: Response) => {
  const domainId = String(req.params.domainId);
  const schema = z.object({
    primaryName: z.string().min(1).max(255),
    email: z.string().optional(),
    mobileE164: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    attributes: z.record(z.unknown()).default({}),
    sharingEligibility: z.enum(['approved_all', 'approved_restricted', 'internal_only', 'blocked']).default('internal_only'),
  });
  const parsed = schema.safeParse(req.body);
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

  const recordUid = `DOM-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 900 + 100)}`;
  const record = await prisma.customDomainRecord.create({
    data: {
      domainId,
      recordUid,
      primaryName: normalizeWhitespace(parsed.data.primaryName),
      email: parsed.data.email ?? null,
      mobileE164: parsed.data.mobileE164 ?? null,
      locationId,
      attributes: parsed.data.attributes as Prisma.InputJsonValue,
      sharingEligibility: parsed.data.sharingEligibility,
    },
    include: { location: true },
  });
  res.status(201).json({ record });
});
