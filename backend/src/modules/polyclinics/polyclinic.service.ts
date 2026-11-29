import prisma from '../../config/database.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { AppError } from '../../utils/app-error.ts';
import type { PolyclinicInput } from './polyclinic.validation.ts';

function serialize(item: {
    id: bigint; code: string; name: string; description: string | null;
    isActive: boolean; createdAt: Date; updatedAt: Date;
}) {
    return { ...item, id: item.id.toString() };
}

function handleConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') throw new AppError('Kode atau nama poli sudah digunakan.', 409);
        if (error.code === 'P2025') throw new AppError('Data poli tidak ditemukan.', 404);
    }
    throw error;
}

export async function listPolyclinics() {
    const items = await prisma.polyclinic.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
    return items.map(serialize);
}
export async function getPolyclinic(id: bigint) {
    const item = await prisma.polyclinic.findUnique({ where: { id } });
    if (!item) throw new AppError('Data poli tidak ditemukan.', 404);
    return serialize(item);
}
export async function createPolyclinic(input: PolyclinicInput) {
    try {
        const item = await prisma.polyclinic.create({
            data: { code: input.code, name: input.name, description: input.description || null },
        });
        return serialize(item);
    } catch (error) { return handleConflict(error); }
}
export async function updatePolyclinic(id: bigint, input: PolyclinicInput) {
    try {
        const item = await prisma.polyclinic.update({
            where: { id },
            data: { code: input.code, name: input.name, description: input.description || null },
        });
        return serialize(item);
    } catch (error) { return handleConflict(error); }
}
export async function setPolyclinicStatus(id: bigint, isActive: boolean) {
    try {
        const item = await prisma.polyclinic.update({ where: { id }, data: { isActive } });
        return serialize(item);
    } catch (error) { return handleConflict(error); }
}
