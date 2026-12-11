import crypto from 'crypto';
import ExcelJS from 'exceljs';
import Papa from 'papaparse';

export type SegregatedCategory = 'student' | 'hr_contact' | 'company' | 'college' | 'candidate' | 'other';

export interface CleaningCorrection {
  sheet: string;
  row: number;
  column: string;
  original: string;
  cleaned: string;
  reason:
    | 'Acronym / Alias Match'
    | 'Spelling / Typo Fix'
    | 'Case & Whitespace Fix'
    | 'Email Typo Fix'
    | 'Phone Standardized'
    | 'Branch / State Standardized';
}

export interface SegregatedSheetResult {
  originalSheetName: string;
  category: SegregatedCategory;
  rawRowCount: number;
  cleanRowCount: number;
  duplicatesRemoved: number;
  columns: string[];
  cleanedRows: Record<string, string>[];
  previewRows: Record<string, string>[];
}

export interface CleaningJobResult {
  jobId: string;
  fileName: string;
  createdAt: string;
  summary: {
    totalSheets: number;
    totalRawRows: number;
    totalCleanRows: number;
    duplicatesRemoved: number;
    totalCorrections: number;
    acronymMerges: number;
    spellingFixes: number;
    caseFixes: number;
    contactFixes: number;
    segregationCounts: Record<SegregatedCategory, number>;
  };
  sheets: SegregatedSheetResult[];
  corrections: CleaningCorrection[];
  entityClusters: Array<{
    field: string;
    canonical: string;
    mergedVariants: string[];
    occurrencesFixed: number;
  }>;
}

// In-memory store of recent cleaning jobs for instant cleaned Excel download (TTL 30 min, max 20 jobs)
const jobCache = new Map<string, { result: CleaningJobResult; expiresAt: number }>();

export function getCleaningJob(jobId: string): CleaningJobResult | null {
  const entry = jobCache.get(jobId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    jobCache.delete(jobId);
    return null;
  }
  return entry.result;
}

// Built-in canonical alias maps for Indian colleges, branches, states, and email domains
const KNOWN_COLLEGE_ALIASES: Record<string, string> = {
  gpcet: 'G. Pullaiah College of Engineering and Technology',
  gpceat: 'G. Pullaiah College of Engineering and Technology',
  gpullaiahcollegeofengineeringandtechnology: 'G. Pullaiah College of Engineering and Technology',
  gprec: 'G. Pulla Reddy Engineering College',
  gpullareddyengineeringcollege: 'G. Pulla Reddy Engineering College',
  rgmcet: 'Rajeev Gandhi Memorial College of Engineering and Technology',
  jntua: 'Jawaharlal Nehru Technological University Anantapur',
  jntuh: 'Jawaharlal Nehru Technological University Hyderabad',
  jntuk: 'Jawaharlal Nehru Technological University Kakinada',
  svec: 'Sree Vidyanikethan Engineering College',
  svce: 'Sri Venkateswara College of Engineering',
  cbit: 'Chaitanya Bharathi Institute of Technology',
  vnrvjiet: 'VNR Vignana Jyothi Institute of Engineering and Technology',
  klu: 'KL University',
  vit: 'Vellore Institute of Technology',
  srm: 'SRM Institute of Science and Technology',
  giet: 'Godavari Institute of Engineering and Technology',
  vvit: 'Vasireddy Venkatadri Institute of Technology',
  vrsec: 'Velagapudi Ramakrishna Siddhartha Engineering College',
  pvpsit: 'Prasad V. Potluri Siddhartha Institute of Technology',
  anits: 'Anil Neerukonda Institute of Technology and Sciences',
  gvpce: 'Gayatri Vidya Parishad College of Engineering',
  mrec: 'Malla Reddy Engineering College',
  cmrcet: 'CMR College of Engineering & Technology',
};

