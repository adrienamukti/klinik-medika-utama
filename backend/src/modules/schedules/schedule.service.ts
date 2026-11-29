import prisma from '../../config/database.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { AppError } from '../../utils/app-error.ts';
import type { ScheduleInput } from './schedule.validation.ts';

const included = {
    doctor: { select: { id: true, fullName: true, email: true, isActive: true } },
    polyclinic: { select: { id: true, code: true, name: true, isActive: true } },
    room: { select: { id: true, code: true, name: true, roomType: true, isActive: true } },
} as const;

type ScheduleWithRefs = Prisma.DoctorScheduleGetPayload<{ include: typeof included }>;

function serialize(row: ScheduleWithRefs) {
    return {
        ...row,
        id: row.id.toString(),
        doctorId: row.doctorId.toString(), polyclinicId: row.polyclinicId.toString(), roomId: row.roomId.toString(),
        doctor: { ...row.doctor, id: row.doctor.id.toString() },
        polyclinic: { ...row.polyclinic, id: row.polyclinic.id.toString() },
        room: { ...row.room, id: row.room.id.toString() },
    };
}

async function checkResources(tx: Prisma.TransactionClient, doctorId: bigint, polyclinicId: bigint, roomId: bigint) {
    const [doctor, polyclinic, room] = await Promise.all([
        tx.user.findUnique({ where: { id: doctorId }, select: { isActive: true, role: { select: { name: true } } } }),
        tx.polyclinic.findUnique({ where: { id: polyclinicId }, select: { isActive: true } }),
        tx.room.findUnique({ where: { id: roomId }, select: { isActive: true, roomType: true } }),
    ]);
    if (!doctor || doctor.role.name !== 'DOCTOR') throw new AppError('Dokter tidak ditemukan atau role bukan Dokter.', 400);
    if (!doctor.isActive) throw new AppError('Akun dokter nonaktif tidak dapat dijadwalkan.', 400);
    if (!polyclinic) throw new AppError('Poli tidak ditemukan.', 400);
    if (!polyclinic.isActive) throw new AppError('Poli nonaktif tidak dapat digunakan.', 400);
    if (!room) throw new AppError('Ruangan tidak ditemukan.', 400);
    if (!room.isActive) throw new AppError('Ruangan nonaktif tidak dapat digunakan.', 400);
    if (room.roomType !== 'EXAMINATION') throw new AppError('Jadwal praktik hanya bisa memakai ruang pemeriksaan.', 400);
}

async function checkCollision(tx: Prisma.TransactionClient, input: {
    doctorId: bigint; roomId: bigint; dayOfWeek: number; startTime: string; endTime: string;
}, excludeId?: bigint) {
    const candidate = await tx.doctorSchedule.findFirst({
        where: {
            isActive: true, dayOfWeek: input.dayOfWeek,
            startTime: { lt: input.endTime }, endTime: { gt: input.startTime },
            OR: [{ doctorId: input.doctorId }, { roomId: input.roomId }],
            ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { doctorId: true, roomId: true },
    });
    if (candidate) {
        if (candidate.doctorId === input.doctorId) throw new AppError('Jadwal dokter bertabrakan dengan jadwal aktif lain.', 409);
        throw new AppError('Ruangan sudah dipakai pada hari dan jam tersebut.', 409);
    }
}

async function runSafely<T>(operation: () => Promise<T>): Promise<T> {
    // Serializable + retry menjaga agar dua admin yang menyimpan jadwal bersamaan
    // tidak menghasilkan benturan karena kedua permintaan membaca data kosong.
    for (let attempt = 0; attempt < 3; attempt++) {
        try { return await operation(); }
        catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError) {
                if (error.code === 'P2034') {
                    if (attempt < 2) continue;
                    throw new AppError('Jadwal sedang diperbarui oleh permintaan lain. Silakan coba lagi.', 409);
                }
                if (error.code === 'P2025') throw new AppError('Jadwal tidak ditemukan.', 404);
                if (error.code === 'P2003') throw new AppError('Referensi dokter, poli, atau ruangan tidak valid.', 400);
            }
            throw error;
        }
    }
    throw new AppError('Gagal menyimpan jadwal setelah beberapa percobaan.', 409);
}

function values(input: ScheduleInput) {
    return {
        doctorId: BigInt(input.doctorId), polyclinicId: BigInt(input.polyclinicId), roomId: BigInt(input.roomId),
        dayOfWeek: input.dayOfWeek, startTime: input.startTime, endTime: input.endTime,
        notes: input.notes || null,
    };
}

export async function listSchedules() {
    const rows = await prisma.doctorSchedule.findMany({
        include: included,
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }, { doctor: { fullName: 'asc' } }],
    });
    return rows.map(serialize);
}

export async function getSchedule(id: bigint) {
    const row = await prisma.doctorSchedule.findUnique({ where: { id }, include: included });
    if (!row) throw new AppError('Jadwal tidak ditemukan.', 404);
    return serialize(row);
}

export async function createSchedule(input: ScheduleInput) {
    const data = values(input);
    return runSafely(async () => prisma.$transaction(async tx => {
        await checkResources(tx, data.doctorId, data.polyclinicId, data.roomId);
        await checkCollision(tx, data);
        const row = await tx.doctorSchedule.create({ data, include: included });
        return serialize(row);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5000, timeout: 10000 }));
}

export async function updateSchedule(id: bigint, input: ScheduleInput) {
    const data = values(input);
    return runSafely(async () => prisma.$transaction(async tx => {
        const existing = await tx.doctorSchedule.findUnique({ where: { id }, select: { id: true, isActive: true } });
        if (!existing) throw new AppError('Jadwal tidak ditemukan.', 404);
        await checkResources(tx, data.doctorId, data.polyclinicId, data.roomId);
        if (existing.isActive) await checkCollision(tx, data, id);
        const row = await tx.doctorSchedule.update({ where: { id }, data, include: included });
        return serialize(row);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5000, timeout: 10000 }));
}

export async function setScheduleStatus(id: bigint, isActive: boolean) {
    return runSafely(async () => prisma.$transaction(async tx => {
        const existing = await tx.doctorSchedule.findUnique({ where: { id } });
        if (!existing) throw new AppError('Jadwal tidak ditemukan.', 404);
        if (isActive) {
            await checkResources(tx, existing.doctorId, existing.polyclinicId, existing.roomId);
            await checkCollision(tx, existing, id);
        }
        const row = await tx.doctorSchedule.update({ where: { id }, data: { isActive }, include: included });
        return serialize(row);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5000, timeout: 10000 }));
}
