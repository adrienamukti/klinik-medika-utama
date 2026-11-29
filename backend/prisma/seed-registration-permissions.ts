import 'dotenv/config';
import prisma from '../src/config/database.ts';

const items = [
  ['REGISTRATION_ADMIN', 'patients.read', 'Mencari dan melihat pasien'],
  ['REGISTRATION_ADMIN', 'patients.create', 'Membuat pasien baru'],
  ['REGISTRATION_ADMIN', 'patients.update', 'Memperbarui identitas pasien'],
  ['REGISTRATION_ADMIN', 'visits.read', 'Melihat kunjungan dan antrean'],
  ['REGISTRATION_ADMIN', 'visits.create', 'Mendaftarkan kunjungan'],
  ['DOCTOR', 'doctor_queue.manage', 'Mengelola antrean pemeriksaan'],
] as const;

async function main() {
  for (const [roleName, code, name] of items) {
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    if (!role) {
      throw new Error(`Role ${roleName} tidak ditemukan.`);
    }

    const permission = await prisma.permission.upsert({
      where: { code },
      update: { name },
      create: { code, name },
    });

    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
      update: {},
      create: { roleId: role.id, permissionId: permission.id },
    });
  }

  console.log('6 permission pendaftaran dan antrean dokter telah ditambahkan. Data lama aman.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());