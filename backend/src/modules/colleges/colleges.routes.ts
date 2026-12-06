import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import {
  canonicalizeLocation,
  normalizeCollegeName,
  normalizeEmail,
  normalizePhone,
  normalizeWhitespace,
} from '../../core/normalization';
import { recordAudit } from '../../core/audit';

export const collegesRouter = Router();

collegesRouter.get('/', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const state = normalizeWhitespace(String(req.query.state ?? ''));
  const district = normalizeWhitespace(String(req.query.district ?? ''));
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)));

  const where = {
    recordStatus: { not: 'merged' as const },
    ...(q ? { name: { contains: q, mode: 'insensitive' as const } } : {}),
    ...(state || district
      ? {
          location: {
            ...(state ? { state: { equals: state, mode: 'insensitive' as const } } : {}),
            ...(district ? { district: { equals: district, mode: 'insensitive' as const } } : {}),
          },
        }
      : {}),
  };

  const [total, items] = await Promise.all([
    prisma.college.count({ where }),
    prisma.college.findMany({
      where,
      include: {
        location: true,
        departments: { include: { degree: true, branch: true } },
        _count: { select: { students: true } },
      },
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  res.json({ total, page, limit, items });
});

const collegeSchema = z.object({
  name: z.string().min(2).max(255),
  address: z.string().optional(),
  universityAffiliation: z.string().optional(),
  collegeType: z.string().default('Engineering'),
  website: z.string().optional(),
  placementCellEmail: z.string().optional(),
  placementCellPhone: z.string().optional(),
  city: z.string().optional(),
  district: z.string().optional(),
  state: z.string().optional(),
  country: z.string().default('India'),
  pincode: z.string().optional(),
  departments: z.array(z.object({
    degreeId: z.string().uuid().nullable().optional(),
    branchId: z.string().uuid(),
    intakeSize: z.number().int().positive().optional(),
  })).optional(),
});

collegesRouter.post('/', requireAuth, requirePermission('master_db:write'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = collegeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const locCanon = canonicalizeLocation(parsed.data);
  const location = await prisma.location.upsert({
    where: { normalizedKey: locCanon.normalizedKey },
    update: {},
    create: locCanon,
  });

  const emailNorm = normalizeEmail(parsed.data.placementCellEmail);
  const phoneNorm = normalizePhone(parsed.data.placementCellPhone);

  const college = await prisma.college.create({
    data: {
      name: normalizeWhitespace(parsed.data.name),
      normalizedName: normalizeCollegeName(parsed.data.name),
      locationId: location.id,
      address: parsed.data.address,
      universityAffiliation: parsed.data.universityAffiliation,
      collegeType: parsed.data.collegeType,
      website: parsed.data.website,
      placementCellEmail: emailNorm.value,
      placementCellPhone: phoneNorm.value,
      departments: parsed.data.departments?.length
        ? { create: parsed.data.departments }
        : undefined,
    },
    include: { location: true, departments: { include: { degree: true, branch: true } } },
  });

  await recordAudit({
    req,
    action: 'COLLEGE_CREATED',
    resourceType: 'college',
    resourceId: college.id,
    details: { collegeUid: college.collegeUid, name: college.name },
  });

  res.status(201).json({ college });
});

collegesRouter.patch('/:id', requireAuth, requirePermission('master_db:write'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = collegeSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  let locationId: string | undefined;
  if (parsed.data.city || parsed.data.district || parsed.data.state) {
    const locCanon = canonicalizeLocation(parsed.data);
    const location = await prisma.location.upsert({
      where: { normalizedKey: locCanon.normalizedKey },
      update: {},
      create: locCanon,
    });
    locationId = location.id;
  }

  const updated = await prisma.college.update({
    where: { id: String(req.params.id) },
    data: {
      name: parsed.data.name ? normalizeWhitespace(parsed.data.name) : undefined,
      normalizedName: parsed.data.name ? normalizeCollegeName(parsed.data.name) : undefined,
      locationId,
      address: parsed.data.address,
      universityAffiliation: parsed.data.universityAffiliation,
      collegeType: parsed.data.collegeType,
      website: parsed.data.website,
      placementCellEmail: parsed.data.placementCellEmail ? normalizeEmail(parsed.data.placementCellEmail).value : undefined,
      placementCellPhone: parsed.data.placementCellPhone ? normalizePhone(parsed.data.placementCellPhone).value : undefined,
    },
    include: { location: true },
  });

  res.json({ college: updated });
});
