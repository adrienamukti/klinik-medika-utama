import 'dotenv/config';
import prisma from '../src/config/database.ts';

const permissions = [
  ['medical_services.read', 'Melihat tindakan medis'],
  ['medical_services.create', 'Menambah tindakan medis'],
  ['medical_services.update', 'Mengubah tindakan medis'],
  ['medical_services.status', 'Mengubah status tindakan medis'],
  ['tariffs.read', 'Melihat master tarif'],
  ['tariffs.create', 'Menambah master tarif'],
  ['tariffs.update', 'Mengubah master tarif'],
  ['tariffs.status', 'Mengubah status master tarif'],
] as const;

async function main() {
  const admin = await prisma.role.findUnique({ where: { name: 'SYSTEM_ADMIN' } });
  if (!admin) {
    throw new Error('Role SYSTEM_ADMIN belum ada.');
  }

  for (const [code, name] of permissions) {
    const permission = await prisma.permission.upsert({
      where: { code },
      update: { name },
      create: { code, name },
    });

    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: admin.id, permissionId: permission.id } },
      update: {},
      create: { roleId: admin.id, permissionId: permission.id },
    });
  }

  console.log('8 permission master tindakan dan tarif berhasil ditambahkan.');
  console.log('Akun, password, dokter, poli, ruangan, dan jadwal tidak diubah.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });