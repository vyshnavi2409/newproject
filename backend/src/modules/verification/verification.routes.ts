import { Router, Response } from 'express';
import dns from 'dns/promises';
import { z } from 'zod';
import { EntityType, VerificationLevel } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import { hashIdentifier, trigramSimilarity } from '../../core/normalization';
import { recordAudit } from '../../core/audit';

export const verificationRouter = Router();

// Data Quality Dashboard
verificationRouter.get('/dashboard', requireAuth, requirePermission('master_db:read'), async (_req, res: Response) => {
  const staleCutoff = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);

  const [
    totalStudents,
    verifiedStudents,
    formatValidatedStudents,
    unverifiedStudents,
    needsReviewStudents,
    missingEmailStudents,
    missingMobileStudents,
    staleStudents,
    totalHr,
    verifiedHr,
    formatValidatedHr,
    unverifiedHr,
    missingEmailHr,
    missingPhoneHr,
    pendingDuplicates,
    suppressedCount,
  ] = await Promise.all([
    prisma.student.count({ where: { recordStatus: { not: 'merged' } } }),
    prisma.student.count({
      where: {
        recordStatus: 'active',
        overallVerificationStatus: { in: ['contact_verified', 'source_verified', 'fully_verified'] },
      },
    }),
    prisma.student.count({ where: { recordStatus: 'active', overallVerificationStatus: 'format_validated' } }),
    prisma.student.count({ where: { recordStatus: 'active', overallVerificationStatus: 'unverified' } }),
    prisma.student.count({ where: { overallVerificationStatus: { in: ['needs_review', 'rejected', 'inactive'] } } }),
    prisma.student.count({ where: { recordStatus: 'active', email: null } }),
    prisma.student.count({ where: { recordStatus: 'active', mobileE164: null } }),
    prisma.student.count({
      where: {
        recordStatus: 'active',
        OR: [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: staleCutoff } }],
      },
    }),
    prisma.hrContact.count({ where: { recordStatus: { not: 'merged' } } }),
    prisma.hrContact.count({
      where: {
        recordStatus: 'active',
        overallVerificationStatus: { in: ['contact_verified', 'source_verified', 'fully_verified'] },
      },
    }),
    prisma.hrContact.count({ where: { recordStatus: 'active', overallVerificationStatus: 'format_validated' } }),
    prisma.hrContact.count({ where: { recordStatus: 'active', overallVerificationStatus: 'unverified' } }),
    prisma.hrContact.count({ where: { recordStatus: 'active', officialEmail: null } }),
    prisma.hrContact.count({ where: { recordStatus: 'active', professionalPhoneE164: null } }),
    prisma.dedupCandidate.count({ where: { status: 'pending_review' } }),
    prisma.suppressionList.count(),
  ]);

  res.json({
    summary: {
      totalRecords: totalStudents + totalHr,
      verifiedRecords: verifiedStudents + verifiedHr,
      formatValidatedRecords: formatValidatedStudents + formatValidatedHr,
      unverifiedRecords: unverifiedStudents + unverifiedHr,
      pendingVerificationRecords: unverifiedStudents + formatValidatedStudents + unverifiedHr + formatValidatedHr,
      duplicateRecordsPending: pendingDuplicates,
      invalidOrReviewRecords: needsReviewStudents,
      recordsMissingEmail: missingEmailStudents + missingEmailHr,
      recordsMissingMobile: missingMobileStudents + missingPhoneHr,
      recordsNotUpdatedRecently: staleStudents,
      suppressedRecords: suppressedCount,
    },
    breakdown: {
      students: {
        total: totalStudents,
        verified: verifiedStudents,
        unverified: unverifiedStudents,
        needsReview: needsReviewStudents,
        missingEmail: missingEmailStudents,
        missingMobile: missingMobileStudents,
      },
      hrContacts: {
        total: totalHr,
        verified: verifiedHr,
        unverified: unverifiedHr,
        missingEmail: missingEmailHr,
        missingMobile: missingPhoneHr,
      },
    },
  });
});

