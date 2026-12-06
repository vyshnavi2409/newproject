import crypto from 'crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js';

const LEGAL_SUFFIXES = new Set([
  'pvt', 'private', 'ltd', 'limited', 'inc', 'incorporated',
  'llc', 'llp', 'co', 'corp', 'corporation', 'technologies',
  'technology', 'solutions', 'services', 'india', 'systems', 'group',
]);

export const WEBMAIL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'yahoo.co.in', 'outlook.com',
  'hotmail.com', 'icloud.com', 'proton.me', 'protonmail.com', 'rediffmail.com',
]);

const STATE_ALIASES: Record<string, string> = {
  ap: 'Andhra Pradesh',
  andhra: 'Andhra Pradesh',
  'andhra pradesh': 'Andhra Pradesh',
  ts: 'Telangana',
  tg: 'Telangana',
  telangana: 'Telangana',
  ka: 'Karnataka',
  karnataka: 'Karnataka',
  tn: 'Tamil Nadu',
  'tamil nadu': 'Tamil Nadu',
  mh: 'Maharashtra',
  maharashtra: 'Maharashtra',
  dl: 'Delhi',
  up: 'Uttar Pradesh',
};

const CITY_ALIASES: Record<string, string> = {
  hyd: 'Hyderabad',
  hyderabad: 'Hyderabad',
  blr: 'Bengaluru',
  bangalore: 'Bengaluru',
  bengaluru: 'Bengaluru',
  knl: 'Kurnool',
  kurnool: 'Kurnool',
  vja: 'Vijayawada',
  vijayawada: 'Vijayawada',
  vizag: 'Visakhapatnam',
  visakhapatnam: 'Visakhapatnam',
  mum: 'Mumbai',
  mumbai: 'Mumbai',
  maa: 'Chennai',
  chennai: 'Chennai',
};

const BRANCH_ALIASES: Record<string, string> = {
  cs: 'CSE',
  cse: 'CSE',
  'comp sci': 'CSE',
  'computer science': 'CSE',
  'computer science and engineering': 'CSE',
  'ai/ml': 'AI/ML',
  aiml: 'AI/ML',
  'ai & ml': 'AI/ML',
  'artificial intelligence and machine learning': 'AI/ML',
  ece: 'ECE',
  'electronics and communication': 'ECE',
  eee: 'EEE',
  it: 'IT',
  'information technology': 'IT',
  mech: 'Mechanical',
  mechanical: 'Mechanical',
  'mechanical engineering': 'Mechanical',
  civil: 'Civil',
  ds: 'Data Science',
  'data science': 'Data Science',
};

export function normalizeWhitespace(val?: string | null): string {
  if (!val) return '';
  return String(val).replace(/\s+/g, ' ').trim();
}

