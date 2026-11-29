import prisma from '../../config/database.ts';
import {Prisma} from '../../generated/prisma/client.ts';
import {AppError} from '../../utils/app-error.ts';
import {clinicToday,parseDate} from '../registration/registration.utils.ts';
import {callNextTx,locked} from '../registration/doctor-queue.service.ts';
import {examinationSchema} from './examination.validation.ts';
import type {ExaminationInput, DraftExaminationInput} from './examination.validation.ts';

const recordInclude={
 diagnoses:{orderBy:{position:'asc' as const}},
 procedures:{orderBy:{position:'asc' as const}},
 prescriptionItems:{orderBy:{position:'asc' as const}}
} as const;
type RecordRow=Prisma.MedicalRecordGetPayload<{include:typeof recordInclude}>;
function recordView(row:RecordRow){return {
 id:row.id.toString(),visitId:row.visitId.toString(),patientId:row.patientId.toString(),doctorId:row.doctorId.toString(),
 subjective:row.subjective,objective:row.objective,assessment:row.assessment,plan:row.plan,
 status:row.status,completedAt:row.completedAt,createdAt:row.createdAt,updatedAt:row.updatedAt,draftPayload:row.draftPayload,medicalDocumentPayload:row.medicalDocumentPayload,examinationTariffId:row.examinationTariffId?.toString()??null,examinationNameSnapshot:row.examinationNameSnapshot,examinationPriceSnapshot:row.examinationPriceSnapshot,
 vitals:{systolicBloodPressure:row.systolicBloodPressure,diastolicBloodPressure:row.diastolicBloodPressure,pulseBpm:row.pulseBpm,respiratoryRate:row.respiratoryRate,oxygenSaturation:row.oxygenSaturation,temperatureCelsius:row.temperatureCelsius?.toNumber()??null,weightKg:row.weightKg?.toNumber()??null,heightCm:row.heightCm?.toNumber()??null},
 diagnoses:row.diagnoses.map(x=>({id:x.id.toString(),name:x.name,code:x.code,isPrimary:x.isPrimary})),
 procedures:row.procedures.map(x=>({id:x.id.toString(),medicalServiceId:x.medicalServiceId.toString(),code:x.codeSnapshot,name:x.nameSnapshot,unitPrice:x.unitPriceSnapshot,quantity:x.quantity})),
 prescriptions:row.prescriptionItems.map(x=>({id:x.id.toString(),medicineName:x.medicineName,strength:x.strength,dosageForm:x.dosageForm,dosage:x.dosage,route:x.route,frequency:x.frequency,durationDays:x.durationDays,quantity:x.quantity.toNumber(),unit:x.unit,instructions:x.instructions}))
};}
async function assertOwnVisit(tx:Prisma.TransactionClient,doctorId:bigint,visitId:bigint,editing=false){
 const row=await tx.visit.findUnique({where:{id:visitId},include:{patient:{select:{id:true,medicalRecordNumber:true,fullName:true,birthDate:true,gender:true,address:true}},polyclinic:{select:{name:true}},room:{select:{name:true}}}});
 if(!row||row.doctorId!==doctorId)throw new AppError('Kunjungan dokter tidak ditemukan.',404);
 if(editing&&(row.queueStatus!=='IN_EXAM'||row.visitDate.toISOString().slice(0,10)!==clinicToday()))throw new AppError('Draft hanya dapat diubah saat pemeriksaan pasien hari ini sedang berlangsung.',409);
 return row;
}
function visitView(row:Awaited<ReturnType<typeof assertOwnVisit>>){return {
 id:row.id.toString(),visitNumber:row.visitNumber,queueNumber:row.queueNumber,queueStatus:row.queueStatus,visitStatus:row.visitStatus,
 visitDate:row.visitDate.toISOString().slice(0,10),complaint:row.complaint,payerType:row.payerType,visitType:row.visitType,visitPurpose:row.visitPurpose,serviceTariffName:row.serviceTariffNameSnapshot,serviceIncludesConsultation:row.serviceIncludesConsultation,
 patient:{id:row.patient.id.toString(),medicalRecordNumber:row.patient.medicalRecordNumber,fullName:row.patient.fullName,birthDate:row.patient.birthDate?.toISOString().slice(0,10)??null,gender:row.patient.gender,address:row.patient.address},
 polyclinic:row.polyclinic.name,room:row.room.name
};}
export async function readVisit(doctorId:bigint,visitId:bigint){
 const visit=await assertOwnVisit(prisma,doctorId,visitId);
 if(!['IN_EXAM','EXAM_DONE'].includes(visit.queueStatus))throw new AppError('Pemeriksaan belum dimulai.',409);
 const record=await prisma.medicalRecord.findUnique({where:{visitId},include:recordInclude});
 return {visit:visitView(visit),record:record?recordView(record):null};
}
export async function examinationTariffsCatalog(_doctorId:bigint){
 const rows=await prisma.tariff.findMany({where:{isActive:true,category:'CONSULTATION'},orderBy:[{isDefault:'desc'},{name:'asc'}]});
 return rows.map(row=>({id:row.id.toString(),name:row.name,amount:row.amount,isDefault:row.isDefault,applicableVisitType:row.applicableVisitType}));
}
export async function proceduresCatalog(){
 const rows=await prisma.medicalService.findMany({where:{isActive:true,tariff:{is:{isActive:true,category:'PROCEDURE'}}},include:{tariff:true},orderBy:{name:'asc'}});
 return rows.filter(r=>r.tariff!==null).map(r=>({id:r.id.toString(),code:r.code,name:r.name,amount:r.tariff!.amount}));
}
async function procedureSnapshots(tx:Prisma.TransactionClient,input:ExaminationInput){
 if(input.procedures.length===0)return [];
 const ids=input.procedures.map(p=>BigInt(p.medicalServiceId));
 const available=await tx.medicalService.findMany({where:{id:{in:ids},isActive:true},include:{tariff:true}});
 const mapping=new Map(available.map(s=>[s.id.toString(),s]));
 return input.procedures.map((p,position)=>{
  const service=mapping.get(p.medicalServiceId);
  if(!service||!service.tariff||!service.tariff.isActive||service.tariff.category!=='PROCEDURE')throw new AppError('Tindakan yang dipilih belum memiliki tarif aktif. Hubungi Administrator Sistem.',409);
  return {medicalServiceId:service.id,codeSnapshot:service.code,nameSnapshot:service.name,unitPriceSnapshot:service.tariff.amount,quantity:p.quantity,position};
 });
}
// Simpan Draft tidak menyelesaikan pemeriksaan dan tidak mengharuskan setiap baris selesai diisi.
// Semua isian parsial disimpan ke kolom JSON; tabel diagnosis/tindakan/resep diisi pada finalisasi.
export async function saveDraft(doctorId:bigint,visitId:bigint,input:DraftExaminationInput){
 return locked(doctorId,async tx=>{
  const visit=await assertOwnVisit(tx,doctorId,visitId,true);
  const existing=await tx.medicalRecord.findUnique({where:{visitId},select:{status:true}});
  if(existing?.status==='COMPLETED')throw new AppError('Rekam medis yang telah diselesaikan tidak dapat diubah.',409);
  const data={
   subjective:input.subjective,objective:input.objective,assessment:input.assessment,plan:input.plan,
   allergyStatus:input.allergyStatus,allergyDetails:input.allergyDetails,
   medicalHistory:input.medicalHistory,currentMedications:input.currentMedications,
   draftPayload:JSON.parse(JSON.stringify(input)) as Prisma.InputJsonValue,
   status:'DRAFT',
  };
  const record=await tx.medicalRecord.upsert({
   where:{visitId},
   create:{visitId,doctorId,patientId:visit.patientId,...data},
   update:data,
  });
  return recordView(await tx.medicalRecord.findUniqueOrThrow({where:{id:record.id},include:recordInclude}));
 });
}

