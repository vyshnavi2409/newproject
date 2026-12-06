import { Router, Response } from 'express';
import { prisma } from '../../core/prisma';
import { requireAuth, requirePermission } from '../../core/auth';

export const analyticsRouter = Router();

// PRD Section 10: Central Admin Dashboard Metrics
analyticsRouter.get('/dashboard', requireAuth, requirePermission('master_db:read'), async (_req, res: Response) => {
  const [
    totalStudents,
    totalColleges,
    totalHrContacts,
    totalCompanies,
    totalCandidates,
    verifiedStudents,
    verifiedHr,
    pendingStudents,
    pendingHr,
    totalCustomers,
    totalOrders,
    pendingOrders,
    completedOrders,
  ] = await Promise.all([
    prisma.student.count({ where: { recordStatus: { not: 'merged' } } }),
    prisma.college.count({ where: { recordStatus: { not: 'merged' } } }),
    prisma.hrContact.count({ where: { recordStatus: { not: 'merged' } } }),
    prisma.company.count({ where: { recordStatus: { not: 'merged' } } }),
    prisma.candidate.count({ where: { recordStatus: { not: 'merged' } } }),
    prisma.student.count({
      where: {
        recordStatus: 'active',
        overallVerificationStatus: { in: ['contact_verified', 'source_verified', 'fully_verified'] },
      },
    }),
    prisma.hrContact.count({
      where: {
        recordStatus: 'active',
        overallVerificationStatus: { in: ['contact_verified', 'source_verified', 'fully_verified'] },
      },
    }),
    prisma.student.count({ where: { recordStatus: 'active', overallVerificationStatus: { in: ['unverified', 'format_validated', 'needs_review'] } } }),
    prisma.hrContact.count({ where: { recordStatus: 'active', overallVerificationStatus: { in: ['unverified', 'format_validated', 'needs_review'] } } }),
    prisma.customer.count(),
    prisma.customerOrder.count(),
    prisma.customerOrder.count({ where: { orderStatus: { in: ['submitted', 'scoping', 'quoted', 'approved'] } } }),
    prisma.customerOrder.count({ where: { orderStatus: 'fulfilled' } }),
  ]);

  res.json({
    metrics: {
      totalStudents,
      totalColleges,
      totalHrContacts,
      totalCompanies,
      totalCandidates,
      verifiedRecords: verifiedStudents + verifiedHr,
      pendingVerification: pendingStudents + pendingHr,
      totalCustomers,
      totalOrders,
      pendingOrders,
      completedOrders,
    },
  });
});

