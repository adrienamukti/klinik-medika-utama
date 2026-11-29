import 'dotenv/config';
import prisma from '../src/config/database.ts';

const entries = [
  ['cashier.read', 'Melihat tagihan, pembayaran, dan kuitansi'],
  ['cashier.pay', 'Mengonfirmasi pembayaran pasien'],
] as const;

async function main() {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: 'CASHIER' } });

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

  console.log('2 permission Kasir tersedia; akun dan data lama tidak berubah.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());