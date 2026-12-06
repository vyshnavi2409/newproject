import { Router, Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import {
  canonicalizeLocation,
  extractDomain,
  normalizeCompanyName,
  normalizeWhitespace,
} from '../../core/normalization';
import { recordAudit } from '../../core/audit';

export const companiesRouter = Router();

companiesRouter.get('/', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const categoryCode = normalizeWhitespace(String(req.query.category ?? ''));
  const city = normalizeWhitespace(String(req.query.city ?? ''));
  const companyType = normalizeWhitespace(String(req.query.companyType ?? ''));
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)));

  const where: Prisma.CompanyWhereInput = {
    recordStatus: { not: 'merged' },
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { domain: { contains: q, mode: 'insensitive' } },
            { companyUid: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(companyType ? { companyType: { equals: companyType, mode: 'insensitive' } } : {}),
    ...(categoryCode
      ? {
          categories: {
            some: {
              category: {
                OR: [
                  { code: { equals: categoryCode, mode: 'insensitive' } },
                  { name: { contains: categoryCode, mode: 'insensitive' } },
                ],
              },
            },
          },
        }
      : {}),
    ...(city
      ? {
          locations: {
            some: { location: { city: { equals: city, mode: 'insensitive' } } },
          },
        }
      : {}),
  };

  const [total, items] = await Promise.all([
    prisma.company.count({ where }),
    prisma.company.findMany({
      where,
      include: {
        industry: true,
        hqLocation: true,
        categories: { include: { category: true } },
        locations: { include: { location: true } },
        _count: { select: { hrContacts: true, jobOpenings: true } },
      },
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  res.json({ total, page, limit, items });
});

const companySchema = z.object({
  name: z.string().min(2).max(255),
  website: z.string().nullable().optional(),
  linkedinUrl: z.string().nullable().optional(),
  careersPageUrl: z.string().nullable().optional(),
  industryId: z.string().uuid().nullable().optional(),
  companyType: z.string().nullable().optional(),
  employeeSizeRange: z.string().nullable().optional(),
  hqCity: z.string().optional(),
  hqState: z.string().optional(),
  hqCountry: z.string().default('India'),
  officeCities: z.array(z.object({
    city: z.string(),
    state: z.string().optional(),
    country: z.string().default('India'),
    isHeadquarters: z.boolean().default(false),
  })).default([]),
  categoryIds: z.array(z.string().uuid()).default([]),
  internalRemarks: z.string().nullable().optional(),
});

companiesRouter.post('/', requireAuth, requirePermission('master_db:write'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = companySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  let hqLocationId: string | null = null;
  if (parsed.data.hqCity || parsed.data.hqState) {
    const hqCanon = canonicalizeLocation({
      city: parsed.data.hqCity,
      state: parsed.data.hqState,
      country: parsed.data.hqCountry,
    });
    const loc = await prisma.location.upsert({
      where: { normalizedKey: hqCanon.normalizedKey },
      update: {},
      create: hqCanon,
    });
    hqLocationId = loc.id;
  }

  const domain = extractDomain(parsed.data.website);
  const company = await prisma.company.create({
    data: {
      name: normalizeWhitespace(parsed.data.name),
      normalizedName: normalizeCompanyName(parsed.data.name),
      domain,
      website: parsed.data.website ?? null,
      linkedinUrl: parsed.data.linkedinUrl ?? null,
      careersPageUrl: parsed.data.careersPageUrl ?? null,
      industryId: parsed.data.industryId ?? null,
      companyType: parsed.data.companyType ?? null,
      employeeSizeRange: parsed.data.employeeSizeRange ?? null,
      hqLocationId,
      internalRemarks: parsed.data.internalRemarks ?? null,
      categories: parsed.data.categoryIds.length
        ? { create: parsed.data.categoryIds.map((categoryId) => ({ categoryId })) }
        : undefined,
    },
    include: {
      industry: true,
      hqLocation: true,
      categories: { include: { category: true } },
    },
  });

  // Add HQ + additional office locations
  if (hqLocationId) {
    await prisma.companyLocation.upsert({
      where: { companyId_locationId: { companyId: company.id, locationId: hqLocationId } },
      update: { isHeadquarters: true },
      create: { companyId: company.id, locationId: hqLocationId, isHeadquarters: true, officeLabel: 'Headquarters' },
    });
  }

  for (const off of parsed.data.officeCities) {
    const canon = canonicalizeLocation(off);
    const loc = await prisma.location.upsert({
      where: { normalizedKey: canon.normalizedKey },
      update: {},
      create: canon,
    });
    await prisma.companyLocation.upsert({
      where: { companyId_locationId: { companyId: company.id, locationId: loc.id } },
      update: {},
      create: { companyId: company.id, locationId: loc.id, isHeadquarters: off.isHeadquarters },
    });
  }

  await recordAudit({
    req,
    action: 'COMPANY_CREATED',
    resourceType: 'company',
    resourceId: company.id,
    details: { companyUid: company.companyUid, name: company.name },
  });

  res.status(201).json({ company });
});
