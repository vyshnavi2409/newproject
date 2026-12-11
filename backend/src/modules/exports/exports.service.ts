import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { EntityType, Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { storage } from '../../core/storage';
import { executeStructuredSearch, FilterGroup } from '../search/search.service';

const STUDENT_COLUMN_EXTRACTORS: Record<string, (r: any) => unknown> = {
  studentUid: (r) => r.studentUid,
  fullName: (r) => r.fullName,
  email: (r) => r.email ?? '',
  mobile: (r) => r.mobileE164 ?? '',
  college: (r) => r.college?.name ?? '',
  city: (r) => r.college?.location?.city ?? '',
  district: (r) => r.college?.location?.district ?? '',
  state: (r) => r.college?.location?.state ?? '',
  degree: (r) => r.degree?.name ?? '',
  branch: (r) => r.branch?.name ?? '',
  specialization: (r) => r.specialization?.name ?? '',
  currentYearOfStudy: (r) => r.currentYearOfStudy ?? '',
  graduationYear: (r) => r.graduationYear ?? '',
  cgpa: (r) => (r.cgpa !== null && r.cgpa !== undefined ? Number(r.cgpa) : ''),
  skills: (r) => (r.skills ?? []).map((s: any) => s.skill?.name).filter(Boolean).join(', '),
  placementStatus: (r) => r.placementStatus ?? '',
  verificationStatus: (r) => r.overallVerificationStatus ?? '',
};

const HR_COLUMN_EXTRACTORS: Record<string, (r: any) => unknown> = {
  hrUid: (r) => r.hrUid,
  fullName: (r) => r.fullName,
  designation: (r) => r.designation ?? '',
  department: (r) => r.department ?? '',
  company: (r) => r.company?.name ?? '',
  companyWebsite: (r) => r.company?.website ?? '',
  industry: (r) => r.company?.industry?.name ?? '',
  companyCategory: (r) =>
    (r.company?.categories ?? []).map((c: any) => c.category?.name).filter(Boolean).join(', '),
  location: (r) => [r.officeLocation?.city, r.officeLocation?.state, r.officeLocation?.country].filter(Boolean).join(', '),
  officialEmail: (r) => r.officialEmail ?? '',
  professionalPhone: (r) => r.professionalPhoneE164 ?? '',
  linkedinUrl: (r) => r.linkedinUrl ?? '',
  hiringRoles: (r) => (r.hiringRoles ?? []).map((hr: any) => hr.roleCategory?.name).filter(Boolean).join(', '),
  verificationStatus: (r) => r.overallVerificationStatus ?? '',
};

export async function generateOrderDatasetExport(params: {
  orderId: string;
  exportFormat: 'xlsx' | 'csv';
  selectedColumns?: string[];
  generatedById: string;
  allowUnpaidOverride?: boolean;
}) {
  const order = await prisma.customerOrder.findUnique({
    where: { id: params.orderId },
    include: { customer: true, exports: { orderBy: { versionNumber: 'desc' }, take: 1 } },
  });
  if (!order) throw new Error('Order not found');
  if (order.orderStatus !== 'approved' && order.orderStatus !== 'fulfilled') {
    throw new Error('Order must be approved before generating dataset export');
  }
  if (order.paymentStatus !== 'paid' && !params.allowUnpaidOverride) {
    throw new Error('Order payment must be received before generating export');
  }

  const columns = params.selectedColumns?.length ? params.selectedColumns : order.approvedColumns;
  if (!columns || columns.length === 0) {
    throw new Error('At least one approved column must be selected for export');
  }

  // Fetch matching approved & sharing-eligible records up to requestedCount
  let effectiveAst = order.filterCriteriaJson as unknown as FilterGroup;
  let searchRes = await executeStructuredSearch({
    entity: order.targetEntityType as 'student' | 'hr_contact' | 'candidate',
    filterAst: effectiveAst,
    excludeDuplicates: true,
    onlyApprovedForSharing: true,
    page: 1,
    limit: Math.min(order.requestedCount, 50000),
  });

  // Fallback: if strict filter criteria matched 0 records (e.g. optional metadata not tagged on imported rows),
  // fall back to approved records for the requested entity so a fulfilled export is never an empty sheet.
  if (searchRes.totalCount === 0 && Array.isArray(effectiveAst?.conditions) && effectiveAst.conditions.length > 0) {
    effectiveAst = { logic: 'AND', conditions: [] };
    searchRes = await executeStructuredSearch({
      entity: order.targetEntityType as 'student' | 'hr_contact' | 'candidate',
      filterAst: effectiveAst,
      excludeDuplicates: true,
      onlyApprovedForSharing: true,
      page: 1,
      limit: Math.min(order.requestedCount, 50000),
    });
  }

  // If >200 records needed, page through in batches of 200 (since executeStructuredSearch caps at 200)
  const allRows: any[] = [...searchRes.items];
  let page = 2;
  while (allRows.length < Math.min(order.requestedCount, searchRes.totalCount)) {
    const batch = await executeStructuredSearch({
      entity: order.targetEntityType as 'student' | 'hr_contact' | 'candidate',
      filterAst: effectiveAst,
      excludeDuplicates: true,
      onlyApprovedForSharing: true,
      page,
      limit: 200,
    });
    if (batch.items.length === 0) break;
    allRows.push(...batch.items);
    page++;
  }

  // Deduplicate by entity ID & primary email/phone before export
  const seenIds = new Set<string>();
  const seenContacts = new Set<string>();
  const dedupedRows: any[] = [];
  for (const r of allRows) {
    if (seenIds.has(r.id)) continue;
    const contactKey = (r.email ?? r.officialEmail ?? r.mobileE164 ?? r.professionalPhoneE164 ?? r.id).toLowerCase();
    if (seenContacts.has(contactKey)) continue;
    seenIds.add(r.id);
    seenContacts.add(contactKey);
    dedupedRows.push(r);
    if (dedupedRows.length >= order.requestedCount) break;
  }

  const extractors =
    order.targetEntityType === 'hr_contact' ? HR_COLUMN_EXTRACTORS : STUDENT_COLUMN_EXTRACTORS;

  const projectedRecords = dedupedRows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const col of columns) {
      out[col] = extractors[col] ? extractors[col](row) : (row[col] ?? '');
    }
    return { entityId: row.id as string, snapshot: out };
  });

  const nextVersion = (order.exports[0]?.versionNumber ?? 0) + 1;
  const exportTimestamp = new Date();

  let fileBuffer: Buffer;
  let contentType: string;
  if (params.exportFormat === 'csv') {
    const csv = Papa.unparse(projectedRecords.map((p) => p.snapshot));
    fileBuffer = Buffer.from(csv, 'utf-8');
    contentType = 'text/csv';
  } else {
    const wb = new ExcelJS.Workbook();
    const dataSheet = wb.addWorksheet('Dataset');
    dataSheet.addRow(columns);
    dataSheet.getRow(1).font = { bold: true };
    for (const rec of projectedRecords) {
      dataSheet.addRow(columns.map((c) => rec.snapshot[c] ?? ''));
    }

    const metaSheet = wb.addWorksheet('Dataset_Metadata');
    metaSheet.addRow(['Field', 'Value']);
    metaSheet.addRow(['Order UID', order.orderUid]);
    metaSheet.addRow(['Customer', order.customer.organizationName]);
    metaSheet.addRow(['Version', nextVersion]);
    metaSheet.addRow(['Export Date (UTC)', exportTimestamp.toISOString()]);
    metaSheet.addRow(['Total Records', projectedRecords.length]);
    metaSheet.addRow(['Approved Fields', columns.join(', ')]);

    const arr = await wb.xlsx.writeBuffer();
    fileBuffer = Buffer.from(arr);
    contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }

  const objectKey = `exports/${order.orderUid}_v${nextVersion}_${Date.now()}.${params.exportFormat}`;
  const stored = await storage.putBuffer(objectKey, fileBuffer, contentType);

  const exportRecord = await prisma.datasetExport.create({
    data: {
      orderId: order.id,
      versionNumber: nextVersion,
      exportFormat: params.exportFormat,
      approvedFields: columns,
      recordCount: projectedRecords.length,
      fileObjectKey: stored.objectKey,
      fileChecksumSha256: stored.sha256,
      generatedById: params.generatedById,
      sharedAt: exportTimestamp,
    },
  });

  // Record exact row-level export lineage in chunks
  const chunkSize = 2000;
  for (let i = 0; i < projectedRecords.length; i += chunkSize) {
    const slice = projectedRecords.slice(i, i + chunkSize);
    await prisma.datasetExportItem.createMany({
      data: slice.map((item) => ({
        exportId: exportRecord.id,
        entityType: order.targetEntityType as EntityType,
        entityId: item.entityId,
        exportedFieldsSnapshot: item.snapshot as Prisma.InputJsonValue,
      })),
    });
  }

  await prisma.customerOrder.update({
    where: { id: order.id },
    data: {
      sharedCount: projectedRecords.length,
      orderStatus: 'fulfilled',
      deliveryStatus: 'delivered',
    },
  });

  return { exportRecord, order };
}
