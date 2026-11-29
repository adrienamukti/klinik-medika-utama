import 'dotenv/config';
import prisma from '../src/config/database.ts';

async function main() {
  const admin = await prisma.role.findUnique({ where: { name: 'SYSTEM_ADMIN' } });
  if (!admin) {
    throw new Error('Role SYSTEM_ADMIN belum ada. Jalankan seeder utama terlebih dahulu.');
  }

  const permission = await prisma.permission.upsert({
    where: { code: 'doctors.read' },
    update: { name: 'Melihat data dokter' },
    create: {
      code: 'doctors.read',
      name: 'Melihat data dokter',
      description: 'Mengakses daftar dan detail dokter',
    },
  });

  await prisma.rolePermission.upsert({
    where: { roleId_permissionId: { roleId: admin.id, permissionId: permission.id } },
    update: {},
    create: { roleId: admin.id, permissionId: permission.id },
  });

  console.log('Permission doctors.read berhasil ditambahkan ke Administrator Sistem.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });