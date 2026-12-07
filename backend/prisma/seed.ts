import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/core/auth';

const prisma = new PrismaClient();

async function main() {
  // Ensure ONLY 2 roles exist: Platform Admin (super_admin) and Customer (customer)
  const roleDefs = [
    { code: 'super_admin', name: 'Platform Admin', description: 'Complete database access, imports, verification, customer CRM, order approval, exports, audit logs, user & system management.' },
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

  // Default Users (Platform Admin and Demo Customer)
  const adminRole = roleMap.get('super_admin')!;
  const custRole = roleMap.get('customer')!;

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@dataintel.local' },
    update: { fullName: 'Platform Admin', roleId: adminRole.id },
    create: {
      email: 'admin@dataintel.local',
      fullName: 'Platform Admin',
      passwordHash: hashPassword('Admin@12345'),
      roleId: adminRole.id,
      mfaEnabled: true,
    },
  });

  // Migrate historical provenance from legacy intermediate accounts, then remove legacy roles/users
  const legacyUsers = await prisma.user.findMany({
    where: {
      OR: [
        { email: { in: ['datamanager@dataintel.local', 'sales@dataintel.local'] } },
        { role: { code: { in: ['data_manager', 'sales_crm'] } } },
      ],
    },
    select: { id: true },
  });
  const legacyIds = legacyUsers.map((u) => u.id);
  if (legacyIds.length > 0) {
    await prisma.importBatch.updateMany({
      where: { uploadedById: { in: legacyIds } },
      data: { uploadedById: adminUser.id },
    });
    await prisma.datasetExport.updateMany({
      where: { generatedById: { in: legacyIds } },
      data: { generatedById: adminUser.id },
    });
    await prisma.user.deleteMany({ where: { id: { in: legacyIds } } });
  }
  await prisma.role.deleteMany({
    where: { code: { in: ['data_manager', 'sales_crm'] } },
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
