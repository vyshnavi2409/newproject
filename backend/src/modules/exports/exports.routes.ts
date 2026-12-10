import { Router, Response } from 'express';
import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { z } from 'zod';
import { EntityType } from '@prisma/client';
import { prisma, withRlsContext } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import { storage } from '../../core/storage';
import { recordAudit } from '../../core/audit';
import { generateOrderDatasetExport } from './exports.service';

export const exportsRouter = Router();

// Generate dataset export for an approved order
exportsRouter.post('/generate', requireAuth, requirePermission('exports:generate'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    orderId: z.string().uuid(),
    exportFormat: z.enum(['xlsx', 'csv']).default('xlsx'),
    selectedColumns: z.array(z.string()).optional(),
    allowUnpaidOverride: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const result = await generateOrderDatasetExport({
      ...parsed.data,
      generatedById: req.user!.id,
    });

    await recordAudit({
      req,
      action: 'DATASET_EXPORT_GENERATED',
      resourceType: 'dataset_export',
      resourceId: result.exportRecord.id,
      details: {
        datasetUid: result.exportRecord.datasetUid,
        orderUid: result.order.orderUid,
        recordCount: result.exportRecord.recordCount,
        format: result.exportRecord.exportFormat,
      },
    });

    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message ?? 'Export generation failed' });
  }
});

// List export history (Admin)
exportsRouter.get('/', requireAuth, requirePermission('exports:generate'), async (_req, res: Response) => {
  const exportsList = await prisma.datasetExport.findMany({
    include: {
      order: {
        include: {
          customer: { select: { id: true, customerUid: true, organizationName: true } },
        },
      },
      generatedBy: { select: { id: true, fullName: true, email: true } },
      _count: { select: { downloadLogs: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json({ exports: exportsList });
});

// Download dataset (Isolated for Customer via RLS + ownership check; Admin allowed for audit)
exportsRouter.get('/:id/download', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const exportId = String(req.params.id);
  const user = req.user!;

  const exp = await withRlsContext(
    { roleCode: user.roleCode, userId: user.id, customerId: user.customerId },
    (tx) =>
      tx.datasetExport.findUnique({
        where: { id: exportId },
        include: { order: true },
      })
  );

  if (!exp) {
    res.status(404).json({ error: 'Dataset export not found or access denied' });
    return;
  }

  if (user.roleCode === 'customer') {
    if (!user.customerId || exp.order.customerId !== user.customerId) {
      res.status(403).json({ error: 'Forbidden: dataset belongs to another customer' });
      return;
    }
  } else if (!user.permissions.includes('exports:generate')) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  if (user.roleCode === 'customer') {
    await prisma.customerDownloadLog.create({
      data: {
        exportId: exp.id,
        customerUserId: user.id,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'] ?? null,
      },
    });
  }

  await recordAudit({
    req,
    action: 'DATASET_EXPORT_DOWNLOADED',
    resourceType: 'dataset_export',
    resourceId: exp.id,
    details: { datasetUid: exp.datasetUid, roleCode: user.roleCode },
  });

  let buffer: Buffer;
  try {
    buffer = await storage.getBuffer(exp.fileObjectKey);
  } catch {
    // Rebuild exact export file from persisted dataset_export_items snapshots (handles ephemeral cloud disks)
    const items = await prisma.datasetExportItem.findMany({
      where: { exportId: exp.id },
      orderBy: { id: 'asc' },
    });
    const columns = exp.approvedFields ?? [];
    const snapshots = items.map((i) => (i.exportedFieldsSnapshot as Record<string, unknown>) ?? {});

    if (exp.exportFormat === 'csv') {
      const csv = Papa.unparse(snapshots);
      buffer = Buffer.from(csv, 'utf-8');
    } else {
      const wb = new ExcelJS.Workbook();
      const dataSheet = wb.addWorksheet('Dataset');
      const cols = columns.length > 0 ? columns : Object.keys(snapshots[0] ?? {});
      dataSheet.addRow(cols);
      dataSheet.getRow(1).font = { bold: true };
      for (const snap of snapshots) {
        dataSheet.addRow(cols.map((c) => snap[c] ?? ''));
      }
      const metaSheet = wb.addWorksheet('Dataset_Metadata');
      metaSheet.addRow(['Field', 'Value']);
      metaSheet.addRow(['Dataset UID', exp.datasetUid]);
      metaSheet.addRow(['Order UID', exp.order.orderUid]);
      metaSheet.addRow(['Version', exp.versionNumber]);
      metaSheet.addRow(['Total Records', snapshots.length]);
      metaSheet.addRow(['Approved Fields', cols.join(', ')]);
      buffer = Buffer.from(await wb.xlsx.writeBuffer());
    }
  }

  const mime =
    exp.exportFormat === 'csv'
      ? 'text/csv'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Disposition', `attachment; filename="${exp.datasetUid}.${exp.exportFormat}"`);
  res.send(buffer);
});

// Scenario 8: Complete Record Traceability Inspector
exportsRouter.get('/traceability/:entityType/:entityId', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const entityType = String(req.params.entityType) as EntityType;
  const entityId = String(req.params.entityId);

  const [provenances, fieldVerifications, exportItems] = await Promise.all([
    prisma.recordProvenance.findMany({
      where: { entityType, entityId },
      include: {
        source: true,
        importBatch: { select: { id: true, fileName: true, fileFormat: true, createdAt: true } },
        importedBy: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { collectedAt: 'desc' },
    }),
    prisma.fieldVerification.findMany({
      where: { entityType, entityId },
      include: { verifiedBy: { select: { id: true, fullName: true } } },
    }),
    prisma.datasetExportItem.findMany({
      where: { entityType, entityId },
      include: {
        export: {
          include: {
            order: {
              include: {
                customer: { select: { id: true, customerUid: true, organizationName: true } },
              },
            },
          },
        },
      },
      orderBy: { export: { createdAt: 'desc' } },
    }),
  ]);

  res.json({
    entityType,
    entityId,
    sources: provenances,
    fieldVerifications,
    exportHistory: exportItems.map((item) => ({
      datasetUid: item.export.datasetUid,
      versionNumber: item.export.versionNumber,
      exportFormat: item.export.exportFormat,
      sharedAt: item.export.sharedAt,
      orderUid: item.export.order.orderUid,
      customer: item.export.order.customer,
      exportedFieldsSnapshot: item.exportedFieldsSnapshot,
    })),
  });
});