export function normalizePersonName(name?: string | null): string {
  return normalizeWhitespace(name)
    .toLowerCase()
    .replace(/^(mr\.?|ms\.?|mrs\.?|dr\.?|prof\.?)\s+/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCompanyName(name?: string | null): string {
  const cleaned = normalizeWhitespace(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = cleaned.split(' ').filter((t) => t && !LEGAL_SUFFIXES.has(t));
  return tokens.length > 0 ? tokens.join(' ') : cleaned;
}

export function normalizeCollegeName(name?: string | null): string {
  return normalizeWhitespace(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeEmail(rawEmail?: string | null): { value: string | null; error: string | null } {
  const raw = normalizeWhitespace(rawEmail).toLowerCase();
  if (!raw) return { value: null, error: null };
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(raw)) {
    return { value: null, error: `Invalid email format: ${rawEmail}` };
  }
  return { value: raw, error: null };
}

export function normalizePhone(
  rawPhone?: string | null,
  defaultCountry: 'IN' = 'IN'
): { value: string | null; error: string | null } {
  let raw = normalizeWhitespace(rawPhone);
  if (!raw) return { value: null, error: null };
  if (raw.endsWith('.0')) raw = raw.slice(0, -2);
  // Fast-path common valid Indian 10-digit / +91 mobile numbers (essential for 50k+ bulk imports)
  const compact = raw.replace(/[\s()-]/g, '');
  if (/^[6-9]\d{9}$/.test(compact)) {
    return { value: `+91${compact}`, error: null };
  }
  if (/^\+?91[6-9]\d{9}$/.test(compact)) {
    return { value: compact.startsWith('+') ? compact : `+${compact}`, error: null };
  }
  const parsed = parsePhoneNumberFromString(raw, defaultCountry);
  if (!parsed || !parsed.isValid()) {
    return { value: null, error: `Invalid phone number: ${rawPhone}` };
  }
  return { value: parsed.number, error: null };
}

export function extractDomain(urlOrEmail?: string | null): string | null {
  let raw = normalizeWhitespace(urlOrEmail).toLowerCase();
  if (!raw) return null;
  let domain = '';
  if (raw.includes('@') && !raw.includes('://')) {
    domain = raw.split('@')[1] ?? '';
  } else {
    if (!raw.includes('://')) raw = `https://${raw}`;
    try {
      domain = new URL(raw).hostname;
    } catch {
      return null;
    }
  }
  domain = domain.replace(/^www\./, '').split(':')[0].trim();
  if (!domain || !domain.includes('.') || WEBMAIL_DOMAINS.has(domain)) return null;
  return domain;
}

export function canonicalizeLocation(input: {
  city?: string | null;
  district?: string | null;
  state?: string | null;
  country?: string | null;
  pincode?: string | null;
}) {
  const cRaw = normalizeWhitespace(input.city);
  const dRaw = normalizeWhitespace(input.district);
  const sRaw = normalizeWhitespace(input.state);
  const country = normalizeWhitespace(input.country) || 'India';
  const pincode = normalizeWhitespace(input.pincode) || null;

  const city = cRaw ? CITY_ALIASES[cRaw.toLowerCase()] ?? cRaw : null;
  const district = dRaw ? CITY_ALIASES[dRaw.toLowerCase()] ?? dRaw : city;
  const state = sRaw ? STATE_ALIASES[sRaw.toLowerCase()] ?? sRaw : null;

  const normalizedKey = [
    country.toLowerCase(),
    (state ?? '').toLowerCase(),
    (district ?? '').toLowerCase(),
    (city ?? '').toLowerCase(),
  ].join('|');

  return { country, state, district, city, pincode, normalizedKey };
}

export function canonicalizeBranch(branch?: string | null): string | null {
  const raw = normalizeWhitespace(branch);
  if (!raw) return null;
  return BRANCH_ALIASES[raw.toLowerCase()] ?? raw;
}

export function hashIdentifier(value: string): string {
  return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

export function maskEmail(email?: string | null): string | null {
  if (!email || !email.includes('@')) return email ?? null;
  const [local, domain] = email.split('@');
  return `${local[0] ?? '*'}***@${domain}`;
}

export function maskPhone(phone?: string | null): string | null {
  if (!phone || phone.length < 6) return phone ?? null;
  return `${phone.slice(0, 4)}****${phone.slice(-3)}`;
}

/**
 * Bigram / Trigram Dice similarity (0..1) for fast in-memory fuzzy duplicate scoring.
 */
export function trigramSimilarity(a: string, b: string): number {
  const s1 = `  ${a.toLowerCase().trim()} `;
  const s2 = `  ${b.toLowerCase().trim()} `;
  if (s1 === s2) return 1;
  if (s1.length < 3 || s2.length < 3) return 0;

  const trigrams = (str: string): Map<string, number> => {
    const map = new Map<string, number>();
    for (let i = 0; i <= str.length - 3; i++) {
      const tri = str.slice(i, i + 3);
      map.set(tri, (map.get(tri) ?? 0) + 1);
    }
    return map;
  };

  const m1 = trigrams(s1);
  const m2 = trigrams(s2);
  let intersection = 0;
  let total = 0;
  for (const count of m1.values()) total += count;
  for (const count of m2.values()) total += count;
  for (const [tri, count] of m1.entries()) {
    const other = m2.get(tri);
    if (other) intersection += Math.min(count, other);
  }
  return total === 0 ? 0 : Number(((2 * intersection) / total).toFixed(4));
}