// Actionable Quality Worklists (filter and work on pending, unverified, format_validated, missing email/mobile, needs_review, stale records)
verificationRouter.get('/worklist', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const entityType = String(req.query.entityType ?? 'student');
  const filter = String(req.query.filter ?? 'pending');
  const staleCutoff = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 30)));

  if (entityType === 'hr_contact') {
    const where: any = { recordStatus: { not: 'merged' } };
    if (filter === 'pending') where.overallVerificationStatus = { in: ['unverified', 'format_validated'] };
    else if (filter === 'format_validated') where.overallVerificationStatus = 'format_validated';
    else if (filter === 'unverified') where.overallVerificationStatus = 'unverified';
    else if (filter === 'missing_email') where.officialEmail = null;
    else if (filter === 'missing_mobile') where.professionalPhoneE164 = null;
    else if (filter === 'needs_review') where.overallVerificationStatus = { in: ['needs_review', 'rejected', 'inactive'] };
    else if (filter === 'stale') where.OR = [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: staleCutoff } }];

    const items = await prisma.hrContact.findMany({
      where,
      include: { company: { select: { name: true } }, officeLocation: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    res.json({ entityType, filter, items });
    return;
  }

  const where: any = { recordStatus: { not: 'merged' } };
  if (filter === 'pending') where.overallVerificationStatus = { in: ['unverified', 'format_validated'] };
  else if (filter === 'format_validated') where.overallVerificationStatus = 'format_validated';
  else if (filter === 'unverified') where.overallVerificationStatus = 'unverified';
  else if (filter === 'missing_email') where.email = null;
  else if (filter === 'missing_mobile') where.mobileE164 = null;
  else if (filter === 'needs_review') where.overallVerificationStatus = { in: ['needs_review', 'rejected', 'inactive'] };
  else if (filter === 'stale') where.OR = [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: staleCutoff } }];

  const items = await prisma.student.findMany({
    where,
    include: { college: { include: { location: true } }, branch: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  res.json({ entityType, filter, items });
});

// Automated DNS MX Verification for Email Domains
verificationRouter.post('/auto-verify-mx', requireAuth, requirePermission('quality:verify'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    entityType: z.enum(['student', 'hr_contact']),
    ids: z.array(z.string().uuid()).min(1).max(100),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const domainCache = new Map<string, boolean>();
  const checkDomainMx = async (email: string | null): Promise<boolean> => {
    if (!email || !email.includes('@')) return false;
    const dom = email.split('@')[1].toLowerCase();
    if (domainCache.has(dom)) return domainCache.get(dom)!;
    try {
      const mx = await dns.resolveMx(dom);
      const valid = Array.isArray(mx) && mx.length > 0;
      domainCache.set(dom, valid);
      return valid;
    } catch {
      domainCache.set(dom, false);
      return false;
    }
  };

  let verifiedCount = 0;
  let flaggedCount = 0;

  if (parsed.data.entityType === 'hr_contact') {
    const records = await prisma.hrContact.findMany({ where: { id: { in: parsed.data.ids } } });
    for (const r of records) {
      const ok = await checkDomainMx(r.officialEmail);
      const status: VerificationLevel = ok ? 'contact_verified' : 'needs_review';
      if (ok) verifiedCount++; else flaggedCount++;
      await prisma.fieldVerification.upsert({
        where: { entityType_entityId_fieldName: { entityType: 'hr_contact', entityId: r.id, fieldName: 'official_email' } },
        update: { verificationStatus: status, verificationMethod: 'dns_mx_check', verifiedById: req.user!.id, verifiedAt: new Date() },
        create: { entityType: 'hr_contact', entityId: r.id, fieldName: 'official_email', verificationStatus: status, verificationMethod: 'dns_mx_check', verifiedById: req.user!.id, verifiedAt: new Date() },
      });
      await prisma.hrContact.update({
        where: { id: r.id },
        data: { overallVerificationStatus: status, lastVerifiedAt: new Date() },
      });
    }
  } else {
    const records = await prisma.student.findMany({ where: { id: { in: parsed.data.ids } } });
    for (const r of records) {
      const ok = await checkDomainMx(r.email);
      const status: VerificationLevel = ok ? 'contact_verified' : 'needs_review';
      if (ok) verifiedCount++; else flaggedCount++;
      await prisma.fieldVerification.upsert({
        where: { entityType_entityId_fieldName: { entityType: 'student', entityId: r.id, fieldName: 'email' } },
        update: { verificationStatus: status, verificationMethod: 'dns_mx_check', verifiedById: req.user!.id, verifiedAt: new Date() },
        create: { entityType: 'student', entityId: r.id, fieldName: 'email', verificationStatus: status, verificationMethod: 'dns_mx_check', verifiedById: req.user!.id, verifiedAt: new Date() },
      });
      await prisma.student.update({
        where: { id: r.id },
        data: { overallVerificationStatus: status, lastVerifiedAt: new Date() },
      });
    }
  }

  res.json({ checked: parsed.data.ids.length, verifiedCount, flaggedCount });
});

// Field-level verification update (e.g. HR email verified while mobile remains unverified)
verificationRouter.put('/fields', requireAuth, requirePermission('quality:verify'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    entityType: z.enum(['student', 'hr_contact', 'company', 'college', 'candidate']),
    entityId: z.string().uuid(),
    fieldName: z.string().min(2).max(80),
    verificationStatus: z.enum([
      'unverified', 'format_validated', 'contact_verified', 'source_verified',
      'fully_verified', 'needs_review', 'inactive', 'rejected',
    ]),
    verificationMethod: z.string().optional(),
    notes: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const fv = await prisma.fieldVerification.upsert({
    where: {
      entityType_entityId_fieldName: {
        entityType: parsed.data.entityType as EntityType,
        entityId: parsed.data.entityId,
        fieldName: parsed.data.fieldName,
      },
    },
    update: {
      verificationStatus: parsed.data.verificationStatus as VerificationLevel,
      verificationMethod: parsed.data.verificationMethod ?? 'manual_check',
      verifiedById: req.user!.id,
      verifiedAt: new Date(),
      notes: parsed.data.notes,
    },
    create: {
      entityType: parsed.data.entityType as EntityType,
      entityId: parsed.data.entityId,
      fieldName: parsed.data.fieldName,
      verificationStatus: parsed.data.verificationStatus as VerificationLevel,
      verificationMethod: parsed.data.verificationMethod ?? 'manual_check',
      verifiedById: req.user!.id,
      verifiedAt: new Date(),
      notes: parsed.data.notes,
    },
  });

  await recordAudit({
    req,
    action: 'FIELD_VERIFICATION_UPDATED',
    resourceType: parsed.data.entityType,
    resourceId: parsed.data.entityId,
    details: { fieldName: parsed.data.fieldName, status: parsed.data.verificationStatus },
  });

  res.json({ fieldVerification: fv });
});

// Update overall record verification & sharing eligibility
verificationRouter.patch('/records/:entityType/:entityId', requireAuth, requirePermission('quality:verify'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    overallVerificationStatus: z.enum([
      'unverified', 'format_validated', 'contact_verified', 'source_verified',
      'fully_verified', 'needs_review', 'inactive', 'rejected',
    ]).optional(),
    sharingEligibility: z.enum(['approved_all', 'approved_restricted', 'internal_only', 'blocked']).optional(),
    recordStatus: z.enum(['active', 'pending_review', 'suppressed', 'archived']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const entityType = String(req.params.entityType);
  const entityId = String(req.params.entityId);
  const data = {
    overallVerificationStatus: parsed.data.overallVerificationStatus as VerificationLevel | undefined,
    sharingEligibility: parsed.data.sharingEligibility,
    recordStatus: parsed.data.recordStatus,
    lastVerifiedAt: parsed.data.overallVerificationStatus ? new Date() : undefined,
  };

  let updated: unknown;
  if (entityType === 'student') {
    updated = await prisma.student.update({ where: { id: entityId }, data });
  } else if (entityType === 'hr_contact') {
    updated = await prisma.hrContact.update({ where: { id: entityId }, data });
  } else if (entityType === 'company') {
    const { sharingEligibility: _se, ...companyData } = data;
    updated = await prisma.company.update({ where: { id: entityId }, data: companyData });
  } else {
    res.status(400).json({ error: 'Unsupported entityType' });
    return;
  }

  await recordAudit({
    req,
    action: 'RECORD_VERIFICATION_UPDATED',
    resourceType: entityType,
    resourceId: entityId,
    details: parsed.data,
  });

  res.json({ record: updated });
});

// Trigger fuzzy duplicate scan on Companies or Students
verificationRouter.post('/duplicates/scan', requireAuth, requirePermission('quality:verify'), async (req, res: Response) => {
  const entityType = String(req.body?.entityType ?? 'company');
  let created = 0;

  if (entityType === 'company') {
    const companies = await prisma.company.findMany({
      where: { recordStatus: { not: 'merged' } },
      select: { id: true, normalizedName: true },
    });
    for (let i = 0; i < companies.length; i++) {
      for (let j = i + 1; j < companies.length; j++) {
        const sim = trigramSimilarity(companies[i].normalizedName, companies[j].normalizedName);
        if (sim >= 0.72) {
          const exists = await prisma.dedupCandidate.findFirst({
            where: {
              entityType: 'company',
              OR: [
                { recordAId: companies[i].id, recordBId: companies[j].id },
                { recordAId: companies[j].id, recordBId: companies[i].id },
              ],
            },
          });
          if (!exists) {
            await prisma.dedupCandidate.create({
              data: {
                entityType: 'company',
                recordAId: companies[i].id,
                recordBId: companies[j].id,
                matchRule: 'fuzzy_company_name',
                similarityScore: Number((sim * 100).toFixed(2)),
              },
            });
            created++;
          }
        }
      }
    }
  } else if (entityType === 'student') {
    const students = await prisma.student.findMany({
      where: { recordStatus: { not: 'merged' }, collegeId: { not: null } },
      select: { id: true, collegeId: true, admissionYear: true, normalizedName: true },
      take: 2000,
    });
    const buckets = new Map<string, typeof students>();
    for (const s of students) {
      const key = `${s.collegeId}|${s.admissionYear ?? 'na'}`;
      const list = buckets.get(key) ?? [];
      list.push(s);
      buckets.set(key, list);
    }
    for (const group of buckets.values()) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const sim = trigramSimilarity(group[i].normalizedName, group[j].normalizedName);
          if (sim >= 0.80) {
            const exists = await prisma.dedupCandidate.findFirst({
              where: {
                entityType: 'student',
                OR: [
                  { recordAId: group[i].id, recordBId: group[j].id },
                  { recordAId: group[j].id, recordBId: group[i].id },
                ],
              },
            });
            if (!exists) {
              await prisma.dedupCandidate.create({
                data: {
                  entityType: 'student',
                  recordAId: group[i].id,
                  recordBId: group[j].id,
                  matchRule: 'fuzzy_college_name_year',
                  similarityScore: Number((sim * 100).toFixed(2)),
                },
              });
              created++;
            }
          }
        }
      }
    }
  }

  res.json({ createdCandidates: created });
});

