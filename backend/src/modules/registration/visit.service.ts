import prisma from '../../config/database.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { AppError } from '../../utils/app-error.ts';
import type { VisitInput } from './visit.validation.ts';
import { clinicToday,padNumber,parseDate } from './registration.utils.ts';
import { callNextTx } from './doctor-queue.service.ts';
const include={
 patient:{select:{id:true,medicalRecordNumber:true,fullName:true,birthDate:true,gender:true}},
 doctor:{select:{id:true,fullName:true}},polyclinic:{select:{id:true,code:true,name:true}},
 room:{select:{id:true,name:true}},doctorSchedule:{select:{id:true,dayOfWeek:true,startTime:true,endTime:true}},
} as const;
type VisitRow=Prisma.VisitGetPayload<{include:typeof include}>;
export function serializeVisit(v:VisitRow){return {...v,serviceTariffId: v.serviceTariffId?.toString() ?? null,
cancelledById: v.cancelledById?.toString() ?? null,id:v.id.toString(),patientId:v.patientId.toString(),doctorId:v.doctorId.toString(),doctorScheduleId:v.doctorScheduleId.toString(),polyclinicId:v.polyclinicId.toString(),roomId:v.roomId.toString(),registrarId:v.registrarId.toString(),visitDate:v.visitDate.toISOString().slice(0,10),patient:{...v.patient,id:v.patient.id.toString(),birthDate:v.patient.birthDate?.toISOString().slice(0,10)||null},doctor:{...v.doctor,id:v.doctor.id.toString()},polyclinic:{...v.polyclinic,id:v.polyclinic.id.toString()},room:{...v.room,id:v.room.id.toString()},doctorSchedule:{...v.doctorSchedule,id:v.doctorSchedule.id.toString()}};}
function prefix(name:string):string{
  const basic=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z ]/g,' ').trim().replace(/^Poli\s+/i,'');
  return basic[0]?.toUpperCase()||'A';
}
export async function availableSchedules(dateText:string){
 const date=parseDate(dateText),dayOfWeek=((date.getUTCDay()+6)%7)+1;
 const rows=await prisma.doctorSchedule.findMany({where:{dayOfWeek,isActive:true,doctor:{isActive:true,role:{name:'DOCTOR'}},polyclinic:{isActive:true},room:{isActive:true,roomType:'EXAMINATION'}},include:{doctor:{select:{id:true,fullName:true}},polyclinic:{select:{id:true,name:true}},room:{select:{id:true,name:true}}},orderBy:{startTime:'asc'}});
 return rows.map(r=>({id:r.id.toString(),dayOfWeek:r.dayOfWeek,startTime:r.startTime,endTime:r.endTime,doctor:{...r.doctor,id:r.doctor.id.toString()},polyclinic:{...r.polyclinic,id:r.polyclinic.id.toString()},room:{...r.room,id:r.room.id.toString()}}));
}
export async function listVisits(dateText:string,polyclinicId?:string,doctorId?:string){
 const date=parseDate(dateText);
 const rows=await prisma.visit.findMany({where:{visitDate:date,...(polyclinicId?{polyclinicId:BigInt(polyclinicId)}:{}),...(doctorId?{doctorId:BigInt(doctorId)}:{})},include,orderBy:{createdAt:'asc'}});
 return rows.map(serializeVisit);
}
export async function getVisit(id:bigint){const v=await prisma.visit.findUnique({where:{id},include});if(!v)throw new AppError('Kunjungan tidak ditemukan.',404);return serializeVisit(v);}
export async function overview(dateText:string){
 const date=parseDate(dateText);
 const grouped=await prisma.visit.groupBy({by:['queueStatus'],where:{visitDate:date},_count:{_all:true}});
 const totals=Object.fromEntries(grouped.map(r=>[r.queueStatus,r._count._all])) as Record<string,number>;
 const count=(key:string)=>totals[key]||0;
 const total=Object.values(totals).reduce((a,b)=>a+b,0)-count('CANCELLED');
 const doctorsReady=await prisma.doctorQueueControl.count({where:{isReady:true,isPaused:false,readyDate:date}});
 return {date:dateText,total,waiting:count('WAITING')+count('SKIPPED'),called:count('CALLED'),inExam:count('IN_EXAM'),examDone:count('EXAM_DONE'),skipped:count('SKIPPED'),doctorsReady};
}
export async function createVisit(input:VisitInput,registrarId:bigint){
 const today=clinicToday(),date=parseDate(today);
 for(let attempt=0;attempt<4;attempt++){
 try{return await prisma.$transaction(async tx=>{
  const patientId=BigInt(input.patientId),scheduleId=BigInt(input.scheduleId);
  const patient=await tx.patient.findUnique({where:{id:patientId},select:{id:true}});
  if(!patient)throw new AppError('Data pasien tidak ditemukan.',404);
  const s=await tx.doctorSchedule.findUnique({where:{id:scheduleId},include:{doctor:{select:{isActive:true,role:{select:{name:true}}}},polyclinic:{select:{name:true,isActive:true}},room:{select:{isActive:true,roomType:true}}}});
  if(!s||!s.isActive||!s.doctor.isActive||s.doctor.role.name!=='DOCTOR'||!s.polyclinic.isActive||!s.room.isActive||s.room.roomType!=='EXAMINATION')throw new AppError('Jadwal dokter tidak tersedia.',400);
  const day=((date.getUTCDay()+6)%7)+1;
  if(s.dayOfWeek!==day)throw new AppError('Jadwal dokter tidak sesuai hari ini.',400);
  const duplicate=await tx.visit.findFirst({where:{patientId,doctorScheduleId:scheduleId,visitDate:date,queueStatus:{in:['WAITING','CALLED','IN_EXAM','SKIPPED']}},select:{id:true}});
  if(duplicate)throw new AppError('Pasien sudah memiliki antrean aktif pada jadwal yang sama hari ini.',409);
  const admin=await tx.tariff.findFirst({where:{category:'ADMINISTRATION',isDefault:true,isActive:true,OR:[{applicableVisitType:null},{applicableVisitType:input.visitType}]},orderBy:{applicableVisitType:'desc'}});
  if(!admin)throw new AppError('Tarif administrasi default belum diatur pada Master Tarif.',409);
  const serviceCategory=input.visitType==='MCU'?'MCU':input.visitType==='HEALTH_CERTIFICATE'?'CERTIFICATE':null;
  let service=null as Awaited<ReturnType<typeof tx.tariff.findFirst>>;
  if(serviceCategory){
   service=input.serviceTariffId?await tx.tariff.findFirst({where:{id:BigInt(input.serviceTariffId),category:serviceCategory,isActive:true}}):await tx.tariff.findFirst({where:{category:serviceCategory,isActive:true}});
   if(!service)throw new AppError('Tarif layanan MCU/Surat Sehat belum tersedia.',409);
  }
  const p=prefix(s.polyclinic.name);
  const counter=await tx.queueDailyCounter.upsert({where:{date_prefix:{date,prefix:p}},create:{date,prefix:p,currentNumber:1},update:{currentNumber:{increment:1}}});
  const queueNumber=`${p}-${counter.currentNumber.toString().padStart(3,'0')}`;
  const row=await tx.visit.create({data:{patientId,doctorScheduleId:scheduleId,doctorId:s.doctorId,polyclinicId:s.polyclinicId,roomId:s.roomId,registrarId,visitDate:date,queueNumber,complaint:input.complaint.trim()||input.visitPurpose?.trim()||'Pemeriksaan',
   visitType:input.visitType,visitPurpose:input.visitPurpose||null,serviceTariffId:service?.id??null,
   serviceTariffNameSnapshot:service?.name??null,serviceTariffAmountSnapshot:service?.amount??null,
   serviceIncludesConsultation:service?.includesConsultation??false,
   adminTariffNameSnapshot:admin.name,adminTariffAmountSnapshot:admin.amount,
   payerType:input.payerType,payerNumber:input.payerType==='SELF'?null:input.payerNumber?.trim()||null,insuranceName:input.payerType==='INSURANCE'?input.insuranceName?.trim()||null:null},include});
  const numbered=await tx.visit.update({where:{id:row.id},data:{visitNumber:padNumber(row.id)},include});
  await callNextTx(tx,s.doctorId,date);
  const current=await tx.visit.findUniqueOrThrow({where:{id:numbered.id},include});
  return serializeVisit(current);
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,maxWait:8000,timeout:15000});}
 catch(error){
  if(error instanceof Prisma.PrismaClientKnownRequestError&&['P2034','P2002'].includes(error.code)){if(attempt<3)continue;throw new AppError('Antrean sedang diproses petugas lain. Ulangi penyimpanan.',409);}
  throw error;
 }
 }
 throw new AppError('Tidak dapat membuat antrean.',409);
}

