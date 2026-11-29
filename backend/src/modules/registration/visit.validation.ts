import {z} from 'zod';
import {numericId} from './registration.utils.ts';
export const visitInput=z.object({
  patientId:numericId,
  scheduleId:numericId,
  visitType:z.enum(['SICK','EMERGENCY','MCU','HEALTH_CERTIFICATE']).default('SICK'),
  visitPurpose:z.string().trim().max(500).nullable().optional(),
  serviceTariffId:numericId.nullable().optional(),
  complaint:z.string().trim().max(500),
  payerType:z.enum(['SELF','BPJS','INSURANCE']),
  payerNumber:z.union([z.string().trim().max(80),z.null()]).optional(),
  insuranceName:z.union([z.string().trim().max(150),z.null()]).optional(),
 }).strict().superRefine((v,ctx)=>{
 if(['SICK','EMERGENCY'].includes(v.visitType)&&v.complaint.length<3)ctx.addIssue({code:'custom',path:['complaint'],message:'Keluhan utama wajib diisi.'});
 if(['MCU','HEALTH_CERTIFICATE'].includes(v.visitType)&&(!v.visitPurpose||v.visitPurpose.length<3))ctx.addIssue({code:'custom',path:['visitPurpose'],message:'Keperluan kunjungan wajib diisi.'});
 if(v.visitType==='MCU'&&!v.serviceTariffId)ctx.addIssue({code:'custom',path:['serviceTariffId'],message:'Pilih paket Medical Check Up.'});
 if(v.payerType!=='SELF'&&!v.payerNumber?.trim())ctx.addIssue({code:'custom',path:['payerNumber'],message:'Nomor penjamin wajib diisi.'});
 if(v.payerType==='INSURANCE'&&!v.insuranceName?.trim())ctx.addIssue({code:'custom',path:['insuranceName'],message:'Nama asuransi wajib diisi.'});
});
export type VisitInput=z.infer<typeof visitInput>;

export const visitEditInput=z.object({
 visitType:z.enum(['SICK','EMERGENCY','MCU','HEALTH_CERTIFICATE']),
 visitPurpose:z.string().trim().max(500).nullable().optional(),
 complaint:z.string().trim().max(500),
 serviceTariffId:numericId.nullable().optional(),
}).strict().superRefine((v,ctx)=>{
 if(['SICK','EMERGENCY'].includes(v.visitType)&&v.complaint.length<3)ctx.addIssue({code:'custom',path:['complaint'],message:'Keluhan utama wajib diisi.'});
 if(['MCU','HEALTH_CERTIFICATE'].includes(v.visitType)&&(!v.visitPurpose||v.visitPurpose.trim().length<3))ctx.addIssue({code:'custom',path:['visitPurpose'],message:'Keperluan wajib diisi.'});
 if(v.visitType==='MCU'&&!v.serviceTariffId)ctx.addIssue({code:'custom',path:['serviceTariffId'],message:'Pilih paket MCU.'});
});
export const visitCancelInput=z.object({reason:z.string().trim().min(5).max(500)}).strict();
