import prisma from '../../config/database.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { AppError } from '../../utils/app-error.ts';
import { clinicToday,parseDate } from './registration.utils.ts';
import {serializeVisit} from './visit.service.ts';
const include={
 patient:{select:{id:true,medicalRecordNumber:true,fullName:true,birthDate:true,gender:true}},
 doctor:{select:{id:true,fullName:true}},polyclinic:{select:{id:true,code:true,name:true}},
 room:{select:{id:true,name:true}},doctorSchedule:{select:{id:true,dayOfWeek:true,startTime:true,endTime:true}}
} as const;
// Pemanggilan hanya untuk dokter terkait, 1 pasien aktif dalam satu waktu.
export async function callNextTx(tx:Prisma.TransactionClient,doctorId:bigint,date:Date){
 const control=await tx.doctorQueueControl.findUnique({where:{doctorId}});
 if(!control?.isReady||control.isPaused||control.readyDate?.getTime()!==date.getTime())return null;
 const active=await tx.visit.findFirst({where:{doctorId,visitDate:date,queueStatus:{in:['CALLED','IN_EXAM']}},select:{id:true}});
 if(active)return null;
 const waiting=await tx.visit.findFirst({where:{doctorId,visitDate:date,queueStatus:'WAITING'},orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true}});
 if(!waiting)return null;
 const called=await tx.visit.update({where:{id:waiting.id},data:{queueStatus:'CALLED',callAttempts:1,calledAt:new Date()},include});
 await tx.queueCallEvent.create({data:{visitId:called.id,queueNumber:called.queueNumber,polyclinicName:called.polyclinic.name,roomName:called.room.name,attempt:1}});
 return called;
}
export async function locked<T>(doctorId:bigint,work:(tx:Prisma.TransactionClient)=>Promise<T>){
 for(let attempt=0;attempt<3;attempt++){
  try{return await prisma.$transaction(async tx=>{
   // Mengunci baris user dokter agar perubahan antrean dari browser berbeda tetap berurutan.
   await tx.$queryRaw`SELECT id FROM users WHERE id = ${doctorId} FOR UPDATE`;
   return work(tx);
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,maxWait:5000,timeout:10000});}
  catch(error){if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2034'&&attempt<2)continue;throw error;}
 }
 throw new AppError('Antrean sedang sibuk. Coba lagi.',409);
}
async function owned(tx:Prisma.TransactionClient,id:bigint,doctorId:bigint){
 const row=await tx.visit.findUnique({where:{id}});
 if(!row||row.doctorId!==doctorId)throw new AppError('Antrean tidak ditemukan untuk dokter ini.',404);
 if(row.visitDate.toISOString().slice(0,10)!==clinicToday())throw new AppError('Hanya antrean hari ini yang dapat diproses.',400);
 return row;
}
export async function overview(doctorId:bigint){
 const date=parseDate(clinicToday());
 const [control,rows]=await Promise.all([
  prisma.doctorQueueControl.findUnique({where:{doctorId}}),
  prisma.visit.findMany({where:{doctorId,visitDate:date},include,orderBy:[{createdAt:'asc'},{id:'asc'}]})
 ]);
 const todayReady=control?.readyDate?.getTime()===date.getTime();
 return {control:{isReady:!!control?.isReady&&todayReady,isPaused:!!control?.isPaused&&todayReady},visits:rows.map(serializeVisit)};
}
export async function setReady(doctorId:bigint,isReady:boolean){return locked(doctorId,async tx=>{
 const control=await tx.doctorQueueControl.upsert({where:{doctorId},create:{doctorId,isReady,isPaused:false,readyDate:parseDate(clinicToday())},update:{isReady,isPaused:isReady?false:true,readyDate:parseDate(clinicToday())}});
 if(isReady)await callNextTx(tx,doctorId,parseDate(clinicToday()));
 return {isReady:control.isReady,isPaused:control.isPaused};
});}
export async function setPaused(doctorId:bigint,isPaused:boolean){return locked(doctorId,async tx=>{
 const prev=await tx.doctorQueueControl.findUnique({where:{doctorId}});
 if(!prev?.isReady||prev.readyDate?.getTime()!==parseDate(clinicToday()).getTime())throw new AppError('Dokter harus menyatakan siap terlebih dahulu.',400);
 const control=await tx.doctorQueueControl.update({where:{doctorId},data:{isPaused}});
 if(!isPaused)await callNextTx(tx,doctorId,parseDate(clinicToday()));
 return {isReady:control.isReady,isPaused:control.isPaused};
});}
export async function callNext(doctorId:bigint){return locked(doctorId,async tx=>{
 const v=await callNextTx(tx,doctorId,parseDate(clinicToday()));
 return v?serializeVisit(v):null;
});}
export async function startExamination(doctorId:bigint,id:bigint){return locked(doctorId,async tx=>{
 const visit=await owned(tx,id,doctorId);
 if(visit.queueStatus!=='CALLED')throw new AppError('Hanya pasien dipanggil yang dapat memulai pemeriksaan.',409);
 const updated=await tx.visit.update({where:{id},data:{queueStatus:'IN_EXAM',visitStatus:'EXAMINING',examStartedAt:new Date()},include});
 return serializeVisit(updated);
});}
export async function repeatCall(doctorId:bigint,id:bigint){return locked(doctorId,async tx=>{
 const visit=await owned(tx,id,doctorId);
 if(visit.queueStatus!=='CALLED')throw new AppError('Pasien tidak sedang dipanggil.',409);
 if(visit.callAttempts>=3)throw new AppError('Batas tiga kali pemanggilan tercapai. Lewati pasien atau mulai pemeriksaan.',409);
 const control = await tx.doctorQueueControl.findUnique({
  where: { doctorId },
});

const today = parseDate(clinicToday());

if (
  !control?.isReady ||
  control.isPaused ||
  control.readyDate?.getTime() !== today.getTime()
) {
  throw new AppError(
    'Pelayanan dokter belum siap atau sedang dijeda.',
    409
  );
}

const REPEAT_DELAY_MS = 9000;

if (
  !visit.calledAt ||
  Date.now() - visit.calledAt.getTime() < REPEAT_DELAY_MS
) {
  throw new AppError(
    'Panggilan berikutnya dapat dilakukan setelah 9 detik.',
    409
  );
}
 const updated=await tx.visit.update({where:{id},data:{callAttempts:{increment:1},calledAt:new Date()},include});
 await tx.queueCallEvent.create({data:{visitId:updated.id,queueNumber:updated.queueNumber,polyclinicName:updated.polyclinic.name,roomName:updated.room.name,attempt:updated.callAttempts}});
 return serializeVisit(updated);
});}
export async function skip(doctorId:bigint,id:bigint){return locked(doctorId,async tx=>{
 const visit=await owned(tx,id,doctorId);
 if(visit.queueStatus!=='CALLED'||visit.callAttempts<3)throw new AppError('Pasien dapat dilewati setelah tiga kali pemanggilan.',409);
 const row=await tx.visit.update({where:{id},data:{queueStatus:'SKIPPED'},include});
 await callNextTx(tx,doctorId,parseDate(clinicToday()));
 return serializeVisit(row);
});}
export async function retry(doctorId:bigint,id:bigint){return locked(doctorId,async tx=>{
 const visit=await owned(tx,id,doctorId);
 if(visit.queueStatus!=='SKIPPED')throw new AppError('Hanya pasien terlewati yang dapat dimasukkan kembali ke antrean.',409);
 const row=await tx.visit.update({where:{id},data:{queueStatus:'WAITING',callAttempts:0,calledAt:null},include});
 await callNextTx(tx,doctorId,parseDate(clinicToday()));
 return serializeVisit(row);
});}
