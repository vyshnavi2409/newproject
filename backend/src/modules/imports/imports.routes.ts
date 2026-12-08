import { Router, Response } from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { EntityType, Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import { recordAudit } from '../../core/audit';
import {
  commitImportBatch,
  createImportBatchFromBuffer,
  validateAndScanBatch,
} from './imports.service';

export const importsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

// List import batches
importsRouter.get('/batches', requireAuth, requirePermission('imports:manage'), async (_req, res: Response) => {
  const batches = await prisma.importBatch.findMany({
    include: {
      source: true,
      uploadedBy: { select: { id: true, fullName: true, email: true } },
      approvedBy: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json({ batches });
});

// Download structured template (.xlsx)
importsRouter.get('/templates/:entityType', requireAuth, requirePermission('imports:manage'), async (req, res: Response) => {
  const entityType = String(req.params.entityType);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Template');

  if (entityType === 'hr_contact') {
    ws.addRow([
      'full_name', 'designation', 'department', 'company_name', 'company_website',
      'industry', 'company_category', 'official_email', 'professional_phone',
      'linkedin_url', 'city', 'state', 'country', 'hiring_roles', 'hiring_specialization',
    ]);
    ws.addRow([
      'Ananya Reddy', 'Lead Technical Recruiter', 'Talent Acquisition', 'Apex Cloud Technologies Pvt Ltd',
      'https://apexcloud.io', 'IT / Software Development', 'MNC Companies', 'ananya.reddy@apexcloud.io',
      '+919849012345', 'https://linkedin.com/in/ananya-hr', 'Hyderabad', 'Telangana', 'India',
      'Software Developer, DevOps Engineer', 'Campus & Lateral Engineering Hiring',
    ]);
  } else if (entityType === 'company') {
    ws.addRow([
      'name', 'website', 'industry', 'company_type', 'company_category',
      'hq_city', 'hq_state', 'country', 'linkedin_url',
    ]);
    ws.addRow([
      'Apex Cloud Technologies Pvt Ltd', 'https://apexcloud.io', 'IT / Software Development',
      'MNC', 'MNC Companies', 'Hyderabad', 'Telangana', 'India', 'https://linkedin.com/company/apex-cloud',
    ]);
  } else if (entityType === 'college') {
    ws.addRow([
      'name', 'city', 'district', 'state', 'country',
      'university_affiliation', 'college_type', 'website', 'placement_cell_email', 'placement_cell_phone',
    ]);
    ws.addRow([
      'G. Pulla Reddy Engineering College', 'Kurnool', 'Kurnool', 'Andhra Pradesh', 'India',
      'JNTUA', 'Engineering', 'https://gprec.ac.in', 'placements@gprec.ac.in', '+918518270957',
    ]);
  } else if (entityType === 'candidate') {
    ws.addRow([
      'full_name', 'email', 'mobile', 'highest_qualification', 'total_experience_months',
      'current_company', 'notice_period_days', 'city', 'state', 'skills',
    ]);
    ws.addRow([
      'Rohan Kulkarni', 'rohan.kulkarni@example.com', '+919848055123', 'B.Tech CSE', 24,
      'Nimbus Systems', 30, 'Bengaluru', 'Karnataka', 'Python, FastAPI, PostgreSQL',
    ]);
  } else {
    ws.addRow([
      'full_name', 'email', 'mobile', 'college_name', 'city', 'district', 'state',
      'degree', 'branch', 'specialization', 'current_year_of_study', 'admission_year',
      'graduation_year', 'cgpa', 'active_backlogs', 'skills', 'placement_status',
    ]);
    ws.addRow([
      'Karthik Varma', 'karthik.varma@gprec.ac.in', '9848055443', 'G. Pulla Reddy Engineering College',
      'Kurnool', 'Kurnool', 'Andhra Pradesh', 'B.Tech', 'CSE', 'AI/ML', 1, 2026, 2030, 8.75, 0,
      'Python, C++, SQL', 'seeking',
    ]);
  }

  const buffer = await wb.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${entityType}_import_template.xlsx"`);
  res.send(Buffer.from(buffer));
});

// Step 1-3: Upload file (.xlsx, .csv, whatsapp .txt) -> create batch + suggest column mapping
importsRouter.post(
  '/upload',
  requireAuth,
  requirePermission('imports:manage'),
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'File upload is required' });
      return;
    }

    const schema = z.object({
      sourceId: z.string().uuid(),
      entityType: z.enum(['student', 'hr_contact', 'company', 'college', 'candidate']),
      fileFormat: z.enum(['xlsx', 'csv', 'google_sheets', 'whatsapp']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    const ext = req.file.originalname.split('.').pop()?.toLowerCase();
    const fileFormat = parsed.data.fileFormat ?? (ext === 'xlsx' ? 'xlsx' : ext === 'txt' ? 'whatsapp' : 'csv');

    const result = await createImportBatchFromBuffer({
      buffer: req.file.buffer,
      fileName: req.file.originalname,
      fileFormat,
      sourceId: parsed.data.sourceId,
      entityType: parsed.data.entityType as EntityType,
      uploadedById: req.user!.id,
    });

    await recordAudit({
      req,
      action: 'IMPORT_BATCH_UPLOADED',
      resourceType: 'import_batch',
      resourceId: result.batch.id,
      details: { fileName: req.file.originalname, totalRows: result.batch.totalRows },
    });

    res.status(201).json(result);
  }
);

// Auto-segregate multi-tab Excel (.xlsx) workbook into Colleges, Companies, HR Contacts, Students, Candidates
importsRouter.post(
  '/upload-multi',
  requireAuth,
  requirePermission('imports:manage'),
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'Excel (.xlsx) file is required' });
      return;
    }
    const schema = z.object({ sourceId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(req.file.buffer as any);
    if (wb.worksheets.length === 0) {
      res.status(400).json({ error: 'No worksheets found in workbook' });
      return;
    }

    const inferEntityType = (sheetName: string, headers: string[]): EntityType => {
      const s = sheetName.toLowerCase();
      const h = headers.join(' ').toLowerCase();
      if (s.includes('college') || h.includes('university_affiliation') || h.includes('placement_cell')) return 'college';
      if (s.includes('hr') || h.includes('official_email') || h.includes('hiring_role') || h.includes('designation')) return 'hr_contact';
      if (s.includes('compan') || (h.includes('company_type') && !h.includes('official_email'))) return 'company';
      if (s.includes('candidat') || h.includes('highest_qualification') || h.includes('notice_period')) return 'candidate';
      return 'student';
    };

    const results: Array<{ sheetName: string; entityType: EntityType; totalRows: number; importedRows: number; batchId: string }> = [];

    for (const ws of wb.worksheets) {
      if (ws.rowCount < 2) continue;
      const singleWb = new ExcelJS.Workbook();
      const copyWs = singleWb.addWorksheet(ws.name);
      const headers: string[] = [];
      ws.eachRow((row, rowNumber) => {
        const vals = (row.values as unknown[]).slice(1);
        if (rowNumber === 1) {
          vals.forEach((v) => headers.push(String(v ?? '')));
        }
        copyWs.addRow(vals);
      });
      const buf = Buffer.from(await singleWb.xlsx.writeBuffer());
      const entityType = inferEntityType(ws.name, headers);

      const staged = await createImportBatchFromBuffer({
        buffer: buf,
        fileName: `${req.file.originalname} [${ws.name}]`,
        fileFormat: 'xlsx',
        sourceId: parsed.data.sourceId,
        entityType,
        uploadedById: req.user!.id,
      });
      await validateAndScanBatch(staged.batch.id);
      const committed = await commitImportBatch({
        batchId: staged.batch.id,
        approvedById: req.user!.id,
      });

      results.push({
        sheetName: ws.name,
        entityType,
        totalRows: committed.totalRows,
        importedRows: committed.importedRows,
        batchId: committed.id,
      });
    }

    await recordAudit({
      req,
      action: 'IMPORT_MULTI_TAB_WORKBOOK',
      resourceType: 'import_batch',
      details: { fileName: req.file.originalname, sheets: results },
    });

    res.status(201).json({ sheets: results });
  }
);

// Google Sheets CSV export URL or pasted CSV/TSV ingestion -> same 10-step staging pipeline
importsRouter.post('/google-sheet', requireAuth, requirePermission('imports:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    sourceId: z.string().uuid(),
    entityType: z.enum(['student', 'hr_contact', 'company', 'college', 'candidate']),
    sheetUrl: z.string().url().optional(),
    csvText: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || (!parsed.data.sheetUrl && !parsed.data.csvText)) {
    res.status(400).json({ error: 'Provide either sheetUrl or csvText' });
    return;
  }

  let csvBuffer: Buffer;
  let fileName = 'google_sheet_export.csv';
  if (parsed.data.sheetUrl) {
    // Convert standard Google Sheets /edit URL into /export?format=csv automatically
    let targetUrl = parsed.data.sheetUrl;
    const match = targetUrl.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    const gidMatch = targetUrl.match(/[?#&]gid=(\d+)/);
    if (match && !targetUrl.includes('/export')) {
      targetUrl = `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv${gidMatch ? `&gid=${gidMatch[1]}` : ''}`;
    }
    const resp = await fetch(targetUrl);
    if (!resp.ok) {
      res.status(400).json({ error: `Failed to fetch Google Sheet (${resp.status})` });
      return;
    }
    const text = await resp.text();
    csvBuffer = Buffer.from(text, 'utf-8');
    fileName = `gsheet_${match?.[1]?.slice(0, 8) ?? 'import'}.csv`;
  } else {
    csvBuffer = Buffer.from(parsed.data.csvText!, 'utf-8');
  }

  const result = await createImportBatchFromBuffer({
    buffer: csvBuffer,
    fileName,
    fileFormat: 'google_sheets',
    sourceId: parsed.data.sourceId,
    entityType: parsed.data.entityType as EntityType,
    uploadedById: req.user!.id,
  });

  await recordAudit({
    req,
    action: 'IMPORT_GSHEET_STAGED',
    resourceType: 'import_batch',
    resourceId: result.batch.id,
    details: { fileName, totalRows: result.batch.totalRows },
  });

  res.status(201).json(result);
});

// External API / Google Sheets / Manual JSON ingestion
importsRouter.post('/ingest-json', requireAuth, requirePermission('imports:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    sourceId: z.string().uuid(),
    entityType: z.enum(['student', 'hr_contact', 'company', 'college', 'candidate']),
    fileName: z.string().default('api_ingestion.json'),
    rows: z.array(z.record(z.unknown())).min(1).max(50000),
    columnMapping: z.record(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const batch = await prisma.importBatch.create({
    data: {
      sourceId: parsed.data.sourceId,
      entityType: parsed.data.entityType as EntityType,
      fileName: parsed.data.fileName,
      fileFormat: 'external_api',
      columnMapping: (parsed.data.columnMapping ?? {}) as Prisma.InputJsonValue,
      totalRows: parsed.data.rows.length,
      status: 'mapped',
      uploadedById: req.user!.id,
    },
  });

  const chunkSize = 2500;
  for (let i = 0; i < parsed.data.rows.length; i += chunkSize) {
    const slice = parsed.data.rows.slice(i, i + chunkSize);
    await prisma.importStagingRow.createMany({
      data: slice.map((r, idx) => ({
        batchId: batch.id,
        rowNumber: i + idx + 1,
        rawData: r as Prisma.InputJsonValue,
      })),
    });
  }

  res.status(201).json({ batch });
});

// Step 4-8: Validate, detect missing fields, scan duplicates, generate preview
importsRouter.post('/batches/:id/validate', requireAuth, requirePermission('imports:manage'), async (req, res: Response) => {
  const bodySchema = z.object({
    columnMapping: z.record(z.string()).optional(),
  });
  const parsed = bodySchema.safeParse(req.body ?? {});
  const batch = await validateAndScanBatch(
    String(req.params.id),
    parsed.success ? parsed.data.columnMapping : undefined
  );
  res.json({ batch });
});

// Get staging preview rows (Excel-like preview with filter by rowAction)
importsRouter.get('/batches/:id/rows', requireAuth, requirePermission('imports:manage'), async (req, res: Response) => {
  const batchId = String(req.params.id);
  const rowAction = req.query.rowAction ? String(req.query.rowAction) : undefined;
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));

  const where: Prisma.ImportStagingRowWhereInput = {
    batchId,
    ...(rowAction ? { rowAction } : {}),
  };

  const [batch, total, rows] = await Promise.all([
    prisma.importBatch.findUnique({ where: { id: batchId }, include: { source: true } }),
    prisma.importStagingRow.count({ where }),
    prisma.importStagingRow.findMany({
      where,
      orderBy: { rowNumber: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  res.json({ batch, total, page, limit, rows });
});

// Step 9: Manual inline correction of a staging row
importsRouter.patch('/batches/:batchId/rows/:rowId', requireAuth, requirePermission('imports:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    normalizedData: z.record(z.unknown()).optional(),
    rowAction: z.enum(['insert', 'merge', 'skip', 'fix_required', 'rejected']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.importStagingRow.findUnique({ where: { id: String(req.params.rowId) } });
  if (!existing) {
    res.status(404).json({ error: 'Staging row not found' });
    return;
  }

  const mergedNorm = {
    ...(existing.normalizedData as Record<string, unknown>),
    ...(parsed.data.normalizedData ?? {}),
  };

  const updated = await prisma.importStagingRow.update({
    where: { id: existing.id },
    data: {
      normalizedData: mergedNorm as Prisma.InputJsonValue,
      rowAction: parsed.data.rowAction ?? existing.rowAction,
      validationErrors: parsed.data.rowAction === 'insert' ? [] : (existing.validationErrors as Prisma.InputJsonValue),
      editedById: req.user!.id,
    },
  });

  res.json({ row: updated });
});

// Step 10: Approve and commit staging batch into central database
importsRouter.post('/batches/:id/commit', requireAuth, requirePermission('imports:manage'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    defaultSharingEligibility: z.enum(['approved_all', 'approved_restricted', 'internal_only']).default('approved_all'),
  });
  const parsed = schema.safeParse(req.body ?? {});

  const batch = await commitImportBatch({
    batchId: String(req.params.id),
    approvedById: req.user!.id,
    defaultSharingEligibility: parsed.success ? parsed.data.defaultSharingEligibility : 'approved_all',
  });

  await recordAudit({
    req,
    action: 'IMPORT_BATCH_COMMITTED',
    resourceType: 'import_batch',
    resourceId: batch.id,
    details: { importedRows: batch.importedRows, entityType: batch.entityType },
  });

  res.json({ batch });
});
