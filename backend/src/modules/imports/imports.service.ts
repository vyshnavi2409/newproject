import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { EntityType, Prisma, VerificationLevel } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { storage } from '../../core/storage';
import {
  canonicalizeBranch,
  canonicalizeLocation,
  extractDomain,
  hashIdentifier,
  normalizeCollegeName,
  normalizeCompanyName,
  normalizeEmail,
  normalizePersonName,
  normalizePhone,
  normalizeWhitespace,
  trigramSimilarity,
} from '../../core/normalization';

export type RawRow = Record<string, string | number | boolean | null | undefined>;

const STUDENT_HEADER_SYNONYMS: Record<string, string[]> = {
  fullName: ['full_name', 'fullname', 'name', 'student_name', 'student name', 'full name'],
  email: ['email', 'email_address', 'email id', 'e-mail', 'mail'],
  mobile: ['mobile', 'mobile_number', 'phone', 'phone_number', 'contact', 'contact_no', 'mobile no'],
  altMobile: ['alt_mobile', 'alternate_mobile', 'alt_phone', 'alternate phone'],
  collegeName: ['college', 'college_name', 'college name', 'institution', 'institute'],
  city: ['city', 'college_city', 'town'],
  district: ['district', 'college_district'],
  state: ['state', 'college_state'],
  degree: ['degree', 'course', 'program'],
  branch: ['branch', 'department', 'dept', 'stream'],
  specialization: ['specialization', 'spec'],
  currentYearOfStudy: ['year', 'current_year', 'current_year_of_study', 'year of study', 'study_year'],
  admissionYear: ['admission_year', 'admitted_year', 'batch_start'],
  graduationYear: ['graduation_year', 'passout_year', 'passing_year', 'grad_year', 'passout'],
  cgpa: ['cgpa', 'gpa'],
  percentage: ['percentage', 'marks', 'percent'],
  activeBacklogs: ['backlogs', 'active_backlogs'],
  skills: ['skills', 'technical_skills', 'programming_languages', 'skill_set'],
  certifications: ['certifications', 'certificates'],
  internships: ['internships', 'internship_experience'],
  projects: ['projects'],
  resumeUrl: ['resume', 'resume_link', 'resume_url', 'cv'],
  placementStatus: ['placement_status', 'status'],
  preferredLocation: ['preferred_location', 'preferred_locations'],
};

const HR_HEADER_SYNONYMS: Record<string, string[]> = {
  fullName: ['full_name', 'full name', 'hr_name', 'hr name', 'name', 'contact_name', 'contact name'],
  designation: ['designation', 'title', 'role', 'job_title', 'job title'],
  department: ['department', 'dept'],
  companyName: ['company', 'company_name', 'company name', 'organization', 'employer'],
  companyWebsite: ['website', 'company_website', 'company website', 'url', 'domain'],
  industry: ['industry', 'sector'],
  companyCategory: ['company_category', 'company category', 'category', 'company_type', 'company type', 'type'],
  officialEmail: ['email', 'official_email', 'official email', 'work_email', 'work email', 'hr_email'],
  professionalPhone: ['phone', 'mobile', 'contact', 'professional_phone', 'professional phone', 'professional_contact_number', 'contact_number'],
  linkedinUrl: ['linkedin', 'linkedin_url', 'linkedin url', 'linkedin profile'],
  city: ['city', 'location', 'office_city', 'office city'],
  state: ['state'],
  country: ['country'],
  hiringRoles: ['hiring_roles', 'hiring roles', 'hiring_role', 'hiring role', 'roles'],
  hiringSpecialization: ['hiring_specialization', 'hiring specialization', 'hiring_experience', 'specialization'],
};

const CANDIDATE_HEADER_SYNONYMS: Record<string, string[]> = {
  fullName: ['full_name', 'full name', 'name', 'candidate_name', 'candidate name'],
  email: ['email', 'email_address', 'e-mail', 'mail'],
  mobile: ['mobile', 'mobile_number', 'phone', 'phone_number', 'contact', 'contact_no'],
  highestQualification: ['highest_qualification', 'qualification', 'degree', 'education'],
  totalExperienceMonths: ['total_experience_months', 'experience_months', 'experience', 'exp_months'],
  currentCompany: ['current_company', 'company', 'employer', 'organization'],
  noticePeriodDays: ['notice_period_days', 'notice_period', 'notice'],
  city: ['city', 'location', 'current_city'],
  state: ['state'],
  country: ['country'],
  skills: ['skills', 'technical_skills', 'skill_set'],
  resumeUrl: ['resume', 'resume_url', 'cv'],
};

const COMPANY_HEADER_SYNONYMS: Record<string, string[]> = {
  name: ['name', 'company', 'company_name', 'company name', 'organization', 'employer'],
  website: ['website', 'company_website', 'url'],
  domain: ['domain', 'company_domain'],
  industry: ['industry', 'sector'],
  companyType: ['company_type', 'company type', 'type'],
  companyCategory: ['company_category', 'company category', 'category', 'categories'],
  city: ['hq_city', 'city', 'location', 'office_city'],
  state: ['hq_state', 'state'],
  country: ['country'],
  linkedinUrl: ['linkedin', 'linkedin_url'],
  careersPageUrl: ['careers', 'careers_page', 'careers_page_url'],
  employeeSizeRange: ['employee_size_range', 'employee_size', 'size', 'headcount'],
};

const COLLEGE_HEADER_SYNONYMS: Record<string, string[]> = {
  name: ['name', 'college', 'college_name', 'college name', 'institution', 'institute'],
  universityAffiliation: ['university_affiliation', 'university', 'affiliation'],
  collegeType: ['college_type', 'type'],
  website: ['website', 'url'],
  placementCellEmail: ['placement_cell_email', 'placement_email', 'email'],
  placementCellPhone: ['placement_cell_phone', 'placement_phone', 'phone', 'mobile'],
  city: ['city', 'town'],
  district: ['district'],
  state: ['state'],
  country: ['country'],
};

export function suggestColumnMapping(headers: string[], entityType: EntityType): Record<string, string> {
  const dict =
    entityType === 'hr_contact'
      ? HR_HEADER_SYNONYMS
      : entityType === 'company'
        ? COMPANY_HEADER_SYNONYMS
        : entityType === 'college'
          ? COLLEGE_HEADER_SYNONYMS
          : entityType === 'candidate'
            ? CANDIDATE_HEADER_SYNONYMS
            : STUDENT_HEADER_SYNONYMS;
  const mapping: Record<string, string> = {};
  for (const h of headers) {
    const norm = h.trim().toLowerCase().replace(/[_-]+/g, ' ');
    for (const [targetField, synonyms] of Object.entries(dict)) {
      const normalizedSyns = synonyms.map((s) => s.toLowerCase().replace(/[_-]+/g, ' '));
      if (normalizedSyns.includes(norm) || targetField.toLowerCase() === norm.replace(/\s+/g, '')) {
        mapping[h] = targetField;
        break;
      }
    }
  }
  return mapping;
}