const BRANCH_ALIASES: Record<string, string> = {
  cse: 'CSE',
  computerscience: 'CSE',
  computerscienceandengineering: 'CSE',
  computerscienceengineering: 'CSE',
  computerscienceengg: 'CSE',
  compsci: 'CSE',
  cs: 'CSE',
  csm: 'CSE (AI & ML)',
  cai: 'CSE (AI & ML)',
  aiml: 'AI & ML',
  aiandml: 'AI & ML',
  artificialintelligenceandmachinelearning: 'AI & ML',
  artificialintelligence: 'AI & ML',
  csd: 'CSE (Data Science)',
  ds: 'Data Science',
  datascience: 'Data Science',
  ece: 'ECE',
  electronicsandcommunication: 'ECE',
  electronicsandcommunicationengineering: 'ECE',
  electronicscommunication: 'ECE',
  eee: 'EEE',
  electricalandelectronics: 'EEE',
  electricalandelectronicsengineering: 'EEE',
  it: 'IT',
  informationtechnology: 'IT',
  mech: 'Mechanical',
  me: 'Mechanical',
  mechanicalengineering: 'Mechanical',
  civil: 'Civil',
  ce: 'Civil',
  civilengineering: 'Civil',
  mba: 'MBA',
  mca: 'MCA',
  bba: 'BBA',
  bca: 'BCA',
};

const STATE_ALIASES: Record<string, string> = {
  ap: 'Andhra Pradesh',
  andhra: 'Andhra Pradesh',
  andhrapradesh: 'Andhra Pradesh',
  ts: 'Telangana',
  tg: 'Telangana',
  telangana: 'Telangana',
  telengana: 'Telangana',
  ka: 'Karnataka',
  karnataka: 'Karnataka',
  tn: 'Tamil Nadu',
  tamilnadu: 'Tamil Nadu',
  mh: 'Maharashtra',
  maharashtra: 'Maharashtra',
  kl: 'Kerala',
  kerala: 'Kerala',
  dl: 'Delhi',
  delhi: 'Delhi',
  newdelhi: 'Delhi',
  up: 'Uttar Pradesh',
  uttarpradesh: 'Uttar Pradesh',
  gj: 'Gujarat',
  gujarat: 'Gujarat',
  wb: 'West Bengal',
  westbengal: 'West Bengal',
  rj: 'Rajasthan',
  rajasthan: 'Rajasthan',
  mp: 'Madhya Pradesh',
  madhyapradesh: 'Madhya Pradesh',
};

const CITY_TYPOS: Record<string, string> = {
  hyderbad: 'Hyderabad',
  hydrabad: 'Hyderabad',
  hyd: 'Hyderabad',
  banglore: 'Bengaluru',
  bangalore: 'Bengaluru',
  bengaluru: 'Bengaluru',
  blr: 'Bengaluru',
  vijaywada: 'Vijayawada',
  vijyawada: 'Vijayawada',
  vizag: 'Visakhapatnam',
  vishakhapatnam: 'Visakhapatnam',
  visakhapatnam: 'Visakhapatnam',
  kurnol: 'Kurnool',
  kurnool: 'Kurnool',
  tirupathi: 'Tirupati',
  tirupati: 'Tirupati',
  chenai: 'Chennai',
  chennai: 'Chennai',
  madras: 'Chennai',
  anantpur: 'Anantapur',
  ananthapur: 'Anantapur',
  anantapur: 'Anantapur',
  guntur: 'Guntur',
  nellore: 'Nellore',
  kadapa: 'Kadapa',
  cuddapah: 'Kadapa',
};

const EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.con': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmial.com': 'hotmail.com',
};

const STOP_WORDS = new Set(['of', 'and', 'for', 'the', 'in', 'at', 'to', 'on', '&']);

function compactKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cleanSpaces(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function toTitleCase(s: string): string {
  const cleaned = cleanSpaces(s);
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((word) => {
      const lower = word.toLowerCase();
      if (STOP_WORDS.has(lower) && word !== cleaned.split(' ')[0]) return lower;
      // Preserve short all-caps acronyms like "G.", "IIIT", "CSE", "PVT"
      if (/^[A-Z]{2,5}$/.test(word) && word.length <= 4) return word;
      if (/^[a-z]\.$/i.test(word)) return word.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function computeAcronyms(phrase: string): string[] {
  const words = phrase
    .replace(/[.,()\-_/&]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length < 3) return [];
  const allInitials = words.map((w) => w[0].toLowerCase()).join('');
  const significantInitials = words
    .filter((w) => !STOP_WORDS.has(w.toLowerCase()))
    .map((w) => w[0].toLowerCase())
    .join('');
  return Array.from(new Set([allInitials, significantInitials])).filter((a) => a.length >= 3 && a.length <= 10);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  // Quick length guard
  if (Math.abs(a.length - b.length) > Math.max(3, Math.floor(Math.max(a.length, b.length) * 0.25))) {
    return 999;
  }
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  const dist = levenshtein(a, b);
  if (dist >= 999) return 0;
  return 1 - dist / maxLen;
}

function detectColumnRole(colName: string):
  | 'name'
  | 'email'
  | 'phone'
  | 'college'
  | 'company'
  | 'branch'
  | 'state'
  | 'city'
  | 'other' {
  const k = compactKey(colName);
  if (k.includes('email') || k.includes('mail')) return 'email';
  if (k.includes('phone') || k.includes('mobile') || k.includes('contactno') || k.includes('whatsapp') || k === 'phno') return 'phone';
  if (k.includes('college') || k.includes('institute') || k.includes('university') || k.includes('campus')) return 'college';
  if (k.includes('company') || k.includes('organization') || k.includes('orgname') || k.includes('employer')) return 'company';
  if (k.includes('branch') || k.includes('department') || k.includes('stream') || k === 'dept') return 'branch';
  if (k === 'state' || k.includes('statename')) return 'state';
  if (k === 'city' || k.includes('district') || k.includes('location') || k.includes('town')) return 'city';
  if (k === 'name' || k.includes('fullname') || k.includes('studentname') || k.includes('hrname') || k.includes('candidatename')) return 'name';
  return 'other';
}

export function classifySheetCategory(sheetName: string, columns: string[]): SegregatedCategory {
  const s = sheetName.toLowerCase();
  const cols = columns.map((c) => c.toLowerCase()).join(' ');

  if (/\b(hr|recruiter|talent|hiring manager|placement officer)\b/.test(s)) return 'hr_contact';
  if (/\b(college|aishe|campus|university|institute)\b/.test(s) && !/\b(student|placement|eamcet)\b/.test(s)) return 'college';
  if (/\b(company|companies|employer|mnc|corporate|startup)\b/.test(s) && !/\b(hr|recruiter|student)\b/.test(s)) return 'company';
  if (/\b(student|eamcet|placement|btech|cohort|alumni|batch|intern)\b/.test(s)) return 'student';
  if (/\b(candidate|applicant|jobseeker|resume)\b/.test(s)) return 'candidate';

  // Fallback to column signals
  if (/official.*email|hr.*name|designation|hiring.*role|recruiter/.test(cols)) return 'hr_contact';
  if (/hall.*ticket|roll.*no|cgpa|branch|graduation|semester|eamcet|student/.test(cols)) return 'student';
  if (/aishe|university.*affiliation|college.*type|principal/.test(cols)) return 'college';
  if (/company.*type|industry|headquarters|website|employees/.test(cols) && !/student|branch|cgpa/.test(cols)) return 'company';
  if (/experience|qualification|resume|candidate/.test(cols)) return 'candidate';
  return 'other';
}

function cleanEmail(raw: string): { value: string; fixed: boolean; reason?: CleaningCorrection['reason'] } {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) return { value: '', fixed: false };
  const lower = trimmed.toLowerCase();
  const atIdx = lower.indexOf('@');
  if (atIdx > 0) {
    const local = lower.slice(0, atIdx);
    const domain = lower.slice(atIdx + 1);
    if (EMAIL_DOMAIN_TYPOS[domain]) {
      return { value: `${local}@${EMAIL_DOMAIN_TYPOS[domain]}`, fixed: true, reason: 'Email Typo Fix' };
    }
  }
  if (lower !== raw) {
    return { value: lower, fixed: true, reason: 'Case & Whitespace Fix' };
  }
  return { value: lower, fixed: false };
}

function cleanPhone(raw: string): { value: string; fixed: boolean; reason?: CleaningCorrection['reason'] } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: '', fixed: false };
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    const formatted = `+91${digits}`;
    return { value: formatted, fixed: formatted !== raw, reason: 'Phone Standardized' };
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    const formatted = `+${digits}`;
    return { value: formatted, fixed: formatted !== raw, reason: 'Phone Standardized' };
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    const formatted = `+91${digits.slice(1)}`;
    return { value: formatted, fixed: formatted !== raw, reason: 'Phone Standardized' };
  }
  return { value: cleanSpaces(raw), fixed: cleanSpaces(raw) !== raw, reason: 'Case & Whitespace Fix' };
}