// PRD Section 13: Complete Student, HR, Company & Business Analytics
analyticsRouter.get('/reports', requireAuth, requirePermission('master_db:read'), async (_req, res: Response) => {
  const [
    studentsByState,
    studentsByDistrict,
    studentsByCollege,
    studentsByBranch,
    studentsByYear,
    studentsByGradYear,
    studentsBySkill,
    hrByCity,
    hrByCompany,
    hrByIndustry,
    hrByDesignation,
    hrByCompanyCategory,
    companiesByIndustry,
    companiesByState,
    companiesByCity,
    companiesByType,
    companiesWithHrCount,
    ordersByCustomer,
    revenueByEntity,
    fulfilmentStats,
    repeatCustomers,
    mostExportedRecords,
  ] = await Promise.all([
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(l.state, 'Unknown') AS label, COUNT(s.id)::int AS count
      FROM students s
      LEFT JOIN colleges c ON c.id = s.college_id
      LEFT JOIN locations l ON l.id = c.location_id
      WHERE s.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 15
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(l.district, 'Unknown') AS label, COUNT(s.id)::int AS count
      FROM students s
      LEFT JOIN colleges c ON c.id = s.college_id
      LEFT JOIN locations l ON l.id = c.location_id
      WHERE s.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 15
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(c.name, 'Unassigned') AS label, COUNT(s.id)::int AS count
      FROM students s
      LEFT JOIN colleges c ON c.id = s.college_id
      WHERE s.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(t.name, 'Unspecified') AS label, COUNT(s.id)::int AS count
      FROM students s
      LEFT JOIN taxonomy_categories t ON t.id = s.branch_id
      WHERE s.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 15
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE('Year ' || s.current_year_of_study::text, 'Unknown') AS label, COUNT(s.id)::int AS count
      FROM students s
      WHERE s.record_status <> 'merged'
      GROUP BY 1 ORDER BY 1 ASC LIMIT 10
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(s.graduation_year::text, 'Unknown') AS label, COUNT(s.id)::int AS count
      FROM students s
      WHERE s.record_status <> 'merged'
      GROUP BY 1 ORDER BY 1 ASC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT sk.name AS label, COUNT(ss.student_id)::int AS count
      FROM student_skills ss
      JOIN skills sk ON sk.id = ss.skill_id
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(l.city, 'Unknown') AS label, COUNT(h.id)::int AS count
      FROM hr_contacts h
      LEFT JOIN locations l ON l.id = h.office_location_id
      WHERE h.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 15
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT c.name AS label, COUNT(h.id)::int AS count
      FROM hr_contacts h
      JOIN companies c ON c.id = h.company_id
      WHERE h.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(ind.name, 'Unspecified') AS label, COUNT(h.id)::int AS count
      FROM hr_contacts h
      JOIN companies c ON c.id = h.company_id
      LEFT JOIN taxonomy_categories ind ON ind.id = c.industry_id
      WHERE h.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(h.designation, 'Unspecified') AS label, COUNT(h.id)::int AS count
      FROM hr_contacts h
      WHERE h.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(tc.name, c.company_type, 'Uncategorized') AS label, COUNT(DISTINCT h.id)::int AS count
      FROM hr_contacts h
      JOIN companies c ON c.id = h.company_id
      LEFT JOIN company_categories cc ON cc.company_id = c.id
      LEFT JOIN taxonomy_categories tc ON tc.id = cc.category_id
      WHERE h.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(ind.name, 'Unspecified') AS label, COUNT(c.id)::int AS count
      FROM companies c
      LEFT JOIN taxonomy_categories ind ON ind.id = c.industry_id
      WHERE c.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(l.state, 'Unknown') AS label, COUNT(c.id)::int AS count
      FROM companies c
      LEFT JOIN locations l ON l.id = c.hq_location_id
      WHERE c.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(l.city, 'Unknown') AS label, COUNT(DISTINCT cl.company_id)::int AS count
      FROM company_locations cl
      JOIN locations l ON l.id = cl.location_id
      JOIN companies c ON c.id = cl.company_id
      WHERE c.record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12
    `,
    prisma.$queryRaw<Array<{ label: string; count: number }>>`
      SELECT COALESCE(company_type, 'Unspecified') AS label, COUNT(id)::int AS count
      FROM companies
      WHERE record_status <> 'merged'
      GROUP BY 1 ORDER BY 2 DESC
    `,
    prisma.$queryRaw<Array<{ withHr: number; total: number }>>`
      SELECT
        COUNT(DISTINCT CASE WHEN h.id IS NOT NULL THEN c.id END)::int AS "withHr",
        COUNT(DISTINCT c.id)::int AS total
      FROM companies c
      LEFT JOIN hr_contacts h ON h.company_id = c.id AND h.record_status <> 'merged'
      WHERE c.record_status <> 'merged'
    `,
    prisma.$queryRaw<Array<{ customer: string; orders: number; revenue: number }>>`
      SELECT c.organization_name AS customer, COUNT(o.id)::int AS orders, COALESCE(SUM(o.quoted_amount), 0)::float AS revenue
      FROM customer_orders o
      JOIN customers c ON c.id = o.customer_id
      GROUP BY 1 ORDER BY 3 DESC LIMIT 10
    `,
    prisma.$queryRaw<Array<{ category: string; orders: number; revenue: number }>>`
      SELECT target_entity_type::text AS category, COUNT(id)::int AS orders, COALESCE(SUM(quoted_amount), 0)::float AS revenue
      FROM customer_orders
      GROUP BY 1 ORDER BY 3 DESC
    `,
    prisma.$queryRaw<Array<{ avgHours: number }>>`
      SELECT COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (e.created_at - o.created_at)) / 3600.0)::numeric, 2), 0)::float AS "avgHours"
      FROM dataset_exports e
      JOIN customer_orders o ON o.id = e.order_id
    `,
    prisma.$queryRaw<Array<{ customer: string; orders: number }>>`
      SELECT c.organization_name AS customer, COUNT(o.id)::int AS orders
      FROM customer_orders o
      JOIN customers c ON c.id = o.customer_id
      GROUP BY 1 HAVING COUNT(o.id) > 1
      ORDER BY 2 DESC LIMIT 10
    `,
    prisma.$queryRaw<Array<{ entityType: string; entityId: string; exportCount: number }>>`
      SELECT entity_type::text AS "entityType", entity_id::text AS "entityId", COUNT(*)::int AS "exportCount"
      FROM dataset_export_items
      GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 10
    `,
  ]);

  res.json({
    studentAnalytics: {
      byState: studentsByState,
      byDistrict: studentsByDistrict,
      byCollege: studentsByCollege,
      byBranch: studentsByBranch,
      byYear: studentsByYear,
      byGraduationYear: studentsByGradYear,
      bySkill: studentsBySkill,
    },
    hrAnalytics: {
      byCity: hrByCity,
      byCompany: hrByCompany,
      byIndustry: hrByIndustry,
      byDesignation: hrByDesignation,
      byCompanyCategory: hrByCompanyCategory,
    },
    companyAnalytics: {
      byIndustry: companiesByIndustry,
      byState: companiesByState,
      byCity: companiesByCity,
      byType: companiesByType,
      withHrCoverage: companiesWithHrCount[0] ?? { withHr: 0, total: 0 },
    },
    businessAnalytics: {
      ordersByCustomer,
      revenueByCategory: revenueByEntity,
      mostRequestedDatasets: revenueByEntity,
      avgOrderFulfilmentHours: fulfilmentStats[0]?.avgHours ?? 0,
      repeatCustomers,
      mostFrequentlyExportedRecords: mostExportedRecords,
    },
  });
});

// Global Quick Search across Students, HR Contacts, Companies, and Colleges
analyticsRouter.get('/global-search', requireAuth, requirePermission('master_db:read'), async (req, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) {
    res.json({ students: [], hrContacts: [], companies: [], colleges: [] });
    return;
  }

  const [students, hrContacts, companies, colleges] = await Promise.all([
    prisma.student.findMany({
      where: { recordStatus: { not: 'merged' }, OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { studentUid: { contains: q, mode: 'insensitive' } }] },
      select: { id: true, studentUid: true, fullName: true, college: { select: { name: true } } },
      take: 5,
    }),
    prisma.hrContact.findMany({
      where: { recordStatus: { not: 'merged' }, OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { hrUid: { contains: q, mode: 'insensitive' } }] },
      select: { id: true, hrUid: true, fullName: true, company: { select: { name: true } } },
      take: 5,
    }),
    prisma.company.findMany({
      where: { recordStatus: { not: 'merged' }, OR: [{ name: { contains: q, mode: 'insensitive' } }, { domain: { contains: q, mode: 'insensitive' } }] },
      select: { id: true, companyUid: true, name: true, companyType: true },
      take: 5,
    }),
    prisma.college.findMany({
      where: { recordStatus: { not: 'merged' }, name: { contains: q, mode: 'insensitive' } },
      select: { id: true, collegeUid: true, name: true },
      take: 5,
    }),
  ]);

  res.json({ students, hrContacts, companies, colleges });
});

// Audit Logs (Super Admin)
analyticsRouter.get('/audit-logs', requireAuth, requirePermission('audit:read'), async (_req, res: Response) => {
  const logs = await prisma.auditLog.findMany({
    include: { actor: { select: { id: true, fullName: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json({ logs });
});
