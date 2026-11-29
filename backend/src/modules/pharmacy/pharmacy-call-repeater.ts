import prisma from '../../config/database.ts';
import {parseDate,clinicToday} from '../registration/registration.utils.ts';

/**
 * Panggilan loket Farmasi & Kasir: pertama saat markReady; dua pengulangan
 * otomatis dengan jarak minimum sembilan detik. Tidak ada panggilan Kasir.
 * Riwayat event tersimpan di database, sehingga refresh halaman tidak mengulang
 * panggilan pertama dan restart backend tetap melanjutkan hitungan.
 */
export async function repeatPharmacyCalls() {
  const today=parseDate(clinicToday());
  const ready=await prisma.pharmacyOrder.findMany({
    where:{status:'READY',visit:{visitDate:today,visitStatus:'AWAITING_PAYMENT'}},
    select:{visitId:true,readyAt:true},take:150,
  });
  for(const order of ready){
    if(!order.readyAt)continue;
    try {
      await prisma.$transaction(async tx=>{
        // Serialisasi per kunjungan mencegah dua timer menambah event bersamaan.
        await tx.$queryRaw`SELECT id FROM visits WHERE id=${order.visitId} FOR UPDATE`;
        const visit=await tx.visit.findUnique({where:{id:order.visitId},select:{queueNumber:true,visitStatus:true,visitDate:true}});
        const current=await tx.pharmacyOrder.findUnique({where:{visitId:order.visitId},select:{status:true,readyAt:true}});
        if(!visit||visit.visitStatus!=='AWAITING_PAYMENT'||visit.visitDate.getTime()!==today.getTime()||current?.status!=='READY'||!current.readyAt)return;
        const recent=await tx.queueCallEvent.findMany({
          // Beberapa konfigurasi MySQL membulatkan now() ke detik penuh;
          // beri toleransi 2 detik agar event pertama tidak hilang saat dibandingkan dengan readyAt.
          where:{visitId:order.visitId,polyclinicName:'Farmasi dan Kasir',createdAt:{gte:new Date(current.readyAt.getTime()-2000)}},
          select:{id:true,attempt:true,createdAt:true},orderBy:{id:'desc'},take:3,
        });
        // Panggilan ke-1 harus berasal dari aksi Apoteker, bukan dibuat timer.
        if(recent.length===0||recent.length>=3)return;
        const last=recent[0];
        if(last.attempt>=3||Date.now()-last.createdAt.getTime()<9000)return;
        await tx.queueCallEvent.create({data:{
          visitId:order.visitId,queueNumber:visit.queueNumber,
          polyclinicName:'Farmasi dan Kasir',roomName:'Loket Farmasi dan Kasir',
          attempt:last.attempt+1,
        }});
      },{maxWait:3000,timeout:7000});
    }catch(error){
      // Satu kunjungan gagal tidak boleh menghentikan seluruh layar antrean.
      console.error(`Pengulangan panggilan Farmasi untuk kunjungan ${order.visitId} gagal:`,error);
    }
  }
  // Pemeriksaan tanpa resep: panggilan pertama dibuat Dokter saat finalisasi.
  const withoutMedicine=await prisma.visit.findMany({
    where:{visitDate:today,visitStatus:'AWAITING_PAYMENT',medicalRecord:{status:'COMPLETED',prescriptionItems:{none:{}}}},
    select:{id:true,queueNumber:true},take:150,
  });
  for(const visit of withoutMedicine){
    try{
      await prisma.$transaction(async tx=>{
        await tx.$queryRaw`SELECT id FROM visits WHERE id=${visit.id} FOR UPDATE`;
        const lockedVisit=await tx.visit.findUnique({where:{id:visit.id},select:{visitStatus:true}});
        if(lockedVisit?.visitStatus!=='AWAITING_PAYMENT')return;
        const recent=await tx.queueCallEvent.findMany({where:{visitId:visit.id,polyclinicName:'Farmasi dan Kasir'},orderBy:{id:'desc'},take:3,select:{id:true,attempt:true,createdAt:true}});
        if(recent.length===0||recent.length>=3||recent[0].attempt>=3||Date.now()-recent[0].createdAt.getTime()<9000)return;
        await tx.queueCallEvent.create({data:{visitId:visit.id,queueNumber:visit.queueNumber,polyclinicName:'Farmasi dan Kasir',roomName:'Loket Farmasi dan Kasir',attempt:recent[0].attempt+1}});
      },{maxWait:3000,timeout:7000});
    }catch(error){console.error(`Panggilan Kasir tanpa obat untuk kunjungan ${visit.id} gagal:`,error);}
  }

}
