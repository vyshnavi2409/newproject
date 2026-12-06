import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/core/auth';

const prisma = new PrismaClient();

async function main() {
  // Ensure roles & permissions exist (idempotent alongside database/seed.sql)
  const roleDefs = [
    { code: 'super_admin', name: 'Super Administrator', description: 'Complete database access, approvals, user & system management.' },
    { code: 'data_manager', name: 'Data Manager', description: 'Bulk imports, cleaning, verification, deduplication, categories.' },
    { code: 'sales_crm', name: 'Sales / CRM Team', description: 'Customer management, requirements, approved search, quotations.' },
    { code: 'customer', name: 'Customer', description: 'Submit own requirements, view own orders, download purchased datasets.' },
  ];

  for (const r of roleDefs) {
    await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: r,
    });
  }

  const permCodes = [
    'master_db:read', 'master_db:write', 'pii:read_unmasked', 'pii:export',
    'imports:manage', 'quality:verify', 'taxonomy:manage', 'customers:manage',
    'orders:scope', 'orders:approve', 'exports:generate', 'exports:download_own',
    'audit:read', 'users:manage',
  ];

  for (const code of permCodes) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, description: code },
    });
  }

  const roles = await prisma.role.findMany();
  const perms = await prisma.permission.findMany();
  const permMap = new Map(perms.map((p) => [p.code, p.id]));
  const roleMap = new Map(roles.map((r) => [r.code, r]));

  const rolePermAssign: Record<string, string[]> = {
    super_admin: permCodes,
    data_manager: ['master_db:read', 'master_db:write', 'pii:read_unmasked', 'imports:manage', 'quality:verify', 'taxonomy:manage'],
    sales_crm: ['master_db:read', 'customers:manage', 'orders:scope'],
    customer: ['exports:download_own'],
  };

  for (const [roleCode, codes] of Object.entries(rolePermAssign)) {
    const role = roleMap.get(roleCode);
    if (!role) continue;
    for (const pCode of codes) {
      const pId = permMap.get(pCode);
      if (!pId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: pId } },
        update: {},
        create: { roleId: role.id, permissionId: pId },
      });
    }
  }

  // Default Users (Admin, Data Manager, Sales, and Demo Customer)
  const adminRole = roleMap.get('super_admin')!;
  const dmRole = roleMap.get('data_manager')!;
  const salesRole = roleMap.get('sales_crm')!;
  const custRole = roleMap.get('customer')!;

  await prisma.user.upsert({
    where: { email: 'admin@dataintel.local' },
    update: {},
    create: {
      email: 'admin@dataintel.local',
      fullName: 'Platform Super Admin',
      passwordHash: hashPassword('Admin@12345'),
      roleId: adminRole.id,
      mfaEnabled: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'datamanager@dataintel.local' },
    update: {},
    create: {
      email: 'datamanager@dataintel.local',
      fullName: 'Lead Data Manager',
      passwordHash: hashPassword('Manager@12345'),
      roleId: dmRole.id,
    },
  });

  await prisma.user.upsert({
    where: { email: 'sales@dataintel.local' },
    update: {},
    create: {
      email: 'sales@dataintel.local',
      fullName: 'Enterprise Sales Lead',
      passwordHash: hashPassword('Sales@12345'),
      roleId: salesRole.id,
    },
  });

  // Demo Customer Organization + Customer User
  let demoCustomer = await prisma.customer.findFirst({
    where: { email: 'talent@acmehire.com' },
  });
  if (!demoCustomer) {
    demoCustomer = await prisma.customer.create({
      data: {
        organizationName: 'Acme Talent Solutions',
        contactPerson: 'Priya Sharma',
        email: 'talent@acmehire.com',
        mobileE164: '+919848011223',
        customerType: 'recruiter',
        accountStatus: 'active',
      },
    });
  }

  await prisma.user.upsert({
    where: { email: 'customer@acmehire.com' },
    update: {},
    create: {
      email: 'customer@acmehire.com',
      fullName: 'Priya Sharma (Acme Talent)',
      passwordHash: hashPassword('Customer@12345'),
      roleId: custRole.id,
      customerId: demoCustomer.id,
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
