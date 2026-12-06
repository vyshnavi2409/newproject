import { Router, Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, canViewUnmaskedPii, requireAuth, requirePermission } from '../../core/auth';
import {
  maskEmail,
  maskPhone,
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
  normalizeWhitespace,
} from '../../core/normalization';
import { recordAudit } from '../../core/audit';

export const studentsRouter = Router();

function serializeStudent(s: any, unmasked: boolean) {
  return {
    ...s,
    email: unmasked ? s.email : maskEmail(s.email),
    mobileE164: unmasked ? s.mobileE164 : maskPhone(s.mobileE164),
    altMobileE164: unmasked ? s.altMobileE164 : maskPhone(s.altMobileE164),
  };
}

studentsRouter.get('/', requireAuth, requirePermission('master_db:read'), async (req: AuthenticatedRequest, res: Response) => {
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const state = normalizeWhitespace(String(req.query.state ?? ''));
  const district = normalizeWhitespace(String(req.query.district ?? ''));
  const branchCode = normalizeWhitespace(String(req.query.branch ?? ''));
  const year = req.query.year ? Number(req.query.year) : undefined;
  const graduationYear = req.query.graduationYear ? Number(req.query.graduationYear) : undefined;
  const verificationStatus = req.query.verificationStatus ? String(req.query.verificationStatus) : undefined;
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)));

  const where: Prisma.StudentWhereInput = {
    recordStatus: { not: 'merged' },
    ...(req.user!.roleCode === 'sales_crm'
      ? { sharingEligibility: { in: ['approved_all', 'approved_restricted'] } }
      : {}),
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: 'insensitive' } },
            { studentUid: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            { college: { name: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : {}),
    ...(state || district
      ? {
          college: {
            location: {
              ...(state ? { state: { equals: state, mode: 'insensitive' } } : {}),
              ...(district ? { district: { equals: district, mode: 'insensitive' } } : {}),
            },
          },
        }
      : {}),
    ...(branchCode ? { branch: { code: { equals: branchCode, mode: 'insensitive' } } } : {}),
    ...(year ? { currentYearOfStudy: year } : {}),
    ...(graduationYear ? { graduationYear } : {}),
    ...(verificationStatus ? { overallVerificationStatus: verificationStatus as any } : {}),
  };

  const [total, rawItems] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      include: {
        college: { include: { location: true } },
        degree: true,
        branch: true,
        specialization: true,
        primarySource: true,
        skills: { include: { skill: true } },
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
    items: rawItems.map((s) => serializeStudent(s, unmasked)),
  });
});

studentsRouter.get('/:id', requireAuth, requirePermission('master_db:read'), async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      college: { include: { location: true } },
      degree: true,
      branch: true,
      specialization: true,
      primarySource: true,
      skills: { include: { skill: true } },
      certifications: true,
      experiences: true,
      preferredLocations: { include: { location: true } },
    },
  });
  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  const [provenances, fieldVerifications] = await Promise.all([
    prisma.recordProvenance.findMany({
      where: { entityType: 'student', entityId: id },
      include: { source: true, importedBy: { select: { id: true, fullName: true, email: true } } },
      orderBy: { collectedAt: 'desc' },
    }),
    prisma.fieldVerification.findMany({
      where: { entityType: 'student', entityId: id },
    }),
  ]);

  const unmasked = canViewUnmaskedPii(req.user!);
  res.json({
    student: serializeStudent(student, unmasked),
    provenances,
    fieldVerifications,
  });
});

