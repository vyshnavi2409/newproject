import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { createApp } from '../src/app';
import { prisma } from '../src/core/prisma';
import { hashPassword } from '../src/core/auth';

const app = createApp();

let adminToken = '';
let salesToken = '';
let dmToken = '';
let customerToken = '';
let otherCustomerToken = '';
let csvSourceId = '';
let whatsappSourceId = '';
let demoCustomerId = '';
let otherCustomerId = '';
let apOrderExportId = '';
let tracedStudentId = '';

describe('PRD Acceptance Scenarios & RBAC Security', () => {
  beforeAll(async () => {
    // Ensure seed roles/users exist
    const [adminRole, dmRole, salesRole, custRole] = await Promise.all([
      prisma.role.findUnique({ where: { code: 'super_admin' } }),
      prisma.role.findUnique({ where: { code: 'data_manager' } }),
      prisma.role.findUnique({ where: { code: 'sales_crm' } }),
      prisma.role.findUnique({ where: { code: 'customer' } }),
    ]);
    expect(adminRole).toBeTruthy();

    await prisma.user.upsert({
      where: { email: 'admin@dataintel.local' },
      update: {},
      create: {
        email: 'admin@dataintel.local',
        fullName: 'Platform Super Admin',
        passwordHash: hashPassword('Admin@12345'),
        roleId: adminRole!.id,
      },
    });
    await prisma.user.upsert({
      where: { email: 'datamanager@dataintel.local' },
      update: {},
      create: {
        email: 'datamanager@dataintel.local',
        fullName: 'Lead Data Manager',
        passwordHash: hashPassword('Manager@12345'),
        roleId: dmRole!.id,
      },
    });
    await prisma.user.upsert({
      where: { email: 'sales@dataintel.local' },
      update: {},
      create: {
        email: 'sales@dataintel.local',
        fullName: 'Enterprise Sales Lead',
        passwordHash: hashPassword('Sales@12345'),
        roleId: salesRole!.id,
      },
    });

    let c1 = await prisma.customer.findFirst({ where: { email: 'talent@acmehire.com' } });
    if (!c1) {
      c1 = await prisma.customer.create({
        data: {
          organizationName: 'Acme Talent Solutions',
          contactPerson: 'Priya Sharma',
          email: 'talent@acmehire.com',
          customerType: 'recruiter',
        },
      });
    }
    demoCustomerId = c1.id;

    let c2 = await prisma.customer.findFirst({ where: { email: 'ops@rivalcorp.com' } });
    if (!c2) {
      c2 = await prisma.customer.create({
        data: {
          organizationName: 'Rival Corp Recruiting',
          contactPerson: 'Vikram Rao',
          email: 'ops@rivalcorp.com',
          customerType: 'enterprise',
        },
      });
    }
    otherCustomerId = c2.id;

    await prisma.user.upsert({
      where: { email: 'customer@acmehire.com' },
      update: { customerId: c1.id },
      create: {
        email: 'customer@acmehire.com',
        fullName: 'Priya Sharma',
        passwordHash: hashPassword('Customer@12345'),
        roleId: custRole!.id,
        customerId: c1.id,
      },
    });

    await prisma.user.upsert({
      where: { email: 'other@rivalcorp.com' },
      update: { customerId: c2.id },
      create: {
        email: 'other@rivalcorp.com',
        fullName: 'Vikram Rao',
        passwordHash: hashPassword('Other@12345'),
        roleId: custRole!.id,
        customerId: c2.id,
      },
    });

    const [csvSrc, waSrc] = await Promise.all([
      prisma.dataSource.findFirst({ where: { sourceType: 'csv_import' } }),
      prisma.dataSource.findFirst({ where: { sourceType: 'whatsapp' } }),
    ]);
    csvSourceId = csvSrc!.id;
    whatsappSourceId = waSrc!.id;

    // Login all 4 personas
    const login = async (email: string, password: string) => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password });
      expect(res.status).toBe(200);
      return res.body.token as string;
    };

    adminToken = await login('admin@dataintel.local', 'Admin@12345');
    dmToken = await login('datamanager@dataintel.local', 'Manager@12345');
    salesToken = await login('sales@dataintel.local', 'Sales@12345');
    customerToken = await login('customer@acmehire.com', 'Customer@12345');
    otherCustomerToken = await login('other@rivalcorp.com', 'Other@12345');
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('Scenario 1: Upload 50,000 student records with duplicate detection, college/location/branch mapping', async () => {
    const lines = [
      'full_name,email,mobile,college_name,city,district,state,degree,branch,current_year_of_study,admission_year,graduation_year,cgpa,skills',
    ];
    const runTag = Date.now();
    const phoneLead = `${6 + (runTag % 4)}${String(runTag).slice(-4)}`;
    for (let i = 1; i <= 50000; i++) {
      // Inject 100 intra-batch duplicates at rows 49901..50000
      const idx = i > 49900 ? i - 49900 : i;
      const inKurnool = idx % 10 === 0;
      const state = idx % 3 === 0 ? 'Telangana' : 'Andhra Pradesh';
      const district = inKurnool ? 'Kurnool' : state === 'Telangana' ? 'Hyderabad' : 'Krishna';
      const city = inKurnool ? 'Kurnool' : state === 'Telangana' ? 'Hyderabad' : 'Vijayawada';
      const college = inKurnool
        ? 'G. Pulla Reddy Engineering College'
        : state === 'Telangana'
        ? 'CBIT Hyderabad'
        : 'VR Siddhartha Engineering College';
      const branch = idx % 2 === 0 ? 'CSE' : 'ECE';
      const year = inKurnool ? 1 : (idx % 4) + 1;
      const gradYear = year === 1 ? 2030 : 2027;
      const phone = `${phoneLead}${String(idx).padStart(5, '0')}`;
      lines.push(
        `Student ${idx} ${runTag},stu${idx}.${runTag}@college.edu,${phone},${college},${city},${district},${state},B.Tech,${branch},${year},2023,${gradYear},8.5,"Python, SQL"`
      );
    }

    const csvBuffer = Buffer.from(lines.join('\n'), 'utf-8');

    const t0 = Date.now();
    const uploadRes = await request(app)
      .post('/api/v1/imports/upload')
      .set('Authorization', `Bearer ${dmToken}`)
      .field('sourceId', csvSourceId)
      .field('entityType', 'student')
      .field('fileFormat', 'csv')
      .attach('file', csvBuffer, 'students_50k.csv');
    console.log(`[S1] upload: ${Date.now() - t0}ms status=${uploadRes.status}`);

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.batch.totalRows).toBe(50000);

    const batchId = uploadRes.body.batch.id;

    const t1 = Date.now();
    const validateRes = await request(app)
      .post(`/api/v1/imports/batches/${batchId}/validate`)
      .set('Authorization', `Bearer ${dmToken}`)
      .send({});
    console.log(`[S1] validate: ${Date.now() - t1}ms status=${validateRes.status}`);

    expect(validateRes.status).toBe(200);
    expect(validateRes.body.batch.duplicateRows).toBeGreaterThanOrEqual(100);
    expect(validateRes.body.batch.validRows).toBeGreaterThanOrEqual(49900);

    const t2 = Date.now();
    const commitRes = await request(app)
      .post(`/api/v1/imports/batches/${batchId}/commit`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ defaultSharingEligibility: 'approved_all' });
    console.log(`[S1] commit: ${Date.now() - t2}ms status=${commitRes.status}`);

    expect(commitRes.status).toBe(200);
    expect(commitRes.body.batch.status).toBe('completed');
    expect(commitRes.body.batch.importedRows).toBeGreaterThanOrEqual(49900);
  });

  it('Scenario 2: Search first-year engineering students from Kurnool (Structured AST & NL Search)', async () => {
    const nlRes = await request(app)
      .post('/api/v1/search/nl-translate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ query: 'Give me all first-year engineering students from Kurnool.' });

    expect(nlRes.status).toBe(200);
    expect(nlRes.body.entity).toBe('student');
    expect(nlRes.body.chips.some((c: any) => c.field === 'district' && c.value === 'Kurnool')).toBe(true);
    expect(nlRes.body.chips.some((c: any) => c.field === 'currentYearOfStudy' && c.value === 1)).toBe(true);

    const searchRes = await request(app)
      .post('/api/v1/search/query')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        entity: 'student',
        filterAst: nlRes.body.filterAst,
        page: 1,
        limit: 10,
      });

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.totalCount).toBeGreaterThanOrEqual(4000);
    expect(searchRes.body.items[0].college.location.district).toBe('Kurnool');
    expect(searchRes.body.items[0].currentYearOfStudy).toBe(1);
    tracedStudentId = searchRes.body.items[0].id;
  });

  it('Scenario 3, 4 & 5: Import HR contacts from CSV + WhatsApp, deduplicate, fuzzy company scan, MNC & Hyderabad searches', async () => {
    const runTag = Date.now();
    const pSuffix = String(runTag).slice(-6);
    const hrCsv = [
      'full_name,designation,company_name,company_website,industry,company_category,official_email,professional_phone,city,state,country,hiring_roles',
      `Rohan Mehta,Senior HRBP,ABC Technologies,https://abctech.io,IT / Software Development,MNC Companies,rohan.${runTag}@abctech.io,984${pSuffix}1,Hyderabad,Telangana,India,"Software Developer, DevOps"`,
      `Rohan Mehta Duplicate,Senior HRBP,ABC Technology Pvt Ltd,https://abctech.io,IT / Software Development,MNC Companies,rohan.${runTag}@abctech.io,984${pSuffix}1,Hyderabad,Telangana,India,Software Developer`,
      `Sneha Iyer,TA Lead,Nimbus Product Labs,https://nimbuslabs.io,IT / Software Development,Product-Based Companies,sneha.${runTag}@nimbuslabs.io,984${pSuffix}2,Bengaluru,Karnataka,India,Software Developer`,
      `Arjun Nair,Campus Recruiter,Global FinTech Solutions,https://globalfintech.com,Financial Technology,MNC Companies,arjun.${runTag}@globalfintech.com,984${pSuffix}3,Hyderabad,Telangana,India,Data Analyst`,
    ].join('\n');

    const upHr = await request(app)
      .post('/api/v1/imports/upload')
      .set('Authorization', `Bearer ${dmToken}`)
      .field('sourceId', csvSourceId)
      .field('entityType', 'hr_contact')
      .field('fileFormat', 'csv')
      .attach('file', Buffer.from(hrCsv, 'utf-8'), 'hr_contacts.csv');

    expect(upHr.status).toBe(201);
    const valHr = await request(app)
      .post(`/api/v1/imports/batches/${upHr.body.batch.id}/validate`)
      .set('Authorization', `Bearer ${dmToken}`)
      .send({});
    console.log('[S3] valHr:', valHr.body.batch);
    expect(valHr.status).toBe(200);
    expect(valHr.body.batch.duplicateRows).toBeGreaterThanOrEqual(1);

    const comHr = await request(app)
      .post(`/api/v1/imports/batches/${upHr.body.batch.id}/commit`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ defaultSharingEligibility: 'approved_all' });
    console.log('[S3] comHr:', comHr.body.batch);
    expect(comHr.status).toBe(200);
    expect(comHr.body.batch.importedRows).toBe(3);

    // Also test WhatsApp text import source
    const waText = [
      `full_name: Kiran Kumar WA\ndesignation: Tech Recruiter\ncompany_name: ABC Technologies Private Limited\nofficial_email: kiran.${runTag}@abctech.io\nprofessional_phone: 984${pSuffix}9\ncity: Hyderabad\nstate: Telangana\ncompany_category: MNC Companies`,
    ].join('\n\n');

    const upWa = await request(app)
      .post('/api/v1/imports/upload')
      .set('Authorization', `Bearer ${dmToken}`)
      .field('sourceId', whatsappSourceId)
      .field('entityType', 'hr_contact')
      .field('fileFormat', 'whatsapp')
      .attach('file', Buffer.from(waText, 'utf-8'), 'whatsapp_hr.txt');
    expect(upWa.status).toBe(201);
    await request(app).post(`/api/v1/imports/batches/${upWa.body.batch.id}/validate`).set('Authorization', `Bearer ${dmToken}`).send({});
    const comWa = await request(app).post(`/api/v1/imports/batches/${upWa.body.batch.id}/commit`).set('Authorization', `Bearer ${adminToken}`).send({ defaultSharingEligibility: 'approved_all' });
    expect(comWa.status).toBe(200);

    // Scenario 4: Search HR contacts belonging to MNC companies
    const mncSearch = await request(app)
      .post('/api/v1/search/query')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        entity: 'hr_contact',
        filterAst: {
          logic: 'AND',
          conditions: [
            { field: 'companyCategory', op: 'contains', value: 'MNC' },
            { field: 'country', op: 'eq', value: 'India' },
          ],
        },
      });
    expect(mncSearch.status).toBe(200);
    expect(mncSearch.body.totalCount).toBeGreaterThanOrEqual(2);

    // Scenario 5: Search HR contacts in Hyderabad + field-level verification (email verified, phone unverified)
    const hydSearch = await request(app)
      .post('/api/v1/search/query')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        entity: 'hr_contact',
        filterAst: {
          logic: 'AND',
          conditions: [{ field: 'city', op: 'eq', value: 'Hyderabad' }],
        },
      });
    expect(hydSearch.status).toBe(200);
    expect(hydSearch.body.totalCount).toBeGreaterThanOrEqual(2);
    const hrId = hydSearch.body.items[0].id;

    const fvRes = await request(app)
      .put('/api/v1/verification/fields')
      .set('Authorization', `Bearer ${dmToken}`)
      .send({
        entityType: 'hr_contact',
        entityId: hrId,
        fieldName: 'official_email',
        verificationStatus: 'contact_verified',
        verificationMethod: 'smtp_mx',
      });
    expect(fvRes.status).toBe(200);
  });

  it('Scenario 6: Custom Dataset Order for 1,000 approved CSE students from Andhra Pradesh + XLSX Export', async () => {
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${salesToken}`)
      .send({
        customerId: demoCustomerId,
        requirementTitle: '1,000 Approved CSE Students from Andhra Pradesh',
        requirementDescription: 'Need 1,000 verified/approved CSE students in Andhra Pradesh.',
        targetEntityType: 'student',
        requestedCount: 1000,
      });
    expect(orderRes.status).toBe(201);
    const orderId = orderRes.body.order.id;

    const filterAst = {
      logic: 'AND',
      conditions: [
        { field: 'state', op: 'eq', value: 'Andhra Pradesh' },
        { field: 'branch', op: 'eq', value: 'CSE' },
      ],
    };
    const approvedColumns = ['studentUid', 'fullName', 'college', 'branch', 'graduationYear', 'email', 'mobile', 'skills'];

    const scopeRes = await request(app)
      .post(`/api/v1/orders/${orderId}/scope`)
      .set('Authorization', `Bearer ${salesToken}`)
      .send({ filterCriteriaJson: filterAst, approvedColumns });
    expect(scopeRes.status).toBe(200);
    expect(scopeRes.body.order.availableCount).toBeGreaterThanOrEqual(1000);

    await request(app).patch(`/api/v1/orders/${orderId}/quote`).set('Authorization', `Bearer ${salesToken}`).send({ quotedAmount: 25000 });
    await request(app).patch(`/api/v1/orders/${orderId}/payment`).set('Authorization', `Bearer ${adminToken}`).send({ paymentStatus: 'paid' });
    await request(app).post(`/api/v1/orders/${orderId}/approve`).set('Authorization', `Bearer ${adminToken}`).send({});

    const genRes = await request(app)
      .post('/api/v1/exports/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId, exportFormat: 'xlsx' });

    expect(genRes.status).toBe(201);
    expect(genRes.body.exportRecord.recordCount).toBe(1000);
    apOrderExportId = genRes.body.exportRecord.id;

    // Verify downloaded Excel workbook has Dataset + Dataset_Metadata sheets and exact 1,000 rows
    const dlRes = await request(app)
      .get(`/api/v1/exports/${apOrderExportId}/download`)
      .set('Authorization', `Bearer ${customerToken}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(dlRes.status).toBe(200);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(dlRes.body);
    const dataSheet = wb.getWorksheet('Dataset');
    const metaSheet = wb.getWorksheet('Dataset_Metadata');
    expect(dataSheet).toBeTruthy();
    expect(metaSheet).toBeTruthy();
    expect(dataSheet!.rowCount).toBe(1001); // 1 header + 1000 rows
  });

  it('Scenario 7: Data Sharing Control, Customer Isolation (RLS) & Sales PII Masking', async () => {
    // Customer cannot access master DB
    const masterAttempt = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(masterAttempt.status).toBe(403);

    // Other customer cannot download Acme's dataset export (blocked by RLS + ownership guard)
    const crossCustomerDownload = await request(app)
      .get(`/api/v1/exports/${apOrderExportId}/download`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    expect([403, 404]).toContain(crossCustomerDownload.status);

    // Other customer's own orders endpoint returns zero of Acme's orders
    const otherOrders = await request(app)
      .get('/api/v1/orders/my')
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    expect(otherOrders.status).toBe(200);
    expect(otherOrders.body.orders.every((o: any) => o.customerId === otherCustomerId)).toBe(true);

    // Sales CRM user sees masked PII in master DB
    const salesStudents = await request(app)
      .get('/api/v1/students?limit=5')
      .set('Authorization', `Bearer ${salesToken}`);
    expect(salesStudents.status).toBe(200);
    expect(salesStudents.body.items[0].email).toContain('***@');
    expect(salesStudents.body.items[0].mobileE164).toContain('****');
  });

  it('Scenario 8: Full Data Traceability for exported record', async () => {
    // Pick an item actually exported in apOrderExportId
    const expItem = await prisma.datasetExportItem.findFirst({
      where: { exportId: apOrderExportId },
    });
    expect(expItem).toBeTruthy();

    const traceRes = await request(app)
      .get(`/api/v1/exports/traceability/student/${expItem!.entityId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(traceRes.status).toBe(200);
    expect(traceRes.body.sources.length).toBeGreaterThanOrEqual(1);
    expect(traceRes.body.exportHistory.length).toBeGreaterThanOrEqual(1);
    expect(traceRes.body.exportHistory[0].customer.id).toBe(demoCustomerId);
  });

  it('Extended Features: Google Sheet staging, Student Certs/Internships, Quality Worklist, Custom Domains & Full Analytics', async () => {
    const runTag = Date.now();
    // 1. Google Sheet CSV text staging
    const gsheetCsv = [
      'full_name,email,mobile,college_name,city,district,state,branch,current_year_of_study,graduation_year',
      `GSheet Student ${runTag},gs.${runTag}@college.edu,9848${String(runTag).slice(-6)},G. Pulla Reddy Engineering College,Kurnool,Kurnool,Andhra Pradesh,CSE,1,2030`,
    ].join('\n');

    const gsRes = await request(app)
      .post('/api/v1/imports/google-sheet')
      .set('Authorization', `Bearer ${dmToken}`)
      .send({ sourceId: csvSourceId, entityType: 'student', csvText: gsheetCsv });
    expect(gsRes.status).toBe(201);
    expect(gsRes.body.batch.fileFormat).toBe('google_sheets');

    // 2. Student certification & internship experience
    const certRes = await request(app)
      .post(`/api/v1/students/${tracedStudentId}/certifications`)
      .set('Authorization', `Bearer ${dmToken}`)
      .send({ title: 'AWS Cloud Practitioner', issuingOrg: 'Amazon', issuedYear: 2026 });
    expect(certRes.status).toBe(201);

    const expRes = await request(app)
      .post(`/api/v1/students/${tracedStudentId}/experiences`)
      .set('Authorization', `Bearer ${dmToken}`)
      .send({ expType: 'internship', title: 'Backend Intern', organization: 'ABC Tech', durationMonths: 3 });
    expect(expRes.status).toBe(201);

    // 3. Quality worklist
    const wlRes = await request(app)
      .get('/api/v1/verification/worklist?entityType=student&filter=unverified')
      .set('Authorization', `Bearer ${dmToken}`);
    expect(wlRes.status).toBe(200);

    // 4. Extensible domain + record
    const domRes = await request(app)
      .post('/api/v1/taxonomy/domains')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: `alumni_${runTag}`, name: `Alumni Network ${runTag}` });
    expect(domRes.status).toBe(201);

    const domRecRes = await request(app)
      .post(`/api/v1/taxonomy/domains/${domRes.body.domain.id}/records`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ primaryName: 'Alumni Lead', email: `alumni.${runTag}@org.com`, attributes: { batch: 2020 } });
    expect(domRecRes.status).toBe(201);

    // 5. Global search & full analytics reports
    const gsSearch = await request(app)
      .get('/api/v1/analytics/global-search?q=Student')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(gsSearch.status).toBe(200);

    const repRes = await request(app)
      .get('/api/v1/analytics/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(repRes.status).toBe(200);
    expect(repRes.body.studentAnalytics.byDistrict).toBeDefined();
    expect(repRes.body.hrAnalytics.byCompany).toBeDefined();
    expect(repRes.body.companyAnalytics.withHrCoverage).toBeDefined();
    expect(repRes.body.businessAnalytics.avgOrderFulfilmentHours).toBeDefined();
  });
});
