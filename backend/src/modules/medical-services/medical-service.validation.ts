import { z } from 'zod';
import { idSchema } from '../polyclinics/polyclinic.validation.ts';
import { titleCaseName } from '../pricing/pricing.utils.ts';

export { idSchema };
const nullableText = z.union([z.string().trim().max(500), z.null()]).optional();
export const serviceInputSchema = z.object({
  name: z.string().trim().min(3, 'Nama tindakan minimal 3 karakter.').max(150).transform(titleCaseName),
  description: nullableText,
}).strict();
export const statusSchema = z.object({ isActive: z.boolean() }).strict();
export type ServiceInput = z.infer<typeof serviceInputSchema>;