const studentSchema = z.object({
  fullName: z.string().min(2).max(200),
  email: z.string().nullable().optional(),
  mobile: z.string().nullable().optional(),
  altMobile: z.string().nullable().optional(),
  collegeId: z.string().uuid().nullable().optional(),
  degreeId: z.string().uuid().nullable().optional(),
  branchId: z.string().uuid().nullable().optional(),
  specializationId: z.string().uuid().nullable().optional(),
  currentYearOfStudy: z.number().int().min(1).max(6).nullable().optional(),
  admissionYear: z.number().int().min(1990).max(2100).nullable().optional(),
  graduationYear: z.number().int().min(1990).max(2100).nullable().optional(),
  cgpa: z.number().min(0).max(10).nullable().optional(),
  percentage: z.number().min(0).max(100).nullable().optional(),
  activeBacklogs: z.number().int().min(0).nullable().optional(),
  resumeUrl: z.string().nullable().optional(),
  placementStatus: z.string().default('seeking'),
  jobPreferences: z.record(z.unknown()).default({}),
  primarySourceId: z.string().uuid().nullable().optional(),
  sharingEligibility: z.enum(['approved_all', 'approved_restricted', 'internal_only', 'blocked']).default('internal_only'),
  internalRemarks: z.string().nullable().optional(),
  skillNames: z.array(z.string()).default([]),
});

studentsRouter.post('/', requireAuth, requirePermission('master_db:write'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = studentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const emailRes = normalizeEmail(parsed.data.email);
  if (emailRes.error) {
    res.status(400).json({ error: emailRes.error });
    return;
  }
  const phoneRes = normalizePhone(parsed.data.mobile);
  if (phoneRes.error) {
    res.status(400).json({ error: phoneRes.error });
    return;
  }
  const altPhoneRes = normalizePhone(parsed.data.altMobile);

  let sourceId = parsed.data.primarySourceId ?? null;
  if (!sourceId) {
    const manualSrc = await prisma.dataSource.findFirst({ where: { sourceType: 'manual_entry' } });
    sourceId = manualSrc?.id ?? null;
  }

  const student = await prisma.student.create({
    data: {
      fullName: normalizeWhitespace(parsed.data.fullName),
      normalizedName: normalizePersonName(parsed.data.fullName),
      email: emailRes.value,
      mobileE164: phoneRes.value,
      altMobileE164: altPhoneRes.value,
      collegeId: parsed.data.collegeId ?? null,
      degreeId: parsed.data.degreeId ?? null,
      branchId: parsed.data.branchId ?? null,
      specializationId: parsed.data.specializationId ?? null,
      currentYearOfStudy: parsed.data.currentYearOfStudy ?? null,
      admissionYear: parsed.data.admissionYear ?? null,
      graduationYear: parsed.data.graduationYear ?? null,
      cgpa: parsed.data.cgpa ?? null,
      percentage: parsed.data.percentage ?? null,
      activeBacklogs: parsed.data.activeBacklogs ?? null,
      resumeUrl: parsed.data.resumeUrl ?? null,
      placementStatus: parsed.data.placementStatus,
      jobPreferences: parsed.data.jobPreferences as Prisma.InputJsonValue,
      primarySourceId: sourceId,
      sharingEligibility: parsed.data.sharingEligibility,
      internalRemarks: parsed.data.internalRemarks ?? null,
    },
  });

  for (const sName of parsed.data.skillNames) {
    const clean = normalizeWhitespace(sName);
    if (!clean) continue;
    const skill = await prisma.skill.upsert({
      where: { normalizedName: clean.toLowerCase() },
      update: {},
      create: { name: clean, normalizedName: clean.toLowerCase(), skillType: 'technical_skill' },
    });
    await prisma.studentSkill.upsert({
      where: { studentId_skillId: { studentId: student.id, skillId: skill.id } },
      update: {},
      create: { studentId: student.id, skillId: skill.id },
    });
  }

  if (sourceId) {
    await prisma.recordProvenance.create({
      data: {
        entityType: 'student',
        entityId: student.id,
        sourceId,
        importedById: req.user!.id,
      },
    });
  }

  await recordAudit({
    req,
    action: 'STUDENT_CREATED',
    resourceType: 'student',
    resourceId: student.id,
    details: { studentUid: student.studentUid },
  });

  res.status(201).json({ student });
});

