import { z } from 'zod';
import { idSchema } from '../polyclinics/polyclinic.validation.ts';
import { titleCaseName } from '../pricing/pricing.utils.ts';

export { idSchema };
export const TARIFF_CATEGORIES = ['ADMINISTRATION', 'CONSULTATION', 'PROCEDURE', 'CERTIFICATE', 'MCU'] as const;
const optionalId = z.union([idSchema, z.null()]).optional();
export const tariffInputSchema = z.object({
  name: z.string().trim().min(3, 'Nama tarif minimal 3 karakter.').max(150).transform(titleCaseName),
  category: z.enum(TARIFF_CATEGORIES, { message: 'Kategori tarif tidak valid.' }),
  medicalServiceId: optionalId,
  amount: z.number().int('Nominal harus angka bulat (Rupiah).').min(0).max(1000000000),
  description: z.union([z.string().trim().max(500), z.null()]).optional(),
  isDefault: z.boolean().default(false),
  applicableVisitType: z.enum(['SICK','EMERGENCY','MCU','HEALTH_CERTIFICATE']).nullable().default(null),
  includesConsultation: z.boolean().default(false),
}).strict().superRefine((value, ctx) => {
  if (value.isDefault && !['ADMINISTRATION','CONSULTATION'].includes(value.category)) {
    ctx.addIssue({code:'custom',path:['isDefault'],message:'Tarif default hanya untuk kategori Administrasi dan Konsultasi.'});
  }
  if (value.category === 'PROCEDURE' && !value.medicalServiceId) {
    ctx.addIssue({ code: 'custom', message: 'Tarif tindakan wajib memilih tindakan medis.', path: ['medicalServiceId'] });
  }
  if (value.category === 'PROCEDURE' && (value.isDefault || value.includesConsultation)) {
    ctx.addIssue({ code:'custom',path:['isDefault'],message:'Tindakan tidak menggunakan tarif default atau paket pemeriksaan.'});
  }
  if (!['CERTIFICATE','MCU'].includes(value.category) && value.includesConsultation) {
    ctx.addIssue({code:'custom',path:['includesConsultation'],message:'Hanya tarif surat atau MCU yang dapat mencakup pemeriksaan.'});
  }
  if (value.category !== 'PROCEDURE' && value.medicalServiceId) {
    ctx.addIssue({ code: 'custom', message: 'Hanya tarif tindakan yang dapat memilih tindakan medis.', path: ['medicalServiceId'] });
  }
});
export const statusSchema = z.object({ isActive: z.boolean() }).strict();
export type TariffInput = z.infer<typeof tariffInputSchema>;