export async function parseUploadedRows(
  buffer: Buffer,
  fileFormat: string
): Promise<{ headers: string[]; rows: RawRow[] }> {
  const fmt = fileFormat.toLowerCase();

  if (fmt === 'xlsx' || fmt === 'excel') {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as any);
    const ws = wb.worksheets[0];
    if (!ws) return { headers: [], rows: [] };

    const headers: string[] = [];
    const rows: RawRow[] = [];
    ws.eachRow((row, rowNumber) => {
      const vals = (row.values as unknown[]).slice(1);
      if (rowNumber === 1) {
        vals.forEach((v, idx) => headers.push(normalizeWhitespace(String(v ?? `col_${idx + 1}`))));
      } else {
        const obj: RawRow = {};
        let hasData = false;
        headers.forEach((h, idx) => {
          const cellVal = vals[idx];
          const strVal =
            cellVal && typeof cellVal === 'object' && 'text' in (cellVal as any)
              ? String((cellVal as any).text)
              : cellVal ?? null;
          if (strVal !== null && String(strVal).trim() !== '') hasData = true;
          obj[h] = strVal as string | number | null;
        });
        if (hasData) rows.push(obj);
      }
    });
    return { headers, rows };
  }

  if (fmt === 'whatsapp') {
    const text = buffer.toString('utf-8');
    const blocks = text.split(/\n\s*\n+/).filter((b) => b.trim().length > 0);
    const rows: RawRow[] = [];
    const headerSet = new Set<string>();

    for (const block of blocks) {
      const obj: RawRow = {};
      // Parse "Key: Value" lines or inline phone/email extraction
      const lines = block.split('\n');
      for (const line of lines) {
        const cleaned = line.replace(/^\[\d+[^\]]*\]\s*[^:]+:\s*/, '').trim();
        const kvMatch = cleaned.match(/^([A-Za-z0-9 _/-]{2,40}):\s*(.+)$/);
        if (kvMatch) {
          const key = kvMatch[1].trim().toLowerCase().replace(/\s+/g, '_');
          obj[key] = kvMatch[2].trim();
          headerSet.add(key);
        }
      }
      if (Object.keys(obj).length === 0) {
        const emailMatch = block.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
        const phoneMatch = block.match(/(?:\+91[\s-]?)?[6-9]\d{9}/);
        if (emailMatch || phoneMatch) {
          obj['raw_message'] = block.trim();
          if (emailMatch) { obj['email'] = emailMatch[0]; headerSet.add('email'); }
          if (phoneMatch) { obj['mobile'] = phoneMatch[0]; headerSet.add('mobile'); }
          const firstLine = lines[0]?.trim();
          if (firstLine) { obj['full_name'] = firstLine.slice(0, 80); headerSet.add('full_name'); }
        }
      }
      if (Object.keys(obj).length > 0) rows.push(obj);
    }
    return { headers: Array.from(headerSet), rows };
  }

  // CSV / Google Sheets CSV export
  const csvText = buffer.toString('utf-8');
  const parsed = Papa.parse<RawRow>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => normalizeWhitespace(h),
  });
  return {
    headers: parsed.meta.fields ?? [],
    rows: parsed.data,
  };
}