// Build fuzzy + acronym canonicalization map for a set of values in a column (college / company / city)
function buildCanonicalClusterMap(
  values: string[],
  role: 'college' | 'company' | 'city'
): {
  map: Map<string, { canonical: string; reason: CleaningCorrection['reason'] }>;
  clusters: Array<{ canonical: string; mergedVariants: string[]; occurrencesFixed: number }>;
} {
  const freq = new Map<string, number>();
  for (const raw of values) {
    const c = cleanSpaces(raw);
    if (!c) continue;
    freq.set(c, (freq.get(c) ?? 0) + 1);
  }

  // Step 1: Identify long full-name candidates and build dynamic acronym lookup
  const dynamicAcronymToFull = new Map<string, string>();
  const uniqueCleaned = Array.from(freq.keys());

  // Sort longest & most frequent first so full names become cluster anchors
  const sortedByLengthAndFreq = [...uniqueCleaned].sort((a, b) => {
    const lenDiff = b.length - a.length;
    if (Math.abs(lenDiff) >= 6) return lenDiff;
    return (freq.get(b) ?? 0) - (freq.get(a) ?? 0);
  });

  if (role === 'college' || role === 'company') {
    for (const val of sortedByLengthAndFreq) {
      if (val.split(/\s+/).length >= 3) {
        const niceFull = toTitleCase(val);
        for (const acr of computeAcronyms(val)) {
          if (!dynamicAcronymToFull.has(acr)) {
            dynamicAcronymToFull.set(acr, niceFull);
          }
        }
      }
    }
  }

  // Step 2: Cluster similar spellings & exact case-insensitive matches
  const clusterAnchors: Array<{
    canonical: string;
    compact: string;
    variants: Map<string, { count: number; reason: CleaningCorrection['reason'] }>;
  }> = [];

  for (const rawVal of sortedByLengthAndFreq) {
    const comp = compactKey(rawVal);
    if (!comp) continue;
    const count = freq.get(rawVal) ?? 1;

    // 2a. Check built-in college alias or city typo first
    if (role === 'college' && KNOWN_COLLEGE_ALIASES[comp]) {
      const target = KNOWN_COLLEGE_ALIASES[comp];
      const targetComp = compactKey(target);
      let anchor = clusterAnchors.find((a) => a.compact === targetComp);
      if (!anchor) {
        anchor = { canonical: target, compact: targetComp, variants: new Map() };
        clusterAnchors.push(anchor);
      }
      if (rawVal !== anchor.canonical) {
        const isAcronym = rawVal.length <= 10 && !rawVal.includes(' ');
        anchor.variants.set(rawVal, {
          count,
          reason: isAcronym ? 'Acronym / Alias Match' : comp === targetComp ? 'Case & Whitespace Fix' : 'Spelling / Typo Fix',
        });
      }
      continue;
    }

    if (role === 'city' && CITY_TYPOS[comp]) {
      const target = CITY_TYPOS[comp];
      const targetComp = compactKey(target);
      let anchor = clusterAnchors.find((a) => a.compact === targetComp);
      if (!anchor) {
        anchor = { canonical: target, compact: targetComp, variants: new Map() };
        clusterAnchors.push(anchor);
      }
      if (rawVal !== anchor.canonical) {
        anchor.variants.set(rawVal, {
          count,
          reason: comp === targetComp ? 'Case & Whitespace Fix' : 'Spelling / Typo Fix',
        });
      }
      continue;
    }

    // 2b. Check dynamic acronym match (e.g., "GPCET" -> "G. Pullaiah College of Engineering and Technology")
    if ((role === 'college' || role === 'company') && dynamicAcronymToFull.has(comp)) {
      const target = dynamicAcronymToFull.get(comp)!;
      const targetComp = compactKey(target);
      let anchor = clusterAnchors.find((a) => a.compact === targetComp);
      if (!anchor) {
        anchor = { canonical: target, compact: targetComp, variants: new Map() };
        clusterAnchors.push(anchor);
      }
      if (rawVal !== anchor.canonical) {
        anchor.variants.set(rawVal, { count, reason: 'Acronym / Alias Match' });
      }
      continue;
    }

    // 2c. Check exact compact match (case / punctuation difference) or fuzzy spelling similarity >= 0.84
    let matchedAnchor = clusterAnchors.find((a) => a.compact === comp);
    let matchReason: CleaningCorrection['reason'] = 'Case & Whitespace Fix';

    if (!matchedAnchor && comp.length >= 5) {
      for (const a of clusterAnchors) {
        if (a.compact.length < 5) continue;
        const sim = similarity(comp, a.compact);
        if (sim >= 0.84) {
          matchedAnchor = a;
          matchReason = 'Spelling / Typo Fix';
          break;
        }
      }
    }

    if (matchedAnchor) {
      if (rawVal !== matchedAnchor.canonical) {
        matchedAnchor.variants.set(rawVal, { count, reason: matchReason });
      }
    } else {
      const niceCanonical = toTitleCase(rawVal);
      const anchor = {
        canonical: niceCanonical,
        compact: comp,
        variants: new Map<string, { count: number; reason: CleaningCorrection['reason'] }>(),
      };
      if (rawVal !== niceCanonical) {
        anchor.variants.set(rawVal, { count, reason: 'Case & Whitespace Fix' });
      }
      clusterAnchors.push(anchor);
    }
  }

  const map = new Map<string, { canonical: string; reason: CleaningCorrection['reason'] }>();
  const clusters: Array<{ canonical: string; mergedVariants: string[]; occurrencesFixed: number }> = [];

  for (const anchor of clusterAnchors) {
    let totalFixed = 0;
    const mergedVariants: string[] = [];
    for (const [variant, info] of anchor.variants.entries()) {
      map.set(variant, { canonical: anchor.canonical, reason: info.reason });
      mergedVariants.push(variant);
      totalFixed += info.count;
    }
    if (mergedVariants.length > 0) {
      clusters.push({
        canonical: anchor.canonical,
        mergedVariants,
        occurrencesFixed: totalFixed,
      });
    }
  }

  return { map, clusters };
}

