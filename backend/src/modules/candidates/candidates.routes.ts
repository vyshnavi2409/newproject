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

export const candidatesRouter = Router();

// Candidates
candidatesRouter.get('/candidates', requireAuth, requirePermission('master_db:read'), async (req: AuthenticatedRequest, res: Response) => {
  const q = normalizeWhitespace(String(req.query.q ?? ''));
  const skill = normalizeWhitespace(String(req.query.skill ?? ''));
  const approvalStatus = req.query.approvalStatus ? String(req.query.approvalStatus) : undefined;
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)));

  const where: Prisma.CandidateWhereInput = {
    recordStatus: { not: 'merged' },
    ...(q ? { fullName: { contains: q, mode: 'insensitive' } } : {}),
    ...(approvalStatus ? { approvalStatus } : {}),
    ...(skill ? { skills: { some: { skill: { normalizedName: skill.toLowerCase() } } } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.candidate.count({ where }),
    prisma.candidate.findMany({
      where,
      include: {
        currentLocation: true,
        student: { select: { id: true, studentUid: true, college: { select: { name: true } } } },
        skills: { include: { skill: true } },
        qualifications: true,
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
    items: items.map((c) => ({
      ...c,
      email: unmasked ? c.email : maskEmail(c.email),
      mobileE164: unmasked ? c.mobileE164 : maskPhone(c.mobileE164),
    })),
  });
});

candidatesRouter.post('/candidates', requireAuth, requirePermission('master_db:write'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    studentId: z.string().uuid().nullable().optional(),
    fullName: z.string().min(2),
    email: z.string().nullable().optional(),
    mobile: z.string().nullable().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    highestQualification: z.string().optional(),
    totalExperienceMonths: z.number().int().min(0).default(0),
    currentCompany: z.string().optional(),
    approvalStatus: z.enum(['pending', 'approved', 'rejected']).default('approved'),
    sharingEligibility: z.enum(['approved_all', 'approved_restricted', 'internal_only', 'blocked']).default('approved_all'),
    skillNames: z.array(z.string()).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  let currentLocationId: string | null = null;
  if (parsed.data.city || parsed.data.state) {
    const canon = canonicalizeLocation({ city: parsed.data.city, state: parsed.data.state });
    const loc = await prisma.location.upsert({
      where: { normalizedKey: canon.normalizedKey },
      update: {},
      create: canon,
    });
    currentLocationId = loc.id;
  }

  const candidate = await prisma.candidate.create({
    data: {
      studentId: parsed.data.studentId ?? null,
      fullName: normalizeWhitespace(parsed.data.fullName),
      normalizedName: normalizePersonName(parsed.data.fullName),
      email: normalizeEmail(parsed.data.email).value,
      mobileE164: normalizePhone(parsed.data.mobile).value,
      currentLocationId,
      highestQualification: parsed.data.highestQualification,
      totalExperienceMonths: parsed.data.totalExperienceMonths,
      currentCompany: parsed.data.currentCompany,
      approvalStatus: parsed.data.approvalStatus,
      sharingEligibility: parsed.data.sharingEligibility,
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
    await prisma.candidateSkill.upsert({
      where: { candidateId_skillId: { candidateId: candidate.id, skillId: skill.id } },
      update: {},
      create: { candidateId: candidate.id, skillId: skill.id },
    });
  }

  res.status(201).json({ candidate });
});

// Job & Recruitment Database
candidatesRouter.get('/jobs', requireAuth, requirePermission('master_db:read'), async (_req, res: Response) => {
  const jobs = await prisma.jobOpening.findMany({
    include: {
      company: true,
      hrContact: { select: { id: true, hrUid: true, fullName: true, designation: true } },
      location: true,
      roleCategory: true,
      skills: { include: { skill: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json({ jobs });
});

candidatesRouter.post('/jobs', requireAuth, requirePermission('master_db:write'), async (req, res: Response) => {
  const schema = z.object({
    title: z.string().min(2),
    companyId: z.string().uuid(),
    hrContactId: z.string().uuid().nullable().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    employmentType: z.string().default('full_time'),
    eligibleGraduationYears: z.array(z.number().int()).default([]),
    minCgpa: z.number().optional(),
    compensationSummary: z.string().optional(),
    applicationUrl: z.string().optional(),
    skillNames: z.array(z.string()).default([]),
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

  const job = await prisma.jobOpening.create({
    data: {
      title: normalizeWhitespace(parsed.data.title),
      companyId: parsed.data.companyId,
      hrContactId: parsed.data.hrContactId ?? null,
      locationId,
      employmentType: parsed.data.employmentType,
      eligibleGraduationYears: parsed.data.eligibleGraduationYears,
      minCgpa: parsed.data.minCgpa ?? null,
      compensationSummary: parsed.data.compensationSummary,
      applicationUrl: parsed.data.applicationUrl,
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
    await prisma.jobSkill.upsert({
      where: { jobId_skillId: { jobId: job.id, skillId: skill.id } },
      update: {},
      create: { jobId: job.id, skillId: skill.id },
    });
  }

  res.status(201).json({ job });
});

// Training & Assessments
candidatesRouter.get('/training', requireAuth, requirePermission('master_db:read'), async (_req, res: Response) => {
  const programs = await prisma.trainingProgram.findMany({
    include: {
      skills: { include: { skill: true } },
      _count: { select: { enrollments: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ programs });
});

candidatesRouter.post('/training', requireAuth, requirePermission('master_db:write'), async (req, res: Response) => {
  const schema = z.object({
    title: z.string().min(2),
    provider: z.string().optional(),
    deliveryMode: z.string().default('online'),
    durationHours: z.number().int().positive().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const program = await prisma.trainingProgram.create({ data: parsed.data });
  res.status(201).json({ program });
});