// Koreksi hanya sebelum pemeriksaan; identitas antrean tetap. Pembatalan adalah soft cancel.
export async function modifyVisit(id:bigint,registrarId:bigint,input:Pick<VisitInput,'visitType'|'visitPurpose'|'complaint'|'serviceTariffId'>){
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM visits WHERE id=${id} FOR UPDATE`;
  const v=await tx.visit.findUnique({where:{id}});
  if(!v)throw new AppError('Kunjungan tidak ditemukan.',404);
  if(v.visitDate.getTime()!==parseDate(clinicToday()).getTime()||!['WAITING','SKIPPED'].includes(v.queueStatus)||v.visitStatus!=='REGISTERED')throw new AppError('Kunjungan hanya dapat diubah sebelum dipanggil dan diperiksa. Jika sudah dipanggil, koordinasikan dengan dokter.',409);
  const admin=await tx.tariff.findFirst({where:{category:'ADMINISTRATION',isDefault:true,isActive:true,OR:[{applicableVisitType:null},{applicableVisitType:input.visitType}]},orderBy:{applicableVisitType:'desc'}});
  if(!admin)throw new AppError('Tarif administrasi default belum tersedia.',409);
  const cat=input.visitType==='MCU'?'MCU':input.visitType==='HEALTH_CERTIFICATE'?'CERTIFICATE':null;
  const tariff=cat?await tx.tariff.findFirst({where:{category:cat,isActive:true,...(input.serviceTariffId?{id:BigInt(input.serviceTariffId)}:{})}}):null;
  if(cat&&!tariff)throw new AppError('Tarif layanan tidak tersedia.',409);
  const updated=await tx.visit.update({where:{id},data:{visitType:input.visitType,visitPurpose:input.visitPurpose||null,complaint:input.complaint||input.visitPurpose||'Pemeriksaan',
   serviceTariffId:tariff?.id??null,serviceTariffNameSnapshot:tariff?.name??null,serviceTariffAmountSnapshot:tariff?.amount??null,
   serviceIncludesConsultation:tariff?.includesConsultation??false,
   adminTariffNameSnapshot:admin.name,adminTariffAmountSnapshot:admin.amount},include});
  return serializeVisit(updated);
 });
}
export async function cancelVisit(id:bigint,registrarId:bigint,reason:string){
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM visits WHERE id=${id} FOR UPDATE`;
  const visit=await tx.visit.findUnique({where:{id}});
  if(!visit)throw new AppError('Kunjungan tidak ditemukan.',404);
  if(visit.visitDate.getTime()!==parseDate(clinicToday()).getTime()||!['WAITING','SKIPPED'].includes(visit.queueStatus)||visit.visitStatus!=='REGISTERED')throw new AppError('Hanya pendaftaran yang belum dipanggil dan belum diperiksa dapat dibatalkan.',409);
  const updated=await tx.visit.update({where:{id},data:{queueStatus:'CANCELLED',visitStatus:'CANCELLED',cancelledAt:new Date(),cancelledById:registrarId,cancellationReason:reason},include});
  return serializeVisit(updated);
 });
}

export async function serviceTariffs(){
 const rows=await prisma.tariff.findMany({where:{isActive:true,category:{in:['MCU','CERTIFICATE']}},orderBy:[{category:'asc'},{name:'asc'}]});
 return rows.map(row=>({id:row.id.toString(),name:row.name,category:row.category,amount:row.amount,includesConsultation:row.includesConsultation}));
}