export async function parseSpreadsheetInput(input: {
  buffer?: Buffer;
  fileName?: string;
  googleSheetUrl?: string;
}): Promise<{ fileName: string; rawSheets: Array<{ name: string; columns: string[]; rows: Record<string, string>[] }> }> {
  let fileBuffer = input.buffer;
  let fileName = input.fileName || 'uploaded_data.xlsx';

  if (input.googleSheetUrl) {
    const match = input.googleSheetUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!match) {
      throw new Error('Invalid Google Sheets URL. Please share a link like https://docs.google.com/spreadsheets/d/...');
    }
    const sheetId = match[1];
    const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
    const resp = await fetch(exportUrl, { redirect: 'follow' });
    if (!resp.ok) {
      throw new Error('Could not access Google Sheet. Please make sure sharing is set to "Anyone with the link can view".');
    }
    const arrayBuf = await resp.arrayBuffer();
    fileBuffer = Buffer.from(arrayBuf);
    fileName = `google_sheet_${sheetId.slice(0, 8)}.xlsx`;
  }

  if (!fileBuffer || fileBuffer.length === 0) {
    throw new Error('No file or Google Sheet provided.');
  }

  const lowerName = fileName.toLowerCase();
  const rawSheets: Array<{ name: string; columns: string[]; rows: Record<string, string>[] }> = [];

  if (lowerName.endsWith('.csv') || lowerName.endsWith('.txt')) {
    const text = fileBuffer.toString('utf-8');
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
    });
    const columns = (parsed.meta.fields ?? []).map((c) => cleanSpaces(String(c))).filter(Boolean);
    const rows = (parsed.data ?? []).map((r) => {
      const obj: Record<string, string> = {};
      for (const col of columns) {
        const val = r[col];
        obj[col] = val === null || val === undefined ? '' : String(val);
      }
      return obj;
    });
    rawSheets.push({ name: fileName.replace(/\.[^.]+$/, ''), columns, rows });
  } else {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(fileBuffer as any);
    wb.eachSheet((ws) => {
      if (ws.rowCount < 2) return;
      // Find first non-empty header row (within first 5 rows)
      let headerRowIdx = 1;
      let headers: string[] = [];
      for (let r = 1; r <= Math.min(5, ws.rowCount); r++) {
        const rowVals = (ws.getRow(r).values as unknown[]).slice(1).map((v) => {
          if (v && typeof v === 'object' && 'text' in (v as any)) return cleanSpaces(String((v as any).text));
          if (v && typeof v === 'object' && 'result' in (v as any)) return cleanSpaces(String((v as any).result));
          return v === null || v === undefined ? '' : cleanSpaces(String(v));
        });
        const nonEmpty = rowVals.filter(Boolean);
        if (nonEmpty.length >= 2) {
          headerRowIdx = r;
          headers = rowVals.map((h, i) => h || `Column_${i + 1}`);
          break;
        }
      }
      if (headers.length === 0) return;

      const rows: Record<string, string>[] = [];
      for (let r = headerRowIdx + 1; r <= ws.rowCount; r++) {
        const row = ws.getRow(r);
        const obj: Record<string, string> = {};
        let hasAny = false;
        for (let c = 0; c < headers.length; c++) {
          const cellVal = row.getCell(c + 1).value;
          let str = '';
          if (cellVal !== null && cellVal !== undefined) {
            if (typeof cellVal === 'object' && 'text' in (cellVal as any)) str = String((cellVal as any).text);
            else if (typeof cellVal === 'object' && 'result' in (cellVal as any)) str = String((cellVal as any).result ?? '');
            else if (cellVal instanceof Date) str = cellVal.toISOString().slice(0, 10);
            else str = String(cellVal);
          }
          obj[headers[c]] = str;
          if (str.trim()) hasAny = true;
        }
        if (hasAny) rows.push(obj);
      }

      if (rows.length > 0) {
        rawSheets.push({ name: ws.name, columns: headers, rows });
      }
    });
  }

  if (rawSheets.length === 0) {
    throw new Error('No data rows found in the uploaded file.');
  }

  return { fileName, rawSheets };
}

