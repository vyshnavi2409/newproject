import { Router, Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, canViewUnmaskedPii, requireAuth, requirePermission } from '../../core/auth';
import {
  canonicalizeLocation,
  maskEmail,
  maskPhone,
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
  normalizeWhitespace,
} from '../../core/normalization';
import { recordAudit } from '../../core/audit';

export const hrRouter = Router();

function serializeHr(hr: any, unmasked: boolean) {
  return {
    ...hr,
    officialEmail: unmasked ? hr.officialEmail : maskEmail(hr.officialEmail),
    professionalPhoneE164: unmasked ? hr.professionalPhoneE164 : maskPhone(hr.professionalPhoneE164),
  };
}

hrRouter.get('/', requireAuth, requirePermission('master_db:read'), async (req: AuthenticatedRequest, res: Response) => {
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const city = normalizeWhitespace(String(req.query.city ?? ''));
  const companyCategory = normalizeWhitespace(String(req.query.companyCategory ?? ''));
  const hiringRole = normalizeWhitespace(String(req.query.hiringRole ?? ''));
  const verificationStatus = req.query.verificationStatus ? String(req.query.verificationStatus) : undefined;
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)));

  const where: Prisma.HrContactWhereInput = {
    recordStatus: { not: 'merged' },
    ...(req.user!.roleCode === 'sales_crm'
      ? { sharingEligibility: { in: ['approved_all', 'approved_restricted'] } }
      : {}),
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: 'insensitive' } },
            { designation: { contains: q, mode: 'insensitive' } },
            { hrUid: { contains: q, mode: 'insensitive' } },
            { company: { name: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : {}),
    ...(city ? { officeLocation: { city: { equals: city, mode: 'insensitive' } } } : {}),
    ...(companyCategory
      ? {
          company: {
            OR: [
              { companyType: { equals: companyCategory, mode: 'insensitive' } },
              {
                categories: {
                  some: {
                    category: {
                      OR: [
                        { code: { equals: companyCategory, mode: 'insensitive' } },
                        { name: { contains: companyCategory, mode: 'insensitive' } },
                      ],
                    },
                  },
                },
              },
            ],
          },
        }
      : {}),
    ...(hiringRole
      ? {
          hiringRoles: {
            some: {
              roleCategory: { name: { contains: hiringRole, mode: 'insensitive' } },
            },
          },
        }
      : {}),
    ...(verificationStatus ? { overallVerificationStatus: verificationStatus as any } : {}),
  };

  const [total, rawItems] = await Promise.all([
    prisma.hrContact.count({ where }),
    prisma.hrContact.findMany({
      where,
      include: {
        company: { include: { industry: true, categories: { include: { category: true } } } },
        officeLocation: true,
        hiringRoles: { include: { roleCategory: true } },
        primarySource: true,
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  const unmasked = canViewUnmaskedPii(req.user!);
  res.json({
    total,
    page,
    limit,
    items: rawItems.map((h) => serializeHr(h, unmasked)),
  });
});

const hrSchema = z.object({
  fullName: z.string().min(2).max(200),
  designation: z.string().nullable().optional(),
  department: z.string().nullable().optional(),
  companyId: z.string().uuid(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().default('India'),
  officialEmail: z.string().nullable().optional(),
  professionalPhone: z.string().nullable().optional(),
  linkedinUrl: z.string().nullable().optional(),
  hiringSpecialization: z.string().nullable().optional(),
  hiringExperienceYears: z.number().int().min(0).max(60).nullable().optional(),
  hiringRoleIds: z.array(z.string().uuid()).default([]),
  primarySourceId: z.string().uuid().nullable().optional(),
  sharingEligibility: z.enum(['approved_all', 'approved_restricted', 'internal_only', 'blocked']).default('internal_only'),
  internalRemarks: z.string().nullable().optional(),
});

hrRouter.post('/', requireAuth, requirePermission('master_db:write'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = hrSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const emailRes = normalizeEmail(parsed.data.officialEmail);
  if (emailRes.error) {
    res.status(400).json({ error: emailRes.error });
    return;
  }
  const phoneRes = normalizePhone(parsed.data.professionalPhone);
  if (phoneRes.error) {
    res.status(400).json({ error: phoneRes.error });
    return;
  }

  let officeLocationId: string | null = null;
  if (parsed.data.city || parsed.data.state) {
    const canon = canonicalizeLocation({
      city: parsed.data.city,
      state: parsed.data.state,
      country: parsed.data.country,
    });
    const loc = await prisma.location.upsert({
      where: { normalizedKey: canon.normalizedKey },
      update: {},
      create: canon,
    });
    officeLocationId = loc.id;
  }

  let sourceId = parsed.data.primarySourceId ?? null;
  if (!sourceId) {
    const manualSrc = await prisma.dataSource.findFirst({ where: { sourceType: 'manual_entry' } });
    sourceId = manualSrc?.id ?? null;
  }

  const hr = await prisma.hrContact.create({
    data: {
      fullName: normalizeWhitespace(parsed.data.fullName),
      normalizedName: normalizePersonName(parsed.data.fullName),
      designation: parsed.data.designation ?? null,
      department: parsed.data.department ?? null,
      companyId: parsed.data.companyId,
      officeLocationId,
      officialEmail: emailRes.value,
      professionalPhoneE164: phoneRes.value,
      linkedinUrl: parsed.data.linkedinUrl ?? null,
      hiringSpecialization: parsed.data.hiringSpecialization ?? null,
      hiringExperienceYears: parsed.data.hiringExperienceYears ?? null,
      primarySourceId: sourceId,
      sharingEligibility: parsed.data.sharingEligibility,
      internalRemarks: parsed.data.internalRemarks ?? null,
      hiringRoles: parsed.data.hiringRoleIds.length
        ? { create: parsed.data.hiringRoleIds.map((roleCategoryId) => ({ roleCategoryId })) }
        : undefined,
    },
    include: { company: true, officeLocation: true, hiringRoles: { include: { roleCategory: true } } },
  });

  if (sourceId) {
    await prisma.recordProvenance.create({
      data: {
        entityType: 'hr_contact',
        entityId: hr.id,
        sourceId,
        importedById: req.user!.id,
      },
    });
  }

  await recordAudit({
    req,
    action: 'HR_CREATED',
    resourceType: 'hr_contact',
    resourceId: hr.id,
    details: { hrUid: hr.hrUid, companyId: hr.companyId },
  });

  res.status(201).json({ hrContact: hr });
});
