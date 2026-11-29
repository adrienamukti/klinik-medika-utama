import 'dotenv/config';
import prisma from '../src/config/database.ts';

const codes = [
  ['pharmacy.read', 'Melihat resep dan stok obat'],
  ['pharmacy.manage', 'Mengelola master dan stok obat'],
  ['pharmacy.verify', 'Memverifikasi resep dan mencadangkan stok'],
  ['pharmacy.prepare', 'Menandai obat atau dokumen resep luar siap'],
  ['pharmacy.dispense', 'Menyerahkan obat setelah pembayaran'],
] as const;

async function main() {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: 'PHARMACIST' } });

  for (const [code, name] of codes) {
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

  console.log('5 permission Farmasi ditambahkan tanpa mengubah akun/stok lama.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());