studentsRouter.patch('/bulk', requireAuth, requirePermission('master_db:write'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    ids: z.array(z.string().uuid()).min(1).max(5000),
    sharingEligibility: z.enum(['approved_all', 'approved_restricted', 'internal_only', 'blocked']).optional(),
    overallVerificationStatus: z.enum([
      'unverified', 'format_validated', 'contact_verified', 'source_verified',
      'fully_verified', 'needs_review', 'inactive', 'rejected',
    ]).optional(),
    placementStatus: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const result = await prisma.student.updateMany({
    where: { id: { in: parsed.data.ids } },
    data: {
      sharingEligibility: parsed.data.sharingEligibility,
      overallVerificationStatus: parsed.data.overallVerificationStatus,
      placementStatus: parsed.data.placementStatus,
      lastVerifiedAt: parsed.data.overallVerificationStatus ? new Date() : undefined,
    },
  });

  await recordAudit({
    req,
    action: 'STUDENTS_BULK_UPDATED',
    resourceType: 'student',
    details: { count: result.count, updates: parsed.data },
  });

  res.json({ updatedCount: result.count });
});

studentsRouter.patch('/:id', requireAuth, requirePermission('master_db:write'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = studentSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const emailRes = parsed.data.email !== undefined ? normalizeEmail(parsed.data.email) : undefined;
  if (emailRes?.error) {
    res.status(400).json({ error: emailRes.error });
    return;
  }
  const phoneRes = parsed.data.mobile !== undefined ? normalizePhone(parsed.data.mobile) : undefined;
  if (phoneRes?.error) {
    res.status(400).json({ error: phoneRes.error });
    return;
  }

  const updated = await prisma.student.update({
    where: { id: String(req.params.id) },
    data: {
      fullName: parsed.data.fullName ? normalizeWhitespace(parsed.data.fullName) : undefined,
      normalizedName: parsed.data.fullName ? normalizePersonName(parsed.data.fullName) : undefined,
      email: emailRes ? emailRes.value : undefined,
      mobileE164: phoneRes ? phoneRes.value : undefined,
      collegeId: parsed.data.collegeId,
      degreeId: parsed.data.degreeId,
      branchId: parsed.data.branchId,
      specializationId: parsed.data.specializationId,
      currentYearOfStudy: parsed.data.currentYearOfStudy,
      admissionYear: parsed.data.admissionYear,
      graduationYear: parsed.data.graduationYear,
      cgpa: parsed.data.cgpa,
      percentage: parsed.data.percentage,
      activeBacklogs: parsed.data.activeBacklogs,
      placementStatus: parsed.data.placementStatus,
      sharingEligibility: parsed.data.sharingEligibility,
      internalRemarks: parsed.data.internalRemarks,
    },
  });

  res.json({ student: updated });
});

studentsRouter.post('/:id/certifications', requireAuth, requirePermission('master_db:write'), async (req, res: Response) => {
  const schema = z.object({
    title: z.string().min(2).max(200),
    issuingOrg: z.string().max(150).optional(),
    issuedYear: z.number().int().min(1990).max(2100).optional(),
    credentialUrl: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const cert = await prisma.studentCertification.create({
    data: { studentId: String(req.params.id), ...parsed.data },
  });
  res.status(201).json({ certification: cert });
});

studentsRouter.post('/:id/experiences', requireAuth, requirePermission('master_db:write'), async (req, res: Response) => {
  const schema = z.object({
    expType: z.enum(['internship', 'project']),
    title: z.string().min(2).max(200),
    organization: z.string().max(150).optional(),
    durationMonths: z.number().min(0).max(120).optional(),
    description: z.string().optional(),
    techStack: z.array(z.string()).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const exp = await prisma.studentExperience.create({
    data: { studentId: String(req.params.id), ...parsed.data },
  });
  res.status(201).json({ experience: exp });
});
