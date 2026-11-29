import prisma from '../../config/database.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { AppError } from '../../utils/app-error.ts';
import type { RoomInput } from './room.validation.ts';

function serialize(item: {
    id: bigint; code: string; name: string; roomType: string;
    location: string | null; description: string | null;
    isActive: boolean; createdAt: Date; updatedAt: Date;
}) {
    return { ...item, id: item.id.toString() };
}

function handleConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') throw new AppError('Kode atau nama ruangan sudah digunakan.', 409);
        if (error.code === 'P2025') throw new AppError('Data ruangan tidak ditemukan.', 404);
    }
    throw error;
}
export async function listRooms() {
    const items = await prisma.room.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
    return items.map(serialize);
}
export async function getRoom(id: bigint) {
    const item = await prisma.room.findUnique({ where: { id } });
    if (!item) throw new AppError('Data ruangan tidak ditemukan.', 404);
    return serialize(item);
}
export async function createRoom(input: RoomInput) {
    try {
        const item = await prisma.room.create({ data: {
            code: input.code, name: input.name, roomType: input.roomType,
            location: input.location || null, description: input.description || null,
        } });
        return serialize(item);
    } catch (error) { return handleConflict(error); }
}
export async function updateRoom(id: bigint, input: RoomInput) {
    try {
        const item = await prisma.room.update({ where: { id }, data: {
            code: input.code, name: input.name, roomType: input.roomType,
            location: input.location || null, description: input.description || null,
        } });
        return serialize(item);
    } catch (error) { return handleConflict(error); }
}
export async function setRoomStatus(id: bigint, isActive: boolean) {
    try {
        const item = await prisma.room.update({ where: { id }, data: { isActive } });
        return serialize(item);
    } catch (error) { return handleConflict(error); }
}
