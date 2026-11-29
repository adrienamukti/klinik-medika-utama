import { z } from 'zod';
import { idSchema } from '../polyclinics/polyclinic.validation.ts';

export { idSchema };
export const ROOM_TYPES = ['EXAMINATION', 'REGISTRATION', 'PHARMACY', 'CASHIER', 'OTHER'] as const;
const code = z.string().trim().toUpperCase()
    .min(2, 'Kode minimal 2 karakter.').max(20, 'Kode maksimal 20 karakter.')
    .regex(/^[A-Z0-9][A-Z0-9_-]*$/, 'Kode hanya boleh huruf, angka, - dan _.');
const nullableText = (max: number) => z.union([z.string().trim().max(max), z.null()]).optional();

export const roomInputSchema = z.object({
    code,
    name: z.string().trim().min(3, 'Nama ruangan minimal 3 karakter.').max(100),
    roomType: z.enum(ROOM_TYPES, { message: 'Jenis ruangan tidak valid.' }),
    location: nullableText(150),
    description: nullableText(500),
}).strict();

export const statusSchema = z.object({ isActive: z.boolean() }).strict();
export type RoomInput = z.infer<typeof roomInputSchema>;