export async function analyzeAndCleanDataset(input: {
  buffer?: Buffer;
  fileName?: string;
  googleSheetUrl?: string;
}): Promise<CleaningJobResult> {
  const { fileName, rawSheets } = await parseSpreadsheetInput(input);

  const allCorrections: CleaningCorrection[] = [];
  const allClusters: CleaningJobResult['entityClusters'] = [];
  const sheetsResult: SegregatedSheetResult[] = [];

  const segregationCounts: Record<SegregatedCategory, number> = {
    student: 0,
    hr_contact: 0,
    company: 0,
    college: 0,
    candidate: 0,
    other: 0,
  };

  let totalRawRows = 0;
  let totalCleanRows = 0;
  let totalDuplicatesRemoved = 0;
  let acronymMerges = 0;
  let spellingFixes = 0;
  let caseFixes = 0;
  let contactFixes = 0;

  for (const sheet of rawSheets) {
    const category = classifySheetCategory(sheet.name, sheet.columns);
    totalRawRows += sheet.rows.length;

    // Identify roles for every column
    const colRoles = new Map<string, ReturnType<typeof detectColumnRole>>();
    for (const col of sheet.columns) {
      colRoles.set(col, detectColumnRole(col));
    }

    // Build fuzzy/acronym cluster maps for college, company, city columns in this sheet
    const clusterMaps = new Map<string, Map<string, { canonical: string; reason: CleaningCorrection['reason'] }>>();
    for (const col of sheet.columns) {
      const role = colRoles.get(col);
      if (role === 'college' || role === 'company' || role === 'city') {
        const colValues = sheet.rows.map((r) => r[col] ?? '');
        const { map, clusters } = buildCanonicalClusterMap(colValues, role);
        clusterMaps.set(col, map);
        for (const cl of clusters) {
          allClusters.push({ field: `${sheet.name} → ${col}`, ...cl });
        }
      }
    }

    // Clean each row
    const cleanedBeforeDedup: Record<string, string>[] = [];

    for (let idx = 0; idx < sheet.rows.length; idx++) {
      const rawRow = sheet.rows[idx];
      const cleanRow: Record<string, string> = {};

      for (const col of sheet.columns) {
        const orig = rawRow[col] ?? '';
        const trimmed = cleanSpaces(orig);
        const role = colRoles.get(col) ?? 'other';
        let finalVal = trimmed;
        let fixReason: CleaningCorrection['reason'] | null = null;

        if (!trimmed) {
          cleanRow[col] = '';
          continue;
        }

        if (role === 'email') {
          const res = cleanEmail(orig);
          finalVal = res.value;
          if (res.fixed) {
            fixReason = res.reason ?? 'Email Typo Fix';
            contactFixes++;
          }
        } else if (role === 'phone') {
          const res = cleanPhone(orig);
          finalVal = res.value;
          if (res.fixed) {
            fixReason = res.reason ?? 'Phone Standardized';
            contactFixes++;
          }
        } else if (role === 'branch') {
          const comp = compactKey(trimmed);
          if (BRANCH_ALIASES[comp]) {
            finalVal = BRANCH_ALIASES[comp];
            if (finalVal !== orig) {
              fixReason = 'Branch / State Standardized';
              acronymMerges++;
            }
          } else {
            finalVal = trimmed.length <= 5 ? trimmed.toUpperCase() : toTitleCase(trimmed);
            if (finalVal !== orig) {
              fixReason = 'Case & Whitespace Fix';
              caseFixes++;
            }
          }
        } else if (role === 'state') {
          const comp = compactKey(trimmed);
          if (STATE_ALIASES[comp]) {
            finalVal = STATE_ALIASES[comp];
            if (finalVal !== orig) {
              fixReason = 'Branch / State Standardized';
              acronymMerges++;
            }
          } else {
            finalVal = toTitleCase(trimmed);
            if (finalVal !== orig) {
              fixReason = 'Case & Whitespace Fix';
              caseFixes++;
            }
          }
        } else if (role === 'college' || role === 'company' || role === 'city') {
          const cmap = clusterMaps.get(col);
          const match = cmap?.get(trimmed);
          if (match) {
            finalVal = match.canonical;
            fixReason = match.reason;
            if (match.reason === 'Acronym / Alias Match') acronymMerges++;
            else if (match.reason === 'Spelling / Typo Fix') spellingFixes++;
            else caseFixes++;
          } else if (trimmed !== orig) {
            fixReason = 'Case & Whitespace Fix';
            caseFixes++;
          }
        } else if (role === 'name') {
          const isAllUpper = trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed);
          const isAllLower = trimmed === trimmed.toLowerCase() && /[a-z]/.test(trimmed);
          if (isAllUpper || isAllLower || trimmed !== orig) {
            finalVal = toTitleCase(trimmed);
            if (finalVal !== orig) {
              fixReason = 'Case & Whitespace Fix';
              caseFixes++;
            }
          }
        } else if (trimmed !== orig) {
          fixReason = 'Case & Whitespace Fix';
          caseFixes++;
        }

        cleanRow[col] = finalVal;
        if (fixReason && orig !== finalVal && allCorrections.length < 300) {
          allCorrections.push({
            sheet: sheet.name,
            row: idx + 2,
            column: col,
            original: orig,
            cleaned: finalVal,
            reason: fixReason,
          });
        }
      }

      cleanedBeforeDedup.push(cleanRow);
    }

    // Deduplicate rows (keep richest row when duplicate email / phone / name+org found)
    const emailCol = sheet.columns.find((c) => colRoles.get(c) === 'email');
    const phoneCol = sheet.columns.find((c) => colRoles.get(c) === 'phone');
    const nameCol = sheet.columns.find((c) => colRoles.get(c) === 'name');
    const orgCol = sheet.columns.find((c) => colRoles.get(c) === 'college' || colRoles.get(c) === 'company');

    const seenKeys = new Map<string, number>();
    const dedupedRows: Record<string, string>[] = [];
    let sheetDups = 0;

    const richness = (r: Record<string, string>) =>
      Object.values(r).filter((v) => v && v.trim().length > 0).length;

    for (const row of cleanedBeforeDedup) {
      const keys: string[] = [];
      if (emailCol && row[emailCol]) keys.push(`e:${row[emailCol].toLowerCase()}`);
      if (phoneCol && row[phoneCol]) keys.push(`p:${row[phoneCol]}`);
      if (keys.length === 0 && nameCol && row[nameCol]) {
        const orgPart = orgCol ? compactKey(row[orgCol] ?? '') : '';
        keys.push(`n:${compactKey(row[nameCol])}|${orgPart}`);
      }
      if (keys.length === 0) {
        keys.push(`row:${compactKey(Object.values(row).join('|'))}`);
      }

      let existingIdx: number | undefined;
      for (const k of keys) {
        if (seenKeys.has(k)) {
          existingIdx = seenKeys.get(k);
          break;
        }
      }

      if (existingIdx !== undefined) {
        sheetDups++;
        if (richness(row) > richness(dedupedRows[existingIdx])) {
          dedupedRows[existingIdx] = row;
        }
      } else {
        const newIdx = dedupedRows.length;
        dedupedRows.push(row);
        for (const k of keys) seenKeys.set(k, newIdx);
      }
    }

    totalCleanRows += dedupedRows.length;
    totalDuplicatesRemoved += sheetDups;
    segregationCounts[category] += dedupedRows.length;

    sheetsResult.push({
      originalSheetName: sheet.name,
      category,
      rawRowCount: sheet.rows.length,
      cleanRowCount: dedupedRows.length,
      duplicatesRemoved: sheetDups,
      columns: sheet.columns,
      cleanedRows: dedupedRows,
      previewRows: dedupedRows.slice(0, 10),
    });
  }

  const jobId = `cln_${crypto.randomBytes(8).toString('hex')}`;
  const result: CleaningJobResult = {
    jobId,
    fileName,
    createdAt: new Date().toISOString(),
    summary: {
      totalSheets: sheetsResult.length,
      totalRawRows,
      totalCleanRows,
      duplicatesRemoved: totalDuplicatesRemoved,
      totalCorrections: acronymMerges + spellingFixes + caseFixes + contactFixes,
      acronymMerges,
      spellingFixes,
      caseFixes,
      contactFixes,
      segregationCounts,
    },
    sheets: sheetsResult,
    corrections: allCorrections,
    entityClusters: allClusters.sort((a, b) => b.occurrencesFixed - a.occurrencesFixed).slice(0, 100),
  };

  // Prune old jobs if cache > 20
  if (jobCache.size >= 20) {
    const oldestKey = jobCache.keys().next().value;
    if (oldestKey) jobCache.delete(oldestKey);
  }
  jobCache.set(jobId, { result, expiresAt: Date.now() + 30 * 60 * 1000 });

  return result;
}

