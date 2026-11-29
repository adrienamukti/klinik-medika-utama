import 'dotenv/config';
import prisma from '../src/config/database.ts';

const permissions = [
    ['polyclinics.read', 'Melihat data poli'],
    ['polyclinics.create', 'Menambah data poli'],
    ['polyclinics.update', 'Mengubah data poli'],
    ['polyclinics.status', 'Mengubah status poli'],
    ['rooms.read', 'Melihat data ruangan'],
    ['rooms.create', 'Menambah data ruangan'],
    ['rooms.update', 'Mengubah data ruangan'],
    ['rooms.status', 'Mengubah status ruangan'],
] as const;

async function main() {
    const admin = await prisma.role.findUnique({ where: { name: 'SYSTEM_ADMIN' } });
    if (!admin) throw new Error('Role SYSTEM_ADMIN belum ada. Pastikan Tahap 4.1 sudah selesai.');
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
    console.log('8 permission poli dan ruangan berhasil ditambahkan ke Administrator Sistem.');
    console.log('Akun, password, dan data pengguna tidak diubah.');
}

main().catch(error => { console.error('Seed permission gagal:', error); process.exitCode = 1; })
    .finally(async () => { await prisma.$disconnect(); });
