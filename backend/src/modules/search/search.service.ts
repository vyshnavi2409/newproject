import { Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { canViewUnmaskedPii, AuthUser } from '../../core/auth';
import { maskEmail, maskPhone } from '../../core/normalization';

export interface FilterLeaf {
  field: string;
  op: 'eq' | 'neq' | 'in' | 'contains' | 'gte' | 'lte' | 'is_null' | 'is_not_null';
  value?: string | number | boolean | Array<string | number>;
}

export interface FilterGroup {
  logic: 'AND' | 'OR';
  conditions: Array<FilterLeaf | FilterGroup>;
}

export interface SearchQueryInput {
  entity: 'student' | 'hr_contact' | 'company' | 'college' | 'candidate';
  filterAst: FilterGroup;
  excludeDuplicates?: boolean;
  page?: number;
  limit?: number;
  onlyApprovedForSharing?: boolean;
}

function isGroup(node: FilterLeaf | FilterGroup): node is FilterGroup {
  return 'logic' in node && Array.isArray(node.conditions);
}

function compileStudentLeaf(leaf: FilterLeaf): Prisma.StudentWhereInput {
  const v = leaf.value;
  switch (leaf.field) {
    case 'state':
      return { college: { location: { state: { equals: String(v), mode: 'insensitive' } } } };
    case 'district':
      return { college: { location: { district: { equals: String(v), mode: 'insensitive' } } } };
    case 'city':
      return { college: { location: { city: { equals: String(v), mode: 'insensitive' } } } };
    case 'collegeName':
      return { college: { name: { contains: String(v), mode: 'insensitive' } } };
    case 'collegeId':
      return { collegeId: String(v) };
    case 'branch':
      if (leaf.op === 'in' && Array.isArray(v)) {
        return {
          branch: {
            OR: v.map((item) => ({
              OR: [
                { code: { equals: String(item), mode: 'insensitive' } },
                { name: { equals: String(item), mode: 'insensitive' } },
              ],
            })),
          },
        };
      }
      return {
        branch: {
          OR: [
            { code: { equals: String(v), mode: 'insensitive' } },
            { name: { equals: String(v), mode: 'insensitive' } },
          ],
        },
      };
    case 'specialization':
      return {
        specialization: {
          OR: [
            { code: { equals: String(v), mode: 'insensitive' } },
            { name: { contains: String(v), mode: 'insensitive' } },
          ],
        },
      };
    case 'degree':
      return { degree: { name: { contains: String(v), mode: 'insensitive' } } };
    case 'currentYearOfStudy':
      return { currentYearOfStudy: Number(v) };
    case 'graduationYear':
      return leaf.op === 'in' && Array.isArray(v)
        ? { graduationYear: { in: v.map(Number) } }
        : { graduationYear: Number(v) };
    case 'admissionYear':
      return { admissionYear: Number(v) };
    case 'cgpa':
      return leaf.op === 'gte' ? { cgpa: { gte: Number(v) } } : leaf.op === 'lte' ? { cgpa: { lte: Number(v) } } : { cgpa: Number(v) };
    case 'skill':
      return {
        skills: {
          some: {
            skill: {
              OR: [
                { normalizedName: String(v).toLowerCase() },
                { name: { contains: String(v), mode: 'insensitive' } },
              ],
            },
          },
        },
      };
    case 'placementStatus':
      return { placementStatus: { equals: String(v), mode: 'insensitive' } };
    case 'overallVerificationStatus':
      return leaf.op === 'in' && Array.isArray(v)
        ? { overallVerificationStatus: { in: v as any } }
        : { overallVerificationStatus: String(v) as any };
    case 'sharingEligibility':
      return leaf.op === 'in' && Array.isArray(v)
        ? { sharingEligibility: { in: v as any } }
        : { sharingEligibility: String(v) as any };
    case 'email':
      if (leaf.op === 'is_null') return { email: null };
      if (leaf.op === 'is_not_null') return { email: { not: null } };
      return { email: { contains: String(v), mode: 'insensitive' } };
    case 'mobile':
      if (leaf.op === 'is_null') return { mobileE164: null };
      if (leaf.op === 'is_not_null') return { mobileE164: { not: null } };
      return { mobileE164: { contains: String(v) } };
    case 'fullName':
      return { fullName: { contains: String(v), mode: 'insensitive' } };
    case 'source':
      return { primarySource: { name: { contains: String(v), mode: 'insensitive' } } };
    default:
      return {};
  }
}

function compileHrLeaf(leaf: FilterLeaf): Prisma.HrContactWhereInput {
  const v = leaf.value;
  switch (leaf.field) {
    case 'city':
      return {
        OR: [
          { officeLocation: { city: { equals: String(v), mode: 'insensitive' } } },
          { company: { locations: { some: { location: { city: { equals: String(v), mode: 'insensitive' } } } } } },
        ],
      };
    case 'state':
      return { officeLocation: { state: { equals: String(v), mode: 'insensitive' } } };
    case 'country':
      return {
        OR: [
          { officeLocation: { country: { equals: String(v), mode: 'insensitive' } } },
          { company: { hqLocation: { country: { equals: String(v), mode: 'insensitive' } } } },
        ],
      };
    case 'companyCategory':
      return {
        company: {
          OR: [
            { companyType: { contains: String(v), mode: 'insensitive' } },
            {
              categories: {
                some: {
                  category: {
                    OR: [
                      { code: { equals: String(v), mode: 'insensitive' } },
                      { name: { contains: String(v), mode: 'insensitive' } },
                    ],
                  },
                },
              },
            },
          ],
        },
      };
    case 'industry':
      return { company: { industry: { name: { contains: String(v), mode: 'insensitive' } } } };
    case 'companyName':
      return { company: { name: { contains: String(v), mode: 'insensitive' } } };
    case 'hiringRole':
      return {
        OR: [
          { hiringRoles: { some: { roleCategory: { name: { contains: String(v), mode: 'insensitive' } } } } },
          { hiringSpecialization: { contains: String(v), mode: 'insensitive' } },
        ],
      };
    case 'designation':
      return { designation: { contains: String(v), mode: 'insensitive' } };
    case 'overallVerificationStatus':
      return leaf.op === 'in' && Array.isArray(v)
        ? { overallVerificationStatus: { in: v as any } }
        : { overallVerificationStatus: String(v) as any };
    case 'sharingEligibility':
      return leaf.op === 'in' && Array.isArray(v)
        ? { sharingEligibility: { in: v as any } }
        : { sharingEligibility: String(v) as any };
    case 'officialEmail':
      if (leaf.op === 'is_null') return { officialEmail: null };
      if (leaf.op === 'is_not_null') return { officialEmail: { not: null } };
      return { officialEmail: { contains: String(v), mode: 'insensitive' } };
    case 'professionalPhone':
      if (leaf.op === 'is_null') return { professionalPhoneE164: null };
      if (leaf.op === 'is_not_null') return { professionalPhoneE164: { not: null } };
      return { professionalPhoneE164: { contains: String(v) } };
    case 'fullName':
      return { fullName: { contains: String(v), mode: 'insensitive' } };
    default:
      return {};
  }
}

function compileGroup<T>(
  group: FilterGroup | undefined | null,
  leafCompiler: (leaf: FilterLeaf) => T
): T {
  const conditions = Array.isArray(group?.conditions) ? group.conditions : [];
  const compiledChildren = conditions.map((c) =>
    isGroup(c) ? compileGroup(c, leafCompiler) : leafCompiler(c)
  );
  if (compiledChildren.length === 0) return {} as T;
  return (group?.logic === 'OR' ? { OR: compiledChildren } : { AND: compiledChildren }) as T;
}

export async function executeStructuredSearch(input: SearchQueryInput, user?: AuthUser) {
  const page = Math.max(1, input.page ?? 1);
  const limit = Math.min(200, Math.max(1, input.limit ?? 25));
  const unmasked = user ? canViewUnmaskedPii(user) : true;
  const restrictSharing = Boolean(input.onlyApprovedForSharing);

  if (input.entity === 'student') {
    const astWhere = compileGroup<Prisma.StudentWhereInput>(input.filterAst, compileStudentLeaf);
    const where: Prisma.StudentWhereInput = {
      AND: [
        input.excludeDuplicates !== false ? { recordStatus: 'active' } : {},
        restrictSharing ? { sharingEligibility: { in: ['approved_all', 'approved_restricted'] } } : {},
        astWhere,
      ],
    };

    const [totalCount, rows] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where,
        include: {
          college: { include: { location: true } },
          degree: true,
          branch: true,
          specialization: true,
          skills: { include: { skill: true } },
          primarySource: true,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      entity: 'student',
      totalCount,
      page,
      limit,
      items: rows.map((s) => ({
        ...s,
        email: unmasked ? s.email : maskEmail(s.email),
        mobileE164: unmasked ? s.mobileE164 : maskPhone(s.mobileE164),
      })),
    };
  }

  if (input.entity === 'hr_contact') {
    const astWhere = compileGroup<Prisma.HrContactWhereInput>(input.filterAst, compileHrLeaf);
    const where: Prisma.HrContactWhereInput = {
      AND: [
        input.excludeDuplicates !== false ? { recordStatus: 'active' } : {},
        restrictSharing ? { sharingEligibility: { in: ['approved_all', 'approved_restricted'] } } : {},
        astWhere,
      ],
    };

    const [totalCount, rows] = await Promise.all([
      prisma.hrContact.count({ where }),
      prisma.hrContact.findMany({
        where,
        include: {
          company: { include: { industry: true, categories: { include: { category: true } } } },
          officeLocation: true,
          hiringRoles: { include: { roleCategory: true } },
          primarySource: true,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      entity: 'hr_contact',
      totalCount,
      page,
      limit,
      items: rows.map((h) => ({
        ...h,
        officialEmail: unmasked ? h.officialEmail : maskEmail(h.officialEmail),
        professionalPhoneE164: unmasked ? h.professionalPhoneE164 : maskPhone(h.professionalPhoneE164),
      })),
    };
  }

  if (input.entity === 'candidate') {
    const conds = Array.isArray(input.filterAst?.conditions) ? input.filterAst.conditions : [];
    const skillConds = conds.filter((c): c is FilterLeaf => !isGroup(c) && c.field === 'skill');
    const where: Prisma.CandidateWhereInput = {
      recordStatus: 'active',
      ...(restrictSharing ? { sharingEligibility: { in: ['approved_all', 'approved_restricted'] }, approvalStatus: 'approved' } : {}),
      ...(skillConds.length > 0
        ? {
            AND: skillConds.map((sc) => ({
              skills: { some: { skill: { normalizedName: String(sc.value).toLowerCase() } } },
            })),
          }
        : {}),
    };
    const [totalCount, rows] = await Promise.all([
      prisma.candidate.count({ where }),
      prisma.candidate.findMany({
        where,
        include: { currentLocation: true, skills: { include: { skill: true } } },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      entity: 'candidate',
      totalCount,
      page,
      limit,
      items: rows.map((c) => ({
        ...c,
        email: unmasked ? c.email : maskEmail(c.email),
        mobileE164: unmasked ? c.mobileE164 : maskPhone(c.mobileE164),
      })),
    };
  }

  return { entity: input.entity, totalCount: 0, page, limit, items: [] };
}

/**
 * Deterministic Natural-Language-to-Filter-AST translator (zero data hallucination).
 * Returns editable filter AST + human-readable chips for user review prior to execution.
 */
export function translateNaturalLanguageToAst(queryText: string): {
  entity: 'student' | 'hr_contact' | 'candidate';
  filterAst: FilterGroup;
  chips: Array<{ label: string; field: string; value: string | number }>;
} {
  const q = queryText.toLowerCase();
  const conditions: Array<FilterLeaf | FilterGroup> = [];
  const chips: Array<{ label: string; field: string; value: string | number }> = [];

  let entity: 'student' | 'hr_contact' | 'candidate' = 'student';
  if (/\b(hr|recruiter|talent acquisition|hiring manager)\b/.test(q)) {
    entity = 'hr_contact';
  } else if (/\bcandidate(s)?\b/.test(q)) {
    entity = 'candidate';
  }

  const knownStates = ['andhra pradesh', 'telangana', 'karnataka', 'tamil nadu', 'maharashtra'];
  for (const st of knownStates) {
    if (q.includes(st)) {
      const val = st.replace(/\b\w/g, (c) => c.toUpperCase());
      conditions.push({ field: 'state', op: 'eq', value: val });
      chips.push({ label: `State = ${val}`, field: 'state', value: val });
    }
  }

  const knownCities = ['kurnool', 'hyderabad', 'bengaluru', 'bangalore', 'vijayawada', 'visakhapatnam', 'chennai', 'mumbai', 'pune'];
  for (const ct of knownCities) {
    if (q.includes(ct)) {
      const val = ct === 'bangalore' ? 'Bengaluru' : ct.charAt(0).toUpperCase() + ct.slice(1);
      if (entity === 'student' && ct === 'kurnool') {
        conditions.push({ field: 'district', op: 'eq', value: val });
        chips.push({ label: `District = ${val}`, field: 'district', value: val });
      } else {
        conditions.push({ field: 'city', op: 'eq', value: val });
        chips.push({ label: `City = ${val}`, field: 'city', value: val });
      }
    }
  }

  if (entity === 'student') {
    if (/\b(first[- ]year|1st year|year 1)\b/.test(q)) {
      conditions.push({ field: 'currentYearOfStudy', op: 'eq', value: 1 });
      chips.push({ label: 'Year = 1st Year', field: 'currentYearOfStudy', value: 1 });
    } else if (/\b(second[- ]year|2nd year|year 2)\b/.test(q)) {
      conditions.push({ field: 'currentYearOfStudy', op: 'eq', value: 2 });
      chips.push({ label: 'Year = 2nd Year', field: 'currentYearOfStudy', value: 2 });
    } else if (/\b(third[- ]year|3rd year|year 3)\b/.test(q)) {
      conditions.push({ field: 'currentYearOfStudy', op: 'eq', value: 3 });
      chips.push({ label: 'Year = 3rd Year', field: 'currentYearOfStudy', value: 3 });
    } else if (/\b(final[- ]year|4th year|fourth[- ]year|year 4)\b/.test(q)) {
      conditions.push({ field: 'currentYearOfStudy', op: 'eq', value: 4 });
      chips.push({ label: 'Year = 4th Year', field: 'currentYearOfStudy', value: 4 });
    }

    const gradMatch = q.match(/\b(202[4-9]|203[0-5])\b/);
    if (gradMatch) {
      const yr = Number(gradMatch[1]);
      conditions.push({ field: 'graduationYear', op: 'eq', value: yr });
      chips.push({ label: `Graduation Year = ${yr}`, field: 'graduationYear', value: yr });
    }

    const branches: string[] = [];
    if (/\bcse\b/.test(q)) branches.push('CSE');
    if (/\bece\b/.test(q)) branches.push('ECE');
    if (/\b(ai\/ml|aiml|ai and ml)\b/.test(q)) branches.push('AI/ML');
    if (/\beee\b/.test(q)) branches.push('EEE');
    if (branches.length === 1) {
      conditions.push({ field: 'branch', op: 'eq', value: branches[0] });
      chips.push({ label: `Branch = ${branches[0]}`, field: 'branch', value: branches[0] });
    } else if (branches.length > 1) {
      conditions.push({
        logic: 'OR',
        conditions: branches.map((b) => ({ field: 'branch', op: 'eq', value: b })),
      });
      chips.push({ label: `Branch IN (${branches.join(', ')})`, field: 'branch', value: branches.join(',') });
    }

    if (/\binternship(s)?\b/.test(q)) {
      conditions.push({ field: 'placementStatus', op: 'eq', value: 'internship_seeking' });
      chips.push({ label: 'Placement Status = Seeking Internship', field: 'placementStatus', value: 'internship_seeking' });
    }
  }

  if (entity === 'hr_contact') {
    const categories: Array<[RegExp, string]> = [
      [/\bmnc\b/, 'MNC'],
      [/\bstartup(s)?\b/, 'Startup'],
      [/\bproduct[- ]based\b/, 'Product-Based'],
      [/\bsaas\b/, 'SaaS'],
      [/\bfintech\b/, 'FinTech'],
    ];
    for (const [re, label] of categories) {
      if (re.test(q)) {
        conditions.push({ field: 'companyCategory', op: 'contains', value: label });
        chips.push({ label: `Company Category = ${label}`, field: 'companyCategory', value: label });
      }
    }
    if (/software developer(s)?|software engineer(s)?/.test(q)) {
      conditions.push({ field: 'hiringRole', op: 'contains', value: 'Software Developer' });
      chips.push({ label: 'Hiring Role = Software Developer', field: 'hiringRole', value: 'Software Developer' });
    }
  }

  const skillKeywords = ['python', 'java', 'javascript', 'typescript', 'sql', 'react', 'aws'];
  for (const sk of skillKeywords) {
    if (new RegExp(`\\b${sk}\\b`).test(q)) {
      const label = sk === 'sql' || sk === 'aws' ? sk.toUpperCase() : sk.charAt(0).toUpperCase() + sk.slice(1);
      conditions.push({ field: 'skill', op: 'eq', value: label });
      chips.push({ label: `Skill = ${label}`, field: 'skill', value: label });
    }
  }

  return {
    entity,
    filterAst: { logic: 'AND', conditions },
    chips,
  };
}