export async function buildCleanedWorkbookBuffer(job: CleaningJobResult): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();

  // Sheet 1: Executive Cleaning Report
  const report = wb.addWorksheet('Cleaning_Report');
  report.addRow(['Metric', 'Value']);
  report.getRow(1).font = { bold: true };
  report.addRow(['Source File', job.fileName]);
  report.addRow(['Processed At (UTC)', job.createdAt]);
  report.addRow(['Total Sheets Segregated', job.summary.totalSheets]);
  report.addRow(['Total Raw Rows', job.summary.totalRawRows]);
  report.addRow(['Total Clean Unique Rows', job.summary.totalCleanRows]);
  report.addRow(['Duplicates Removed', job.summary.duplicatesRemoved]);
  report.addRow(['Acronym / Alias Merges (e.g. GPCET)', job.summary.acronymMerges]);
  report.addRow(['Spelling / Typo Fixes', job.summary.spellingFixes]);
  report.addRow(['Case & Whitespace Fixes', job.summary.caseFixes]);
  report.addRow(['Phone / Email Standardizations', job.summary.contactFixes]);

  if (job.entityClusters.length > 0) {
    report.addRow([]);
    report.addRow(['Field', 'Canonical Name', 'Merged Variants (Acronyms / Typos / Case)', 'Rows Fixed']);
    report.getRow(report.rowCount).font = { bold: true };
    for (const cl of job.entityClusters) {
      report.addRow([cl.field, cl.canonical, cl.mergedVariants.join(' | '), cl.occurrencesFixed]);
    }
  }

  // Segregated Cleaned Sheets
  const usedNames = new Set<string>(['Cleaning_Report']);
  for (const s of job.sheets) {
    const prefix = s.category.toUpperCase();
    let wsName = `${prefix}_${s.originalSheetName}`.replace(/[\\/*?:[\]]/g, '').slice(0, 31);
    let suffix = 2;
    while (usedNames.has(wsName)) {
      wsName = `${wsName.slice(0, 28)}_${suffix++}`;
    }
    usedNames.add(wsName);

    const ws = wb.addWorksheet(wsName);
    ws.addRow(s.columns);
    ws.getRow(1).font = { bold: true };
    for (const row of s.cleanedRows) {
      ws.addRow(s.columns.map((c) => row[c] ?? ''));
    }
  }

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}
