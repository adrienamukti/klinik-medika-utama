import { z } from 'zod';
import { idSchema } from '../polyclinics/polyclinic.validation.ts';

export { idSchema };
export const statusSchema = z.object({ isActive: z.boolean() }).strict();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Jam harus dalam format HH:mm (00:00–23:59).');
export const scheduleInputSchema = z.object({
    doctorId: idSchema,
    polyclinicId: idSchema,
    roomId: idSchema,
    dayOfWeek: z.number().int().min(1).max(7), // ISO: Senin=1, Minggu=7
    startTime: time,
    endTime: time,
    notes: z.union([z.string().trim().max(300), z.null()]).optional(),
}).strict().refine(input => input.startTime < input.endTime, {
    path: ['endTime'], message: 'Jam selesai harus setelah jam mulai, pada hari yang sama.',
});
export type ScheduleInput = z.infer<typeof scheduleInputSchema>;
