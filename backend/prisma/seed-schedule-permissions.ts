import 'dotenv/config';
import prisma from '../src/config/database.ts';

const permissions = [
    ['schedules.read', 'Melihat jadwal praktik'],
    ['schedules.create', 'Menambah jadwal praktik'],
    ['schedules.update', 'Mengubah jadwal praktik'],
    ['schedules.status', 'Mengubah status jadwal praktik'],
] as const;

async function main() {
    const admin = await prisma.role.findUnique({ where: { name: 'SYSTEM_ADMIN' } });
    if (!admin) throw new Error('Role SYSTEM_ADMIN belum ada. Pasang Tahap 4.1 terlebih dahulu.');
    for (const [code, name] of permissions) {
        const permission = await prisma.permission.upsert({
            where: { code }, update: { name }, create: { code, name },
        });
        await prisma.rolePermission.upsert({
            where: { roleId_permissionId: { roleId: admin.id, permissionId: permission.id } },
            update: {}, create: { roleId: admin.id, permissionId: permission.id },
        });
    }
    console.log('4 permission jadwal praktik berhasil ditambahkan ke Administrator Sistem.');
    console.log('Akun, password, dan data master sebelumnya tidak diubah.');
}
main().catch(error => { console.error(error); process.exitCode = 1; })
    .finally(async () => { await prisma.$disconnect(); });