// Pemeriksaan baru boleh diselesaikan jika draft valid dan lengkap.
// Pembuatan rincian medis dan snapshot tarif dilakukan atomik pada transaksi final.
export async function finishExamination(doctorId:bigint,visitId:bigint){
 return locked(doctorId,async tx=>{
  const visit=await assertOwnVisit(tx,doctorId,visitId,true);
  const record=await tx.medicalRecord.findUnique({where:{visitId},include:recordInclude});
  if(!record)throw new AppError('Simpan draft pemeriksaan terlebih dahulu.',400);
  if(record.status!=='DRAFT')throw new AppError('Pemeriksaan sudah diselesaikan.',409);

  if(record.draftPayload!==null){
   const parsed=examinationSchema.safeParse(record.draftPayload);
   if(!parsed.success){
    throw new AppError(`Pemeriksaan belum lengkap: ${parsed.error.issues[0]?.message??'periksa kembali isian.'}`,400);
   }
   const input:ExaminationInput=parsed.data;
   const isStandard=['SICK','EMERGENCY'].includes(visit.visitType);
   if(isStandard){
    for(const field of ['subjective','objective','assessment','plan'] as const){if(!input[field].trim())throw new AppError(`Catatan ${field} belum lengkap.`,400);}
    if(input.diagnoses.length<1||input.diagnoses.filter(d=>d.isPrimary).length!==1)throw new AppError('Satu diagnosis utama wajib diisi.',400);
    if(!input.medicationDecision)throw new AppError('Pilih keputusan pemberian resep obat.',400);
    if(input.medicationDecision==='PRESCRIBED'&&input.prescriptions.length===0)throw new AppError('Tambahkan minimal satu obat.',400);
    if(input.medicationDecision==='NOT_REQUIRED'&&(input.prescriptions.length>0||!input.medicationReason?.trim()))throw new AppError('Jika tidak diberi resep, masukkan alasan klinis dan jangan isi item obat.',400);
   }
   if(visit.visitType==='HEALTH_CERTIFICATE'&&(!input.certificate?.physicalExam.trim()||!input.certificate?.conclusion.trim()))throw new AppError('Lengkapi pemeriksaan fisik dan kesimpulan Surat Keterangan Sehat.',400);
   if(visit.visitType==='MCU'&&(!input.mcu?.physicalExam.trim()||!input.mcu?.conclusion.trim()||!input.mcu?.recommendations.trim()))throw new AppError('Lengkapi hasil pemeriksaan, kesimpulan, dan rekomendasi MCU.',400);
   const procedures=await procedureSnapshots(tx,input);
   let examTariff=null as Awaited<ReturnType<typeof tx.tariff.findFirst>>;
   if(!visit.serviceIncludesConsultation){
    examTariff=input.examinationTariffId?await tx.tariff.findFirst({where:{id:BigInt(input.examinationTariffId),category:'CONSULTATION',isActive:true,OR:[{applicableVisitType:visit.visitType},{applicableVisitType:null}]}}):await tx.tariff.findFirst({where:{category:'CONSULTATION',isActive:true,isDefault:true,OR:[{applicableVisitType:visit.visitType},{applicableVisitType:null}]},orderBy:{applicableVisitType:'desc'}});
    if(!examTariff)throw new AppError('Tarif pemeriksaan default belum tersedia di Master Tarif.',409);
   }

   await tx.medicalDiagnosis.deleteMany({where:{medicalRecordId:record.id}});
   await tx.examinationProcedure.deleteMany({where:{medicalRecordId:record.id}});
   await tx.prescriptionItem.deleteMany({where:{medicalRecordId:record.id}});

   await tx.medicalDiagnosis.createMany({
    data:input.diagnoses.map((d,position)=>({
     medicalRecordId:record.id,name:d.name,code:d.code??null,isPrimary:d.isPrimary,position,
    })),
   });
   if(procedures.length){
    await tx.examinationProcedure.createMany({
     data:procedures.map(p=>({medicalRecordId:record.id,...p})),
    });
   }
   if(input.prescriptions.length){
    await tx.prescriptionItem.createMany({
     data:input.prescriptions.map((p,position)=>({
      medicalRecordId:record.id,medicineName:p.medicineName,
      strength:p.strength??null,dosageForm:p.dosageForm??null,
      dosage:p.dosage,route:p.route,frequency:p.frequency,durationDays:p.durationDays,
      quantity:p.quantity,unit:p.unit,instructions:p.instructions??null,position,
     })),
    });
   }
   await tx.medicalRecord.update({
    where:{id:record.id},
    data:{
     subjective:input.subjective,objective:input.objective,
     assessment:input.assessment,plan:input.plan,
     allergyStatus:input.allergyStatus,allergyDetails:input.allergyDetails,
     medicalHistory:input.medicalHistory,currentMedications:input.currentMedications,
     ...input.vitals,
     examinationTariffId:examTariff?.id??null,examinationNameSnapshot:examTariff?.name??null,examinationPriceSnapshot:examTariff?.amount??null,
     medicalDocumentPayload:visit.visitType==='MCU'&&input.mcu?{type:'MCU',...input.mcu}:visit.visitType==='HEALTH_CERTIFICATE'&&input.certificate?{type:'HEALTH_CERTIFICATE',...input.certificate}:Prisma.DbNull,
    },
   });
  }else{
   // Kompatibilitas dengan draft yang dibuat sebelum revisi ini.
   for(const [field,val] of [['S',record.subjective],['O',record.objective],['A',record.assessment],['P',record.plan]] as const){
    if(!val.trim())throw new AppError(`Catatan SOAP bagian ${field} wajib diisi sebelum menyelesaikan pemeriksaan.`,400);
   }
   if(record.diagnoses.length===0)throw new AppError('Setidaknya satu diagnosis harus dicatat.',400);
   if(record.diagnoses.filter(d=>d.isPrimary).length!==1)throw new AppError('Tentukan tepat satu diagnosis utama.',400);
  }

  const countPrescriptions=await tx.prescriptionItem.count({where:{medicalRecordId:record.id}});
  const completedAt=new Date();
  await tx.medicalRecord.update({
   where:{id:record.id},
   data:{status:'COMPLETED',completedAt,draftPayload:Prisma.DbNull},
  });
  await tx.visit.update({
   where:{id:visitId},
   data:{
    queueStatus:'EXAM_DONE',
    visitStatus:countPrescriptions>0?'AWAITING_PHARMACY':'AWAITING_PAYMENT',
    examFinishedAt:completedAt,
   },
  });
  if(countPrescriptions===0){
   // Pasien tanpa obat tetap dipanggil menuju satu loket Farmasi & Kasir.
   await tx.queueCallEvent.create({data:{visitId,queueNumber:visit.queueNumber,polyclinicName:'Farmasi dan Kasir',roomName:'Loket Farmasi dan Kasir',attempt:1}});
  }
  const next=await callNextTx(tx,doctorId,parseDate(clinicToday()));
  const finished=await tx.medicalRecord.findUniqueOrThrow({where:{id:record.id},include:recordInclude});
  return {
   record:recordView(finished),
   nextCalled:next?{id:next.id.toString(),queueNumber:next.queueNumber}:null,
   nextStage:countPrescriptions>0?'PHARMACY':'CASHIER',
  };
 });
}
export async function doctorRecords(doctorId:bigint){
 const rows=await prisma.medicalRecord.findMany({where:{doctorId,status:'COMPLETED'},include:{visit:{select:{visitNumber:true,queueNumber:true,visitDate:true,polyclinic:{select:{name:true}}}},patient:{select:{fullName:true,medicalRecordNumber:true}}},orderBy:{completedAt:'desc'},take:100});
 return rows.map(r=>({id:r.id.toString(),visitId:r.visitId.toString(),patient:r.patient.fullName,medicalRecordNumber:r.patient.medicalRecordNumber,visitNumber:r.visit.visitNumber,queueNumber:r.visit.queueNumber,date:r.visit.visitDate.toISOString().slice(0,10),polyclinic:r.visit.polyclinic.name,completedAt:r.completedAt}));
}
export async function patientHistory(doctorId:bigint,patientId:bigint){
 const allowed=await prisma.visit.findFirst({where:{doctorId,patientId,visitDate:parseDate(clinicToday()),queueStatus:{in:['IN_EXAM','EXAM_DONE']}},select:{id:true}});
 if(!allowed)throw new AppError('Riwayat hanya dapat dilihat untuk pasien yang sedang atau baru saja diperiksa oleh dokter ini.',403);
 const records=await prisma.medicalRecord.findMany({where:{patientId,status:'COMPLETED'},include:{...recordInclude,visit:{select:{visitDate:true,visitNumber:true}}},orderBy:{completedAt:'desc'},take:20});
 return records.map(r=>({...recordView(r),visitDate:r.visit.visitDate.toISOString().slice(0,10),visitNumber:r.visit.visitNumber}));
}
