import prisma from '../../config/database.ts';
import { AppError } from '../../utils/app-error.ts';

// Dokter adalah akun User dengan role DOCTOR. STR hanya disimpan di users.
// Hindari tabel/identitas dokter kedua yang akan membuat data tidak konsisten.
const doctorSelect = {
    id: true,
    fullName: true,
    email: true,
    phone: true,
    gender: true,
    birthDate: true,
    domicileCity: true,
    joinedAt: true,
    strNumber: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
    role: { select: { id: true, name: true, description: true } },
} as const;

function serializeDoctor(doctor: {
    id: bigint;
    fullName: string;
    email: string;
    phone: string | null;
    gender: string | null;
    birthDate: Date | null;
    domicileCity: string | null;
    joinedAt: Date | null;
    strNumber: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    role: { id: bigint; name: string; description: string | null };
}) {
    return {
        ...doctor,
        id: doctor.id.toString(),
        birthDate: doctor.birthDate?.toISOString().slice(0, 10) ?? null,
        joinedAt: doctor.joinedAt?.toISOString().slice(0, 10) ?? null,
        role: { ...doctor.role, id: doctor.role.id.toString() },
    };
}

export async function listDoctors() {
    const records = await prisma.user.findMany({
        where: { role: { name: 'DOCTOR' } },
        select: doctorSelect,
        orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
    });
    return records.map(serializeDoctor);
}

export async function getDoctor(id: bigint) {
    const record = await prisma.user.findFirst({
        where: { id, role: { name: 'DOCTOR' } },
        select: doctorSelect,
    });
    if (!record) throw new AppError('Data dokter tidak ditemukan.', 404);
    return serializeDoctor(record);
}