// List pending fuzzy duplicate candidates with hydrated side-by-side records
verificationRouter.get('/duplicates', requireAuth, requirePermission('quality:verify'), async (_req, res: Response) => {
  const candidates = await prisma.dedupCandidate.findMany({
    where: { status: 'pending_review' },
    orderBy: { similarityScore: 'desc' },
    take: 50,
  });

  const hydrated = await Promise.all(
    candidates.map(async (c) => {
      if (c.entityType === 'company') {
        const [recordA, recordB] = await Promise.all([
          prisma.company.findUnique({ where: { id: c.recordAId }, include: { hqLocation: true, _count: { select: { hrContacts: true } } } }),
          prisma.company.findUnique({ where: { id: c.recordBId }, include: { hqLocation: true, _count: { select: { hrContacts: true } } } }),
        ]);
        return { ...c, recordA, recordB };
      }
      const [recordA, recordB] = await Promise.all([
        prisma.student.findUnique({ where: { id: c.recordAId }, include: { college: true } }),
        prisma.student.findUnique({ where: { id: c.recordBId }, include: { college: true } }),
      ]);
      return { ...c, recordA, recordB };
    })
  );

  res.json({ duplicates: hydrated });
});

// Resolve duplicate candidate (never auto-merged without review)
verificationRouter.post('/duplicates/:id/resolve', requireAuth, requirePermission('quality:verify'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    decision: z.enum(['merge_a_into_b', 'merge_b_into_a', 'not_duplicate']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const cand = await prisma.dedupCandidate.findUnique({ where: { id: String(req.params.id) } });
  if (!cand) {
    res.status(404).json({ error: 'Duplicate candidate not found' });
    return;
  }

  if (parsed.data.decision !== 'not_duplicate') {
    const sourceId = parsed.data.decision === 'merge_a_into_b' ? cand.recordAId : cand.recordBId;
    const survivorId = parsed.data.decision === 'merge_a_into_b' ? cand.recordBId : cand.recordAId;

    await prisma.$transaction(async (tx) => {
      if (cand.entityType === 'company') {
        await tx.hrContact.updateMany({ where: { companyId: sourceId }, data: { companyId: survivorId } });
        await tx.jobOpening.updateMany({ where: { companyId: sourceId }, data: { companyId: survivorId } });
        await tx.company.update({
          where: { id: sourceId },
          data: { recordStatus: 'merged', mergedIntoId: survivorId },
        });
      } else if (cand.entityType === 'student') {
        await tx.recordProvenance.updateMany({
          where: { entityType: 'student', entityId: sourceId },
          data: { entityId: survivorId },
        });
        await tx.student.update({
          where: { id: sourceId },
          data: { recordStatus: 'merged', mergedIntoId: survivorId },
        });
      }
      await tx.dedupCandidate.update({
        where: { id: cand.id },
        data: { status: parsed.data.decision, reviewedById: req.user!.id, reviewedAt: new Date() },
      });
    });
  } else {
    await prisma.dedupCandidate.update({
      where: { id: cand.id },
      data: { status: 'not_duplicate', reviewedById: req.user!.id, reviewedAt: new Date() },
    });
  }

  await recordAudit({
    req,
    action: 'DUPLICATE_RESOLVED',
    resourceType: cand.entityType,
    resourceId: cand.id,
    details: { decision: parsed.data.decision },
  });

  res.json({ ok: true });
});

// Suppression List
verificationRouter.get('/suppressions', requireAuth, requirePermission('quality:verify'), async (_req, res: Response) => {
  const items = await prisma.suppressionList.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  res.json({ items });
});

verificationRouter.post('/suppressions', requireAuth, requirePermission('quality:verify'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    entityType: z.enum(['student', 'hr_contact', 'company']),
    identifierType: z.enum(['email', 'mobile_e164', 'domain']),
    identifierValue: z.string().min(3),
    reason: z.string().min(3),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const item = await prisma.suppressionList.upsert({
    where: {
      entityType_identifierType_identifierHash: {
        entityType: parsed.data.entityType as EntityType,
        identifierType: parsed.data.identifierType,
        identifierHash: hashIdentifier(parsed.data.identifierValue),
      },
    },
    update: { reason: parsed.data.reason },
    create: {
      entityType: parsed.data.entityType as EntityType,
      identifierType: parsed.data.identifierType,
      identifierHash: hashIdentifier(parsed.data.identifierValue),
      reason: parsed.data.reason,
      suppressedById: req.user!.id,
    },
  });
  res.status(201).json({ item });
});
