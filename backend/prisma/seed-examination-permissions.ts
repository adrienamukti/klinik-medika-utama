import 'dotenv/config';
import prisma from '../src/config/database.ts';

const entries = [
  ['examinations.read', 'Melihat pemeriksaan pasien sendiri'],
  ['examinations.write', 'Menyimpan draft pemeriksaan'],
  ['examinations.complete', 'Menyelesaikan pemeriksaan'],
] as const;

async function main() {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: 'DOCTOR' } });

  for (const [code, name] of entries) {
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

  console.log('Permission pemeriksaan dokter berhasil ditambahkan tanpa mengubah data lama.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());