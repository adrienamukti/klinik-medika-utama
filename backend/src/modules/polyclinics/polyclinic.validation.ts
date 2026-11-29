import { z } from 'zod';

export const idSchema = z.string().regex(/^[1-9]\d{0,18}$/, 'ID tidak valid.')
    .refine(value => BigInt(value) <= 9223372036854775807n, 'ID tidak valid.');

// Kode master data tidak berubah otomatis saat nama diperbarui.
const code = z.string().trim().toUpperCase()
    .min(2, 'Kode minimal 2 karakter.').max(20, 'Kode maksimal 20 karakter.')
    .regex(/^[A-Z0-9][A-Z0-9_-]*$/, 'Kode hanya boleh huruf, angka, - dan _.');

const nullableText = (max: number) => z.union([z.string().trim().max(max), z.null()]).optional();

export const polyclinicInputSchema = z.object({
    code,
    name: z.string().trim().min(3, 'Nama poli minimal 3 karakter.').max(100),
    description: nullableText(500),
}).strict();

export const statusSchema = z.object({ isActive: z.boolean() }).strict();
export type PolyclinicInput = z.infer<typeof polyclinicInputSchema>;
