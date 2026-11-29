import {z} from 'zod';
const clean=z.string().trim();
export const medicineSchema=z.object({
 name:clean.min(2).max(200),
 strength:clean.max(100).nullable(),
 dosageForm:clean.min(2).max(50),
 unit:clean.min(1).max(50),
 packageDescription:clean.max(150).nullable(),
 unitPrice:z.number().int().min(0).max(100000000),
}).strict();
// Tablet dan kapsul dalam operasional klinik ini dikelola per STRIP, bukan per butir.
const stripRequired=(form:string,unit:string)=>['tablet','kapsul'].includes(form.trim().toLocaleLowerCase('id-ID')) && unit.trim().toUpperCase()!=='STRIP';
export const validMedicineSchema=medicineSchema.superRefine((data,ctx)=>{
 if(stripRequired(data.dosageForm,data.unit))ctx.addIssue({code:'custom',path:['unit'],message:'Sediaan tablet dan kapsul harus menggunakan satuan STRIP.'});
});
export const createMedicineSchema=medicineSchema.extend({initialStock:z.number().int().min(0).max(1000000)}).superRefine((data,ctx)=>{
 if(stripRequired(data.dosageForm,data.unit))ctx.addIssue({code:'custom',path:['unit'],message:'Sediaan tablet dan kapsul harus menggunakan satuan STRIP.'});
});
export const stockAdjustmentSchema=z.object({quantity:z.number().int().min(-100000).max(100000).refine(v=>v!==0,'Jumlah tidak boleh nol.'),notes:clean.min(3).max(300)}).strict();
export const statusSchema=z.object({isActive:z.boolean()}).strict();
export const verifySchema=z.object({items:z.array(z.object({
 prescriptionItemId:z.string().regex(/^[1-9]\d*$/),
 medicineId:z.string().regex(/^[1-9]\d*$/).nullable(),
 dispenseQuantity:z.number().int().min(0).max(1000000),
 matchConfirmed:z.boolean(),
 outsideConfirmed:z.boolean(),
}).strict()).min(1).max(60)}).strict();
// Perubahan status siap harus menyatakan bahwa etiket/dokumen sudah selesai ditangani.
// Ini konfirmasi oleh petugas, bukan deteksi keberhasilan printer dari browser.
export const readySchema=z.object({labelsPrepared:z.boolean(),outsidePrepared:z.boolean()}).strict();
export type ReadyInput=z.infer<typeof readySchema>;
export type MedicineInput=z.infer<typeof medicineSchema>;
export type CreateMedicineInput=z.infer<typeof createMedicineSchema>;
export type VerifyInput=z.infer<typeof verifySchema>;
