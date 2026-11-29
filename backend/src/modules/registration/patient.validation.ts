import { z } from 'zod';
const nullable=(max:number)=>z.union([z.string().trim().max(max),z.null()]).optional();
export const patientInput=z.object({
  fullName:z.string().trim().min(3,'Nama minimal 3 karakter.').max(150),
  nik:z.union([z.string().trim().regex(/^\d{16}$/,'NIK harus terdiri dari 16 digit.'),z.literal(''),z.null()]).optional(),
  birthPlace:nullable(100),
  birthDate:z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/),z.literal(''),z.null()]).optional(),
  gender:z.enum(['MALE','FEMALE']),
  phone:nullable(20),
  address:nullable(500),
  guardianName:nullable(150),
}).strict();
export type PatientInput=z.infer<typeof patientInput>;
