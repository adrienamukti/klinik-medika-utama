import { z } from 'zod';

// DRAFT boleh menyimpan isian parsial. COMPLETED tetap memerlukan data medis yang lengkap.
const optionalInt = (min: number, max: number) => z.number().int().min(min).max(max).nullable();
const optionalNumber = (min: number, max: number) => z.number().finite().min(min).max(max).nullable();
const text = (max: number) => z.string().max(max);
const nullableText = (max: number) => text(max).nullable();

const vitals = z.object({
  systolicBloodPressure: optionalInt(30, 300),
  diastolicBloodPressure: optionalInt(20, 220),
  pulseBpm: optionalInt(20, 250),
  respiratoryRate: optionalInt(5, 80),
  oxygenSaturation: optionalInt(0, 100),
  temperatureCelsius: optionalNumber(30, 45),
  weightKg: optionalNumber(0.1, 500),
  heightCm: optionalNumber(20, 250),
}).strict();

const draftVitals = z.object({
  systolicBloodPressure: z.number().finite().nullable(),
  diastolicBloodPressure: z.number().finite().nullable(),
  pulseBpm: z.number().finite().nullable(),
  respiratoryRate: z.number().finite().nullable(),
  oxygenSaturation: z.number().finite().nullable(),
  temperatureCelsius: z.number().finite().nullable(),
  weightKg: z.number().finite().nullable(),
  heightCm: z.number().finite().nullable(),
}).strict();

const diagnosis = z.object({
  name: z.string().trim().min(2, 'Nama diagnosis harus diisi.').max(250),
  code: nullableText(30).optional(),
  isPrimary: z.boolean(),
}).strict();
const draftDiagnosis = z.object({
  name: text(250),
  code: nullableText(30).optional(),
  isPrimary: z.boolean(),
}).strict();

const procedure = z.object({
  medicalServiceId: z.string().regex(/^[1-9]\d*$/, 'Pilih tindakan medis.'),
  quantity: z.number().int().min(1).max(20),
}).strict();
const draftProcedure = z.object({
  medicalServiceId: text(30), // nilai kosong boleh disimpan sebagai draft
  quantity: z.number().finite(),
}).strict();

const medicine = z.object({
  medicineName: z.string().trim().min(2, 'Nama obat harus diisi.').max(200),
  strength: nullableText(100).optional(),
  dosageForm: nullableText(50).optional(),
  dosage: z.string().trim().min(1, 'Dosis/cara pakai obat harus diisi.').max(100),
  route: z.string().trim().min(1, 'Rute pemberian harus diisi.').max(80),
  frequency: z.string().trim().min(1, 'Frekuensi penggunaan harus diisi.').max(100),
  durationDays: optionalInt(1, 365),
  quantity: z.number().positive('Jumlah obat harus lebih dari nol.').max(100000),
  unit: z.string().trim().min(1, 'Satuan obat harus diisi.').max(50),
  instructions: nullableText(500).optional(),
}).strict().superRefine((rx,ctx)=>{
 if(['tablet','kapsul'].includes((rx.dosageForm??'').trim().toLocaleLowerCase('id-ID')) && rx.unit.trim().toLocaleUpperCase('id-ID')!=='STRIP'){
  ctx.addIssue({code:'custom',path:['unit'],message:'Jumlah tablet/kapsul harus menggunakan satuan STRIP, bukan tablet satuan.'});
 }
 if(!Number.isInteger(rx.quantity)){
  ctx.addIssue({code:'custom',path:['quantity'],message:'Jumlah kemasan harus berupa bilangan bulat.'});
 }
});
const draftMedicine = z.object({
  medicineName: text(200),
  strength: nullableText(100).optional(),
  dosageForm: nullableText(50).optional(),
  dosage: text(100),
  route: text(80),
  frequency: text(100),
  durationDays: z.number().finite().nullable(),
  quantity: z.number().finite(),
  unit: text(50),
  instructions: nullableText(500).optional(),
}).strict();

const certificateData=z.object({colorVision:z.enum(['NORMAL','ABNORMAL','NOT_EXAMINED']),physicalExam:z.string().max(3000),conclusion:z.string().max(3000),remarks:z.string().max(3000).nullable()}).strict();
const mcuData=z.object({physicalExam:z.string().max(5000),investigations:z.string().max(5000),conclusion:z.string().max(3000),recommendations:z.string().max(3000)}).strict();
const serviceFields={examinationTariffId:z.string().regex(/^[1-9]\d*$/).nullable().optional(),medicationDecision:z.enum(['PRESCRIBED','NOT_REQUIRED']).nullable().optional(),medicationReason:z.string().max(1000).nullable().optional(),certificate:certificateData.nullable().optional(),mcu:mcuData.nullable().optional()};

const common = {
  subjective: text(10000),
  objective: text(10000),
  assessment: text(10000),
  plan: text(10000),
  allergyStatus: z.enum(['UNKNOWN', 'NONE_KNOWN', 'KNOWN']),
  allergyDetails: nullableText(3000),
  medicalHistory: nullableText(4000),
  currentMedications: nullableText(4000),
} as const;

// DRAFT: menyimpan seluruh isi formulir, bahkan baris resep/diagnosis yang masih kosong.
export const draftExaminationSchema = z.object({
  ...common,...serviceFields,
  vitals: draftVitals,
  diagnoses: z.array(draftDiagnosis).max(15),
  procedures: z.array(draftProcedure).max(30),
  prescriptions: z.array(draftMedicine).max(30),
}).strict();

export const examinationSchema = z.object({
  ...common,...serviceFields,
  vitals,
  diagnoses: z.array(diagnosis).max(15),
  procedures: z.array(procedure).max(30),
  prescriptions: z.array(medicine).max(30),
}).strict().superRefine((input, ctx) => {
  if (input.allergyStatus === 'KNOWN' && !input.allergyDetails?.trim()) {
    ctx.addIssue({ code: 'custom', path: ['allergyDetails'], message: 'Tuliskan rincian alergi yang diketahui.' });
  }
  const ids = input.procedures.map(p => p.medicalServiceId);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({ code: 'custom', path: ['procedures'], message: 'Tindakan tidak boleh dipilih dua kali. Sesuaikan jumlahnya.' });
  }
});

export type DraftExaminationInput = z.infer<typeof draftExaminationSchema>;
export type ExaminationInput = z.infer<typeof examinationSchema>;
