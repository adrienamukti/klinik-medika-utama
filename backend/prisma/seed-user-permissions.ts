import "dotenv/config";
import prisma from "../src/config/database.ts";

export async function seedUserPermissions(): Promise<void> {
    const permissions = [
        ["users.read", "Lihat akun pengguna"],
        ["users.create", "Tambah akun pengguna"],
        ["users.update", "Ubah akun pengguna"],
        ["users.status", "Aktivasi dan nonaktifkan akun"],
        ["users.reset_password", "Reset password pengguna"],
        ["roles.read", "Lihat role dan hak akses"],
    ] as const;

    const role = await prisma.role.findUniqueOrThrow({
        where: { name: "SYSTEM_ADMIN" },
    });

    await prisma.$transaction(async (tx) => {
        for (const [code, name] of permissions) {
            const permission = await tx.permission.upsert({
                where: { code },
                update: { name },
                create: { code, name },
            });
            await tx.rolePermission.upsert({
                where: {
                    roleId_permissionId: {
                        roleId: role.id,
                        permissionId: permission.id,
                    },
                },
                create: { roleId: role.id, permissionId: permission.id },
                update: {},
            });
        }
    });
    console.log("Permission manajemen pengguna berhasil dibuat.");
}

seedUserPermissions()
    .catch((error) => {
        console.error("Seeding permission gagal:", error);
        process.exitCode = 1;
    })
    .finally(async () => prisma.$disconnect());