export async function createImportBatchFromBuffer(params: {
  buffer: Buffer;
  fileName: string;
  fileFormat: string;
  sourceId: string;
  entityType: EntityType;
  uploadedById: string;
  customMapping?: Record<string, string>;
}) {
  const objectKey = `uploads/${Date.now()}-${params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  await storage.putBuffer(objectKey, params.buffer, 'application/octet-stream');

  const { headers, rows } = await parseUploadedRows(params.buffer, params.fileFormat);
  const autoMapping = suggestColumnMapping(headers, params.entityType);
  const columnMapping = { ...autoMapping, ...(params.customMapping ?? {}) };

  const batch = await prisma.importBatch.create({
    data: {
      sourceId: params.sourceId,
      entityType: params.entityType,
      fileName: params.fileName,
      fileFormat: params.fileFormat,
      fileObjectKey: objectKey,
      columnMapping: columnMapping as Prisma.InputJsonValue,
      totalRows: rows.length,
      status: 'mapped',
      uploadedById: params.uploadedById,
    },
  });

  // Insert staging rows in chunks of 5,000 via jsonb_to_recordset for high-speed 50k+ row ingestion
  const chunkSize = 5000;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    const payload = JSON.stringify(
      slice.map((rawData, idx) => ({
        row_number: i + idx + 1,
        raw_data: rawData,
      }))
    );
    await prisma.$executeRaw`
      INSERT INTO import_staging_rows (batch_id, row_number, raw_data)
      SELECT ${batch.id}::uuid, x.row_number, x.raw_data
      FROM jsonb_to_recordset(${payload}::jsonb) AS x(row_number int, raw_data jsonb)
    `;
  }

  return { batch, headers, columnMapping, previewCount: rows.length };
}

function applyMapping(raw: RawRow, mapping: Record<string, string>): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [srcCol, targetField] of Object.entries(mapping)) {
    if (!targetField) continue;
    const val = raw[srcCol];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      mapped[targetField] = normalizeWhitespace(String(val));
    }
  }
  // Also allow direct canonical keys (e.g. from API / manual JSON)
  for (const [k, v] of Object.entries(raw)) {
    if (!mapped[k] && v !== undefined && v !== null && String(v).trim() !== '') {
      mapped[k] = normalizeWhitespace(String(v));
    }
  }
  return mapped;
}

export async function validateAndScanBatch(batchId: string, overrideMapping?: Record<string, string>) {
  const batch = await prisma.importBatch.findUnique({ where: { id: batchId } });
  if (!batch) throw new Error('Import batch not found');

  const mapping = overrideMapping ?? (batch.columnMapping as Record<string, string>);
  if (overrideMapping) {
    await prisma.importBatch.update({
      where: { id: batchId },
      data: { columnMapping: overrideMapping as Prisma.InputJsonValue },
    });
  }

  const stagingRows = await prisma.importStagingRow.findMany({
    where: { batchId },
    orderBy: { rowNumber: 'asc' },
  });

  // Preload active suppression hashes and existing exact identifiers for fast validation
  const suppressions = await prisma.suppressionList.findMany({
    where: { entityType: batch.entityType },
    select: { identifierType: true, identifierHash: true },
  });
  const suppressedSet = new Set(suppressions.map((s) => `${s.identifierType}:${s.identifierHash}`));

  const existingEmailMap = new Map<string, string>();
  const existingPhoneMap = new Map<string, string>();
  const existingCompanyByDomain = new Map<string, { id: string; name: string }>();
  const existingCompanyNames: Array<{ id: string; name: string; norm: string }> = [];

  if (batch.entityType === 'student') {
    // Extract only emails/phones present in this batch so duplicate lookup stays O(batch) even at 2M+ DB rows
    const candidateEmails = new Set<string>();
    const candidatePhones = new Set<string>();
    for (const row of stagingRows) {
      const m = applyMapping(row.rawData as RawRow, mapping);
      const em = normalizeEmail(m.email).value;
      const ph = normalizePhone(m.mobile).value;
      if (em) candidateEmails.add(em);
      if (ph) candidatePhones.add(ph);
    }

    const emailArr = Array.from(candidateEmails);
    const phoneArr = Array.from(candidatePhones);
    for (let i = 0; i < Math.max(emailArr.length, phoneArr.length); i += 5000) {
      const emSlice = emailArr.slice(i, i + 5000);
      const phSlice = phoneArr.slice(i, i + 5000);
      const matches = await prisma.student.findMany({
        where: {
          recordStatus: { not: 'merged' },
          OR: [
            ...(emSlice.length ? [{ email: { in: emSlice } }] : []),
            ...(phSlice.length ? [{ mobileE164: { in: phSlice } }] : []),
          ],
        },
        select: { id: true, email: true, mobileE164: true },
      });
      for (const s of matches) {
        if (s.email) existingEmailMap.set(s.email.toLowerCase(), s.id);
        if (s.mobileE164) existingPhoneMap.set(s.mobileE164, s.id);
      }
    }
  } else if (batch.entityType === 'hr_contact') {
    const [existingHrs, existingCompanies] = await Promise.all([
      prisma.hrContact.findMany({
        where: { recordStatus: { not: 'merged' } },
        select: { id: true, officialEmail: true, professionalPhoneE164: true },
      }),
      prisma.company.findMany({
        where: { recordStatus: { not: 'merged' } },
        select: { id: true, name: true, normalizedName: true, domain: true },
      }),
    ]);
    for (const h of existingHrs) {
      if (h.officialEmail) existingEmailMap.set(h.officialEmail.toLowerCase(), h.id);
      if (h.professionalPhoneE164) existingPhoneMap.set(h.professionalPhoneE164, h.id);
    }
    for (const c of existingCompanies) {
      if (c.domain) existingCompanyByDomain.set(c.domain.toLowerCase(), { id: c.id, name: c.name });
      existingCompanyNames.push({ id: c.id, name: c.name, norm: c.normalizedName });
    }
  } else if (batch.entityType === 'company') {
    const existingCompanies = await prisma.company.findMany({
      where: { recordStatus: { not: 'merged' } },
      select: { id: true, name: true, normalizedName: true, domain: true },
    });
    for (const c of existingCompanies) {
      if (c.domain) existingCompanyByDomain.set(c.domain.toLowerCase(), { id: c.id, name: c.name });
      existingCompanyNames.push({ id: c.id, name: c.name, norm: c.normalizedName });
    }
  } else if (batch.entityType === 'candidate') {
    const existingCandidates = await prisma.candidate.findMany({
      where: { recordStatus: { not: 'merged' } },
      select: { id: true, email: true, mobileE164: true },
    });
    for (const cand of existingCandidates) {
      if (cand.email) existingEmailMap.set(cand.email.toLowerCase(), cand.id);
      if (cand.mobileE164) existingPhoneMap.set(cand.mobileE164, cand.id);
    }
  }

  const existingCollegeMap = new Map<string, string>();
  if (batch.entityType === 'college') {
    const existingColleges = await prisma.college.findMany({
      where: { recordStatus: { not: 'merged' } },
      select: { id: true, normalizedName: true },
    });
    for (const col of existingColleges) {
      existingCollegeMap.set(col.normalizedName, col.id);
    }
  }

  const seenBatchNames = new Set<string>();
  const seenBatchEmails = new Set<string>();
  const seenBatchPhones = new Set<string>();

  let validRows = 0;
  let duplicateRows = 0;
  let errorRows = 0;

  const updates: Array<{
    id: string;
    normalizedData: Prisma.InputJsonValue;
    validationErrors: Prisma.InputJsonValue;
    missingFields: string[];
    duplicateMatches: Prisma.InputJsonValue;
    rowAction: string;
    resolvedEntityId: string | null;
  }> = [];

  for (const row of stagingRows) {
    const raw = row.rawData as RawRow;
    const mapped = applyMapping(raw, mapping);
    const errors: Array<{ field: string; message: string }> = [];
    const missing: string[] = [];
    const dupMatches: Array<{ type: string; matchedId?: string; rule: string; similarity: number; label?: string }> = [];
    let resolvedEntityId: string | null = null;

    if (batch.entityType !== 'company' && batch.entityType !== 'college' && !mapped.fullName) {
      errors.push({ field: 'fullName', message: 'Full name is required' });
      missing.push('fullName');
    }

    if (batch.entityType === 'student') {
      const emailRes = normalizeEmail(mapped.email);
      const phoneRes = normalizePhone(mapped.mobile);
      if (emailRes.error) errors.push({ field: 'email', message: emailRes.error });
      if (phoneRes.error) errors.push({ field: 'mobile', message: phoneRes.error });
      if (!emailRes.value) missing.push('email');
      if (!phoneRes.value) missing.push('mobile');
      if (!mapped.collegeName) missing.push('collegeName');
      if (!mapped.branch) missing.push('branch');

      const cgpaNum = mapped.cgpa ? Number(mapped.cgpa) : null;
      if (cgpaNum !== null && (Number.isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 10)) {
        errors.push({ field: 'cgpa', message: 'CGPA must be between 0 and 10' });
      }
      const gradYr = mapped.graduationYear ? Number(mapped.graduationYear) : null;
      const admYr = mapped.admissionYear ? Number(mapped.admissionYear) : null;
      if (gradYr && admYr && gradYr < admYr) {
        errors.push({ field: 'graduationYear', message: 'Graduation year precedes admission year' });
      }

      // Suppression check
      if (emailRes.value && suppressedSet.has(`email:${hashIdentifier(emailRes.value)}`)) {
        errors.push({ field: 'email', message: 'Email is on suppression list' });
      }
      if (phoneRes.value && suppressedSet.has(`mobile_e164:${hashIdentifier(phoneRes.value)}`)) {
        errors.push({ field: 'mobile', message: 'Mobile is on suppression list' });
      }

      // Duplicate check (DB + intra-batch)
      if (emailRes.value) {
        const dbHit = existingEmailMap.get(emailRes.value);
        if (dbHit) {
          dupMatches.push({ type: 'existing_db', matchedId: dbHit, rule: 'exact_email', similarity: 1.0 });
          resolvedEntityId = dbHit;
        } else if (seenBatchEmails.has(emailRes.value)) {
          dupMatches.push({ type: 'intra_batch', rule: 'exact_email_batch', similarity: 1.0 });
        }
        seenBatchEmails.add(emailRes.value);
      }
      if (phoneRes.value) {
        const dbHit = existingPhoneMap.get(phoneRes.value);
        if (dbHit && dbHit !== resolvedEntityId) {
          dupMatches.push({ type: 'existing_db', matchedId: dbHit, rule: 'exact_mobile', similarity: 1.0 });
          resolvedEntityId = resolvedEntityId ?? dbHit;
        } else if (seenBatchPhones.has(phoneRes.value)) {
          dupMatches.push({ type: 'intra_batch', rule: 'exact_mobile_batch', similarity: 1.0 });
        }
        seenBatchPhones.add(phoneRes.value);
      }

      const normalized = {
        ...mapped,
        fullName: normalizeWhitespace(mapped.fullName),
        normalizedName: normalizePersonName(mapped.fullName),
        email: emailRes.value,
        mobileE164: phoneRes.value,
        branch: canonicalizeBranch(mapped.branch),
        location: canonicalizeLocation({
          city: mapped.city,
          district: mapped.district,
          state: mapped.state,
          country: mapped.country,
        }),
      };

      let rowAction = 'insert';
      if (errors.length > 0) {
        rowAction = 'fix_required';
        errorRows++;
      } else if (dupMatches.length > 0) {
        rowAction = dupMatches.some((d) => d.type === 'existing_db') ? 'merge' : 'skip';
        duplicateRows++;
      } else {
        validRows++;
      }

      updates.push({
        id: row.id,
        normalizedData: normalized as Prisma.InputJsonValue,
        validationErrors: errors as Prisma.InputJsonValue,
        missingFields: missing,
        duplicateMatches: dupMatches as Prisma.InputJsonValue,
        rowAction,
        resolvedEntityId,
      });
    } else if (batch.entityType === 'company') {
      const compName = mapped.name || mapped.companyName || '';
      if (!compName) {
        errors.push({ field: 'name', message: 'Company name is required' });
        missing.push('name');
      }
      const compNorm = normalizeCompanyName(compName);
      const compDomain = extractDomain(mapped.domain ?? mapped.website);

      if (compDomain && existingCompanyByDomain.has(compDomain)) {
        const hit = existingCompanyByDomain.get(compDomain)!;
        dupMatches.push({ type: 'existing_db', matchedId: hit.id, rule: 'exact_domain', similarity: 1.0 });
        resolvedEntityId = hit.id;
      } else if (compNorm) {
        const exactHit = existingCompanyNames.find((c) => c.norm === compNorm);
        if (exactHit) {
          dupMatches.push({ type: 'existing_db', matchedId: exactHit.id, rule: 'exact_company_name', similarity: 1.0 });
          resolvedEntityId = exactHit.id;
        } else if (seenBatchNames.has(compNorm)) {
          dupMatches.push({ type: 'intra_batch', rule: 'exact_company_batch', similarity: 1.0 });
        }
        seenBatchNames.add(compNorm);
      }

      const normalized = {
        ...mapped,
        name: normalizeWhitespace(compName),
        normalizedName: compNorm,
        domain: compDomain,
        location: canonicalizeLocation({
          city: mapped.city,
          state: mapped.state,
          country: mapped.country,
        }),
      };

      let rowAction = 'insert';
      if (errors.length > 0) {
        rowAction = 'fix_required';
        errorRows++;
      } else if (dupMatches.length > 0) {
        rowAction = dupMatches.some((d) => d.type === 'existing_db') ? 'merge' : 'skip';
        duplicateRows++;
      } else {
        validRows++;
      }

      updates.push({
        id: row.id,
        normalizedData: normalized as Prisma.InputJsonValue,
        validationErrors: errors as Prisma.InputJsonValue,
        missingFields: missing,
        duplicateMatches: dupMatches as Prisma.InputJsonValue,
        rowAction,
        resolvedEntityId,
      });
    } else if (batch.entityType === 'college') {
      const colName = mapped.name || mapped.collegeName || '';
      if (!colName) {
        errors.push({ field: 'name', message: 'College name is required' });
        missing.push('name');
      }
      const colNorm = normalizeCollegeName(colName);
      const emailRes = normalizeEmail(mapped.placementCellEmail);
      const phoneRes = normalizePhone(mapped.placementCellPhone);
      if (emailRes.error) errors.push({ field: 'placementCellEmail', message: emailRes.error });
      if (phoneRes.error) errors.push({ field: 'placementCellPhone', message: phoneRes.error });

      if (colNorm) {
        const dbHit = existingCollegeMap.get(colNorm);
        if (dbHit) {
          dupMatches.push({ type: 'existing_db', matchedId: dbHit, rule: 'exact_college_name', similarity: 1.0 });
          resolvedEntityId = dbHit;
        } else if (seenBatchNames.has(colNorm)) {
          dupMatches.push({ type: 'intra_batch', rule: 'exact_college_batch', similarity: 1.0 });
        }
        seenBatchNames.add(colNorm);
      }

      const normalized = {
        ...mapped,
        name: normalizeWhitespace(colName),
        normalizedName: colNorm,
        placementCellEmail: emailRes.value,
        placementCellPhone: phoneRes.value,
        location: canonicalizeLocation({
          city: mapped.city,
          district: mapped.district,
          state: mapped.state,
          country: mapped.country,
        }),
      };

      let rowAction = 'insert';
      if (errors.length > 0) {
        rowAction = 'fix_required';
        errorRows++;
      } else if (dupMatches.length > 0) {
        rowAction = dupMatches.some((d) => d.type === 'existing_db') ? 'merge' : 'skip';
        duplicateRows++;
      } else {
        validRows++;
      }

      updates.push({
        id: row.id,
        normalizedData: normalized as Prisma.InputJsonValue,
        validationErrors: errors as Prisma.InputJsonValue,
        missingFields: missing,
        duplicateMatches: dupMatches as Prisma.InputJsonValue,
        rowAction,
        resolvedEntityId,
      });
    } else if (batch.entityType === 'candidate') {
      const emailRes = normalizeEmail(mapped.email);
      const phoneRes = normalizePhone(mapped.mobile);
      if (emailRes.error) errors.push({ field: 'email', message: emailRes.error });
      if (phoneRes.error) errors.push({ field: 'mobile', message: phoneRes.error });
      if (!emailRes.value) missing.push('email');
      if (!phoneRes.value) missing.push('mobile');

      if (emailRes.value) {
        const dbHit = existingEmailMap.get(emailRes.value);
        if (dbHit) {
          dupMatches.push({ type: 'existing_db', matchedId: dbHit, rule: 'exact_email', similarity: 1.0 });
          resolvedEntityId = dbHit;
        } else if (seenBatchEmails.has(emailRes.value)) {
          dupMatches.push({ type: 'intra_batch', rule: 'exact_email_batch', similarity: 1.0 });
        }
        seenBatchEmails.add(emailRes.value);
      }
      if (phoneRes.value) {
        const dbHit = existingPhoneMap.get(phoneRes.value);
        if (dbHit && dbHit !== resolvedEntityId) {
          dupMatches.push({ type: 'existing_db', matchedId: dbHit, rule: 'exact_mobile', similarity: 1.0 });
          resolvedEntityId = resolvedEntityId ?? dbHit;
        } else if (seenBatchPhones.has(phoneRes.value)) {
          dupMatches.push({ type: 'intra_batch', rule: 'exact_mobile_batch', similarity: 1.0 });
        }
        seenBatchPhones.add(phoneRes.value);
      }

      const normalized = {
        ...mapped,
        fullName: normalizeWhitespace(mapped.fullName),
        normalizedName: normalizePersonName(mapped.fullName),
        email: emailRes.value,
        mobileE164: phoneRes.value,
        location: canonicalizeLocation({
          city: mapped.city,
          state: mapped.state,
          country: mapped.country,
        }),
      };

      let rowAction = 'insert';
      if (errors.length > 0) {
        rowAction = 'fix_required';
        errorRows++;
      } else if (dupMatches.length > 0) {
        rowAction = dupMatches.some((d) => d.type === 'existing_db') ? 'merge' : 'skip';
        duplicateRows++;
      } else {
        validRows++;
      }

      updates.push({
        id: row.id,
        normalizedData: normalized as Prisma.InputJsonValue,
        validationErrors: errors as Prisma.InputJsonValue,
        missingFields: missing,
        duplicateMatches: dupMatches as Prisma.InputJsonValue,
        rowAction,
        resolvedEntityId,
      });
    } else {
      // HR Contact validation
      const emailRes = normalizeEmail(mapped.officialEmail ?? mapped.email);
      const phoneRes = normalizePhone(mapped.professionalPhone ?? mapped.mobile);
      if (emailRes.error) errors.push({ field: 'officialEmail', message: emailRes.error });
      if (phoneRes.error) errors.push({ field: 'professionalPhone', message: phoneRes.error });
      if (!emailRes.value) missing.push('officialEmail');
      if (!phoneRes.value) missing.push('professionalPhone');
      if (!mapped.companyName) {
        errors.push({ field: 'companyName', message: 'Company name is required for HR contacts' });
        missing.push('companyName');
      }

      if (emailRes.value) {
        const dbHit = existingEmailMap.get(emailRes.value);
        if (dbHit) {
          dupMatches.push({ type: 'existing_db', matchedId: dbHit, rule: 'exact_email', similarity: 1.0 });
          resolvedEntityId = dbHit;
        } else if (seenBatchEmails.has(emailRes.value)) {
          dupMatches.push({ type: 'intra_batch', rule: 'exact_email_batch', similarity: 1.0 });
        }
        seenBatchEmails.add(emailRes.value);
      }
      if (phoneRes.value) {
        const dbHit = existingPhoneMap.get(phoneRes.value);
        if (dbHit && dbHit !== resolvedEntityId) {
          dupMatches.push({ type: 'existing_db', matchedId: dbHit, rule: 'exact_mobile', similarity: 1.0 });
          resolvedEntityId = resolvedEntityId ?? dbHit;
        } else if (seenBatchPhones.has(phoneRes.value)) {
          dupMatches.push({ type: 'intra_batch', rule: 'exact_mobile_batch', similarity: 1.0 });
        }
        seenBatchPhones.add(phoneRes.value);
      }

      // Fuzzy company matching check
      const compNorm = normalizeCompanyName(mapped.companyName);
      const compDomain = extractDomain(mapped.companyWebsite ?? emailRes.value);
      let matchedCompanyId: string | null = null;
      if (compDomain && existingCompanyByDomain.has(compDomain)) {
        matchedCompanyId = existingCompanyByDomain.get(compDomain)!.id;
      } else if (compNorm) {
        let best = { id: '', score: 0, name: '' };
        for (const c of existingCompanyNames) {
          const sim = trigramSimilarity(compNorm, c.norm);
          if (sim > best.score) best = { id: c.id, score: sim, name: c.name };
        }
        if (best.score >= 0.85) matchedCompanyId = best.id;
      }

      const normalized = {
        ...mapped,
        fullName: normalizeWhitespace(mapped.fullName),
        normalizedName: normalizePersonName(mapped.fullName),
        officialEmail: emailRes.value,
        professionalPhoneE164: phoneRes.value,
        companyName: normalizeWhitespace(mapped.companyName),
        companyNormalizedName: compNorm,
        companyDomain: compDomain,
        matchedCompanyId,
        location: canonicalizeLocation({
          city: mapped.city,
          state: mapped.state,
          country: mapped.country,
        }),
      };

      let rowAction = 'insert';
      if (errors.length > 0) {
        rowAction = 'fix_required';
        errorRows++;
      } else if (dupMatches.length > 0) {
        rowAction = dupMatches.some((d) => d.type === 'existing_db') ? 'merge' : 'skip';
        duplicateRows++;
      } else {
        validRows++;
      }

      updates.push({
        id: row.id,
        normalizedData: normalized as Prisma.InputJsonValue,
        validationErrors: errors as Prisma.InputJsonValue,
        missingFields: missing,
        duplicateMatches: dupMatches as Prisma.InputJsonValue,
        rowAction,
        resolvedEntityId,
      });
    }
  }

  // Persist staging row validations in bulk chunks of 5,000 rows via jsonb_to_recordset
  const txChunk = 5000;
  for (let i = 0; i < updates.length; i += txChunk) {
    const slice = updates.slice(i, i + txChunk);
    const payload = JSON.stringify(
      slice.map((u) => ({
        id: u.id,
        normalized_data: u.normalizedData,
        validation_errors: u.validationErrors,
        missing_fields: u.missingFields,
        duplicate_matches: u.duplicateMatches,
        row_action: u.rowAction,
        resolved_entity_id: u.resolvedEntityId,
      }))
    );
    await prisma.$executeRaw`
      UPDATE import_staging_rows AS t
      SET
        normalized_data = v.normalized_data,
        validation_errors = v.validation_errors,
        missing_fields = COALESCE(ARRAY(SELECT jsonb_array_elements_text(v.missing_fields)), '{}'::text[]),
        duplicate_matches = v.duplicate_matches,
        row_action = v.row_action,
        resolved_entity_id = NULLIF(v.resolved_entity_id, '')::uuid,
        updated_at = now()
      FROM jsonb_to_recordset(${payload}::jsonb) AS v(
        id uuid,
        normalized_data jsonb,
        validation_errors jsonb,
        missing_fields jsonb,
        duplicate_matches jsonb,
        row_action varchar,
        resolved_entity_id text
      )
      WHERE t.id = v.id
    `;
  }

  const updatedBatch = await prisma.importBatch.update({
    where: { id: batchId },
    data: {
      validRows,
      duplicateRows,
      errorRows,
      status: 'preview_ready',
    },
  });

  return updatedBatch;
}

export async function commitImportBatch(params: {
  batchId: string;
  approvedById: string;
  defaultSharingEligibility?: 'approved_all' | 'approved_restricted' | 'internal_only';
}) {
  const batch = await prisma.importBatch.findUnique({ where: { id: params.batchId } });
  if (!batch) throw new Error('Import batch not found');
  if (batch.status === 'completed') return batch;

  await prisma.importBatch.update({
    where: { id: batch.id },
    data: { status: 'importing', approvedById: params.approvedById },
  });

  const rows = await prisma.importStagingRow.findMany({
    where: { batchId: batch.id, rowAction: { in: ['insert', 'merge'] } },
    orderBy: { rowNumber: 'asc' },
  });

  const sharing = params.defaultSharingEligibility ?? 'approved_all';
  let importedCount = 0;

  if (batch.entityType === 'student') {
    // Pre-upsert unique locations, colleges, branches, degrees, skills
    const [existingBranches, existingDegrees, existingSkills, existingColleges, existingLocations] = await Promise.all([
      prisma.taxonomyCategory.findMany({ where: { taxonomyType: 'branch' } }),
      prisma.taxonomyCategory.findMany({ where: { taxonomyType: 'degree' } }),
      prisma.skill.findMany(),
      prisma.college.findMany({ select: { id: true, normalizedName: true, locationId: true } }),
      prisma.location.findMany({ select: { id: true, normalizedKey: true } }),
    ]);

    const branchMap = new Map(existingBranches.map((b) => [b.normalizedName, b.id]));
    const codeBranchMap = new Map(existingBranches.map((b) => [b.code.toLowerCase(), b.id]));
    const degreeMap = new Map(existingDegrees.map((d) => [d.normalizedName, d.id]));
    const skillMap = new Map(existingSkills.map((s) => [s.normalizedName, s.id]));
    const locationMap = new Map(existingLocations.map((l) => [l.normalizedKey, l.id]));
    const collegeMap = new Map(existingColleges.map((c) => [`${c.normalizedName}|${c.locationId ?? ''}`, c.id]));
    const collegeByNameOnly = new Map(existingColleges.map((c) => [c.normalizedName, c.id]));

    // Ensure all distinct locations, colleges, branches, and skills exist before bulk student insert
    for (const r of rows) {
      const n = r.normalizedData as any;
      if (n.location?.normalizedKey && !locationMap.has(n.location.normalizedKey)) {
        const loc = await prisma.location.upsert({
          where: { normalizedKey: n.location.normalizedKey },
          update: {},
          create: n.location,
        });
        locationMap.set(loc.normalizedKey, loc.id);
      }

      const locId = n.location?.normalizedKey ? locationMap.get(n.location.normalizedKey) ?? null : null;
      if (n.collegeName) {
        const cNorm = normalizeCollegeName(n.collegeName);
        const cKey = `${cNorm}|${locId ?? ''}`;
        if (!collegeMap.has(cKey) && !collegeByNameOnly.has(cNorm)) {
          const col = await prisma.college.create({
            data: {
              name: normalizeWhitespace(n.collegeName),
              normalizedName: cNorm,
              locationId: locId,
              overallVerificationStatus: 'source_verified',
            },
          });
          collegeMap.set(cKey, col.id);
          collegeByNameOnly.set(cNorm, col.id);
        }
      }

      if (n.branch) {
        const bKey = String(n.branch).toLowerCase();
        if (!branchMap.has(bKey) && !codeBranchMap.has(bKey)) {
          const br = await prisma.taxonomyCategory.upsert({
            where: { taxonomyType_normalizedName: { taxonomyType: 'branch', normalizedName: bKey } },
            update: {},
            create: {
              taxonomyType: 'branch',
              code: String(n.branch).toUpperCase().slice(0, 20),
              name: String(n.branch),
              normalizedName: bKey,
            },
          });
          branchMap.set(bKey, br.id);
          codeBranchMap.set(br.code.toLowerCase(), br.id);
        }
      }

      if (n.skills) {
        for (const sRaw of String(n.skills).split(/[,;|]/)) {
          const sClean = normalizeWhitespace(sRaw);
          if (!sClean) continue;
          const sKey = sClean.toLowerCase();
          if (!skillMap.has(sKey)) {
            const sk = await prisma.skill.upsert({
              where: { normalizedName: sKey },
              update: {},
              create: { name: sClean, normalizedName: sKey, skillType: 'technical_skill' },
            });
            skillMap.set(sKey, sk.id);
          }
        }
      }
    }

    // Handle merges first (enrich existing records)
    const mergeRows = rows.filter((r) => r.rowAction === 'merge' && r.resolvedEntityId);
    for (const mr of mergeRows) {
      const n = mr.normalizedData as any;
      await prisma.recordProvenance.create({
        data: {
          entityType: 'student',
          entityId: mr.resolvedEntityId!,
          sourceId: batch.sourceId,
          importBatchId: batch.id,
          importedById: params.approvedById,
          rawSnapshot: mr.rawData as Prisma.InputJsonValue,
        },
      });
      // Enrich only if fields were missing
      const existing = await prisma.student.findUnique({ where: { id: mr.resolvedEntityId! } });
      if (existing) {
        await prisma.student.update({
          where: { id: existing.id },
          data: {
            email: existing.email ?? n.email ?? null,
            mobileE164: existing.mobileE164 ?? n.mobileE164 ?? null,
            cgpa: existing.cgpa ?? (n.cgpa ? Number(n.cgpa) : null),
          },
        });
      }
    }

    // Chunked bulk insert for new student rows (handles 50k+ records in seconds)
    const insertRows = rows.filter((r) => r.rowAction === 'insert');
    const chunkSize = 2000;
    for (let i = 0; i < insertRows.length; i += chunkSize) {
      const chunk = insertRows.slice(i, i + chunkSize);
      const studentRecords = chunk.map((r) => {
        const n = r.normalizedData as any;
        const locId = n.location?.normalizedKey ? locationMap.get(n.location.normalizedKey) ?? null : null;
        const cNorm = n.collegeName ? normalizeCollegeName(n.collegeName) : '';
        const collegeId = cNorm ? collegeMap.get(`${cNorm}|${locId ?? ''}`) ?? collegeByNameOnly.get(cNorm) ?? null : null;
        const bKey = n.branch ? String(n.branch).toLowerCase() : '';
        const branchId = bKey ? branchMap.get(bKey) ?? codeBranchMap.get(bKey) ?? null : null;
        const dKey = n.degree ? String(n.degree).toLowerCase() : '';
        const degreeId = dKey ? degreeMap.get(dKey) ?? null : null;

        const id = crypto.randomUUID();
        return {
          row: r,
          norm: n,
          data: {
            id,
            fullName: n.fullName,
            normalizedName: n.normalizedName,
            email: n.email ?? null,
            mobileE164: n.mobileE164 ?? null,
            collegeId,
            degreeId,
            branchId,
            currentYearOfStudy: n.currentYearOfStudy ? Number(n.currentYearOfStudy) : null,
            admissionYear: n.admissionYear ? Number(n.admissionYear) : null,
            graduationYear: n.graduationYear ? Number(n.graduationYear) : null,
            cgpa: n.cgpa ? Number(n.cgpa) : null,
            percentage: n.percentage ? Number(n.percentage) : null,
            activeBacklogs: n.activeBacklogs ? Number(n.activeBacklogs) : null,
            resumeUrl: n.resumeUrl ?? null,
            placementStatus: n.placementStatus ?? 'seeking',
            primarySourceId: batch.sourceId,
            overallVerificationStatus: 'format_validated' as VerificationLevel,
            sharingEligibility: sharing,
          },
        };
      });

      await prisma.student.createMany({
        data: studentRecords.map((sr) => sr.data),
        skipDuplicates: true,
      });

      // Verify which IDs actually inserted (in case skipDuplicates dropped a late conflict)
      const insertedIds = new Set(
        (
          await prisma.student.findMany({
            where: { id: { in: studentRecords.map((sr) => sr.data.id) } },
            select: { id: true },
          })
        ).map((s) => s.id)
      );

      const provData: Prisma.RecordProvenanceCreateManyInput[] = [];
      const skillJoinData: Prisma.StudentSkillCreateManyInput[] = [];
      const fieldVerifData: Prisma.FieldVerificationCreateManyInput[] = [];

      for (const sr of studentRecords) {
        if (!insertedIds.has(sr.data.id)) continue;
        importedCount++;
        provData.push({
          entityType: 'student',
          entityId: sr.data.id,
          sourceId: batch.sourceId,
          importBatchId: batch.id,
          importedById: params.approvedById,
        });
        if (sr.data.email) {
          fieldVerifData.push({
            entityType: 'student',
            entityId: sr.data.id,
            fieldName: 'email',
            verificationStatus: 'format_validated',
            verificationMethod: 'import_regex',
          });
        }
        if (sr.data.mobileE164) {
          fieldVerifData.push({
            entityType: 'student',
            entityId: sr.data.id,
            fieldName: 'mobile_e164',
            verificationStatus: 'format_validated',
            verificationMethod: 'import_e164',
          });
        }
        if (sr.norm.skills) {
          for (const sRaw of String(sr.norm.skills).split(/[,;|]/)) {
            const sKey = normalizeWhitespace(sRaw).toLowerCase();
            const skillId = skillMap.get(sKey);
            if (skillId) {
              skillJoinData.push({ studentId: sr.data.id, skillId });
            }
          }
        }
      }

      await Promise.all([
        provData.length > 0 ? prisma.recordProvenance.createMany({ data: provData }) : Promise.resolve(),
        fieldVerifData.length > 0 ? prisma.fieldVerification.createMany({ data: fieldVerifData, skipDuplicates: true }) : Promise.resolve(),
        skillJoinData.length > 0 ? prisma.studentSkill.createMany({ data: skillJoinData, skipDuplicates: true }) : Promise.resolve(),
      ]);
    }
  } else if (batch.entityType === 'hr_contact') {
    const [existingIndustries, existingCategories, existingRoles] = await Promise.all([
      prisma.taxonomyCategory.findMany({ where: { taxonomyType: 'industry' } }),
      prisma.taxonomyCategory.findMany({ where: { taxonomyType: 'company_category' } }),
      prisma.taxonomyCategory.findMany({ where: { taxonomyType: 'job_role' } }),
    ]);
    const industryMap = new Map(existingIndustries.map((i) => [i.normalizedName, i.id]));
    const categoryMap = new Map(existingCategories.map((c) => [c.normalizedName, c.id]));
    const categoryCodeMap = new Map(existingCategories.map((c) => [c.code.toLowerCase(), c.id]));
    const roleMap = new Map(existingRoles.map((r) => [r.normalizedName, r.id]));

    for (const r of rows) {
      const n = r.normalizedData as any;
      if (r.rowAction === 'merge' && r.resolvedEntityId) {
        await prisma.recordProvenance.create({
          data: {
            entityType: 'hr_contact',
            entityId: r.resolvedEntityId,
            sourceId: batch.sourceId,
            importBatchId: batch.id,
            importedById: params.approvedById,
            rawSnapshot: r.rawData as Prisma.InputJsonValue,
          },
        });
        continue;
      }

      // Resolve or create office location
      let locId: string | null = null;
      if (n.location?.normalizedKey) {
        const loc = await prisma.location.upsert({
          where: { normalizedKey: n.location.normalizedKey },
          update: {},
          create: n.location,
        });
        locId = loc.id;
      }

      // Resolve or create Company
      let companyId = n.matchedCompanyId as string | null;
      if (!companyId) {
        if (n.companyDomain) {
          const byDom = await prisma.company.findFirst({ where: { domain: n.companyDomain, recordStatus: { not: 'merged' } } });
          if (byDom) companyId = byDom.id;
        }
        if (!companyId && n.companyNormalizedName) {
          const byNorm = await prisma.company.findFirst({ where: { normalizedName: n.companyNormalizedName, recordStatus: { not: 'merged' } } });
          if (byNorm) companyId = byNorm.id;
        }
      }

      let industryId: string | null = null;
      if (n.industry) {
        const iKey = String(n.industry).toLowerCase();
        industryId = industryMap.get(iKey) ?? null;
        if (!industryId) {
          const ind = await prisma.taxonomyCategory.upsert({
            where: { taxonomyType_normalizedName: { taxonomyType: 'industry', normalizedName: iKey } },
            update: {},
            create: {
              taxonomyType: 'industry',
              code: String(n.industry).toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 30),
              name: String(n.industry),
              normalizedName: iKey,
            },
          });
          industryId = ind.id;
          industryMap.set(iKey, ind.id);
        }
      }

      if (!companyId) {
        const comp = await prisma.company.create({
          data: {
            name: n.companyName,
            normalizedName: n.companyNormalizedName || normalizeCompanyName(n.companyName),
            domain: n.companyDomain ?? null,
            website: n.companyWebsite ?? null,
            industryId,
            companyType: n.companyCategory ?? null,
            hqLocationId: locId,
            primarySourceId: batch.sourceId,
            overallVerificationStatus: 'format_validated',
          },
        });
        companyId = comp.id;

        // Check fuzzy company duplicates against other companies
        const candidates = await prisma.company.findMany({
          where: { id: { not: comp.id }, recordStatus: { not: 'merged' } },
          select: { id: true, normalizedName: true },
          take: 300,
        });
        for (const cand of candidates) {
          const sim = trigramSimilarity(comp.normalizedName, cand.normalizedName);
          if (sim >= 0.72 && sim < 0.99) {
            await prisma.dedupCandidate.create({
              data: {
                entityType: 'company',
                recordAId: comp.id,
                recordBId: cand.id,
                matchRule: 'fuzzy_company_name',
                similarityScore: Number((sim * 100).toFixed(2)),
              },
            });
          }
        }
      }

      if (locId) {
        await prisma.companyLocation.upsert({
          where: { companyId_locationId: { companyId, locationId: locId } },
          update: {},
          create: { companyId, locationId: locId },
        });
      }

      if (n.companyCategory) {
        for (const catRaw of String(n.companyCategory).split(/[,;|]/)) {
          const cKey = normalizeWhitespace(catRaw).toLowerCase();
          if (!cKey) continue;
          const catId = categoryMap.get(cKey) ?? categoryCodeMap.get(cKey);
          if (catId) {
            await prisma.companyCategory.upsert({
              where: { companyId_categoryId: { companyId, categoryId: catId } },
              update: {},
              create: { companyId, categoryId: catId },
            });
          }
        }
      }

      // Skip if exact email/phone already exists
      const existingHr = await prisma.hrContact.findFirst({
        where: {
          recordStatus: { not: 'merged' },
          OR: [
            ...(n.officialEmail ? [{ officialEmail: n.officialEmail }] : []),
            ...(n.professionalPhoneE164 ? [{ professionalPhoneE164: n.professionalPhoneE164 }] : []),
          ],
        },
      });
      if (existingHr) continue;

      const hr = await prisma.hrContact.create({
        data: {
          fullName: n.fullName,
          normalizedName: n.normalizedName,
          designation: n.designation ?? null,
          department: n.department ?? null,
          companyId,
          officeLocationId: locId,
          officialEmail: n.officialEmail ?? null,
          professionalPhoneE164: n.professionalPhoneE164 ?? null,
          linkedinUrl: n.linkedinUrl ?? null,
          hiringSpecialization: n.hiringSpecialization ?? null,
          primarySourceId: batch.sourceId,
          overallVerificationStatus: 'format_validated',
          sharingEligibility: sharing,
        },
      });
      importedCount++;

      if (n.hiringRoles) {
        for (const roleRaw of String(n.hiringRoles).split(/[,;|]/)) {
          const rClean = normalizeWhitespace(roleRaw);
          if (!rClean) continue;
          const rKey = rClean.toLowerCase();
          let roleId = roleMap.get(rKey);
          if (!roleId) {
            const roleCat = await prisma.taxonomyCategory.upsert({
              where: { taxonomyType_normalizedName: { taxonomyType: 'job_role', normalizedName: rKey } },
              update: {},
              create: {
                taxonomyType: 'job_role',
                code: rClean.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 30),
                name: rClean,
                normalizedName: rKey,
              },
            });
            roleId = roleCat.id;
            roleMap.set(rKey, roleId);
          }
          await prisma.hrHiringRole.upsert({
            where: { hrContactId_roleCategoryId: { hrContactId: hr.id, roleCategoryId: roleId } },
            update: {},
            create: { hrContactId: hr.id, roleCategoryId: roleId },
          });
        }
      }

      await prisma.recordProvenance.create({
        data: {
          entityType: 'hr_contact',
          entityId: hr.id,
          sourceId: batch.sourceId,
          importBatchId: batch.id,
          importedById: params.approvedById,
        },
      });
    }
  } else if (batch.entityType === 'company') {
    const [existingIndustries, existingCategories] = await Promise.all([
      prisma.taxonomyCategory.findMany({ where: { taxonomyType: 'industry' } }),
      prisma.taxonomyCategory.findMany({ where: { taxonomyType: 'company_category' } }),
    ]);
    const industryMap = new Map(existingIndustries.map((i) => [i.normalizedName, i.id]));
    const categoryMap = new Map(existingCategories.map((c) => [c.normalizedName, c.id]));
    const categoryCodeMap = new Map(existingCategories.map((c) => [c.code.toLowerCase(), c.id]));

    for (const r of rows) {
      const n = r.normalizedData as any;
      if (r.rowAction === 'merge' && r.resolvedEntityId) {
        await prisma.recordProvenance.create({
          data: {
            entityType: 'company',
            entityId: r.resolvedEntityId,
            sourceId: batch.sourceId,
            importBatchId: batch.id,
            importedById: params.approvedById,
            rawSnapshot: r.rawData as Prisma.InputJsonValue,
          },
        });
        continue;
      }

      let locId: string | null = null;
      if (n.location?.normalizedKey) {
        const loc = await prisma.location.upsert({
          where: { normalizedKey: n.location.normalizedKey },
          update: {},
          create: n.location,
        });
        locId = loc.id;
      }

      let industryId: string | null = null;
      if (n.industry) {
        const iKey = String(n.industry).toLowerCase();
        industryId = industryMap.get(iKey) ?? null;
        if (!industryId) {
          const ind = await prisma.taxonomyCategory.upsert({
            where: { taxonomyType_normalizedName: { taxonomyType: 'industry', normalizedName: iKey } },
            update: {},
            create: {
              taxonomyType: 'industry',
              code: String(n.industry).toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 30),
              name: String(n.industry),
              normalizedName: iKey,
            },
          });
          industryId = ind.id;
          industryMap.set(iKey, ind.id);
        }
      }

      const comp = await prisma.company.create({
        data: {
          name: n.name,
          normalizedName: n.normalizedName || normalizeCompanyName(n.name),
          domain: n.domain ?? null,
          website: n.website ?? null,
          linkedinUrl: n.linkedinUrl ?? null,
          careersPageUrl: n.careersPageUrl ?? null,
          employeeSizeRange: n.employeeSizeRange ?? null,
          companyType: n.companyType ?? null,
          industryId,
          hqLocationId: locId,
          primarySourceId: batch.sourceId,
          overallVerificationStatus: 'format_validated',
        },
      });
      importedCount++;

      if (locId) {
        await prisma.companyLocation.upsert({
          where: { companyId_locationId: { companyId: comp.id, locationId: locId } },
          update: { isHeadquarters: true },
          create: { companyId: comp.id, locationId: locId, isHeadquarters: true },
        });
      }

      if (n.companyCategory) {
        for (const catRaw of String(n.companyCategory).split(/[,;|]/)) {
          const cKey = normalizeWhitespace(catRaw).toLowerCase();
          if (!cKey) continue;
          const catId = categoryMap.get(cKey) ?? categoryCodeMap.get(cKey);
          if (catId) {
            await prisma.companyCategory.upsert({
              where: { companyId_categoryId: { companyId: comp.id, categoryId: catId } },
              update: {},
              create: { companyId: comp.id, categoryId: catId },
            });
          }
        }
      }

      await prisma.recordProvenance.create({
        data: {
          entityType: 'company',
          entityId: comp.id,
          sourceId: batch.sourceId,
          importBatchId: batch.id,
          importedById: params.approvedById,
        },
      });
    }
  } else if (batch.entityType === 'college') {
    for (const r of rows) {
      const n = r.normalizedData as any;
      if (r.rowAction === 'merge' && r.resolvedEntityId) {
        await prisma.recordProvenance.create({
          data: {
            entityType: 'college',
            entityId: r.resolvedEntityId,
            sourceId: batch.sourceId,
            importBatchId: batch.id,
            importedById: params.approvedById,
            rawSnapshot: r.rawData as Prisma.InputJsonValue,
          },
        });
        continue;
      }

      let locId: string | null = null;
      if (n.location?.normalizedKey) {
        const loc = await prisma.location.upsert({
          where: { normalizedKey: n.location.normalizedKey },
          update: {},
          create: n.location,
        });
        locId = loc.id;
      }

      const col = await prisma.college.create({
        data: {
          name: n.name,
          normalizedName: n.normalizedName || normalizeCollegeName(n.name),
          locationId: locId,
          universityAffiliation: n.universityAffiliation ?? null,
          collegeType: n.collegeType ?? 'Engineering',
          website: n.website ?? null,
          placementCellEmail: n.placementCellEmail ?? null,
          placementCellPhone: n.placementCellPhone ?? null,
          overallVerificationStatus: 'format_validated',
        },
      });
      importedCount++;

      await prisma.recordProvenance.create({
        data: {
          entityType: 'college',
          entityId: col.id,
          sourceId: batch.sourceId,
          importBatchId: batch.id,
          importedById: params.approvedById,
        },
      });
    }
  } else if (batch.entityType === 'candidate') {
    const existingSkills = await prisma.skill.findMany();
    const skillMap = new Map(existingSkills.map((s) => [s.normalizedName, s.id]));

    for (const r of rows) {
      const n = r.normalizedData as any;
      if (r.rowAction === 'merge' && r.resolvedEntityId) {
        await prisma.recordProvenance.create({
          data: {
            entityType: 'candidate',
            entityId: r.resolvedEntityId,
            sourceId: batch.sourceId,
            importBatchId: batch.id,
            importedById: params.approvedById,
            rawSnapshot: r.rawData as Prisma.InputJsonValue,
          },
        });
        continue;
      }

      let locId: string | null = null;
      if (n.location?.normalizedKey) {
        const loc = await prisma.location.upsert({
          where: { normalizedKey: n.location.normalizedKey },
          update: {},
          create: n.location,
        });
        locId = loc.id;
      }

      const cand = await prisma.candidate.create({
        data: {
          fullName: n.fullName,
          normalizedName: n.normalizedName || normalizePersonName(n.fullName),
          email: n.email ?? null,
          mobileE164: n.mobileE164 ?? null,
          currentLocationId: locId,
          highestQualification: n.highestQualification ?? null,
          totalExperienceMonths: n.totalExperienceMonths ? Number(n.totalExperienceMonths) : 0,
          currentCompany: n.currentCompany ?? null,
          noticePeriodDays: n.noticePeriodDays ? Number(n.noticePeriodDays) : null,
          resumeUrl: n.resumeUrl ?? null,
          primarySourceId: batch.sourceId,
          overallVerificationStatus: 'format_validated',
          sharingEligibility: sharing,
        },
      });
      importedCount++;

      if (n.skills) {
        for (const sRaw of String(n.skills).split(/[,;|]/)) {
          const sClean = normalizeWhitespace(sRaw);
          if (!sClean) continue;
          const sKey = sClean.toLowerCase();
          let skillId = skillMap.get(sKey);
          if (!skillId) {
            const sk = await prisma.skill.upsert({
              where: { normalizedName: sKey },
              update: {},
              create: { name: sClean, normalizedName: sKey, skillType: 'technical_skill' },
            });
            skillId = sk.id;
            skillMap.set(sKey, skillId);
          }
          await prisma.candidateSkill.upsert({
            where: { candidateId_skillId: { candidateId: cand.id, skillId } },
            update: {},
            create: { candidateId: cand.id, skillId },
          });
        }
      }

      await prisma.recordProvenance.create({
        data: {
          entityType: 'candidate',
          entityId: cand.id,
          sourceId: batch.sourceId,
          importBatchId: batch.id,
          importedById: params.approvedById,
        },
      });
    }
  }

  const finalBatch = await prisma.importBatch.update({
    where: { id: batch.id },
    data: {
      importedRows: importedCount,
      status: 'completed',
      completedAt: new Date(),
    },
  });

  return finalBatch;
}
