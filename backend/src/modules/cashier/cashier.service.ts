import prisma from '../../config/database.ts';
import {Prisma} from '../../generated/prisma/client.ts';
import {AppError} from '../../utils/app-error.ts';
import {clinicToday,padNumber} from '../registration/registration.utils.ts';
import type {PayInput} from './cashier.validation.ts';

const invoiceInclude={items:{orderBy:{position:'asc' as const}},payment:{include:{cashier:{select:{fullName:true}}}}} as const;
const visitInclude={
 patient:{select:{fullName:true,medicalRecordNumber:true,gender:true,birthDate:true,birthPlace:true,address:true}},
 doctor:{select:{fullName:true}},
 polyclinic:{select:{name:true}},
 medicalRecord:{include:{procedures:{orderBy:{position:'asc' as const}},prescriptionItems:{select:{id:true}}}},
 pharmacyOrder:{include:{items:{include:{medicine:{select:{name:true,strength:true,unit:true}}}}}},
 invoice:{include:invoiceInclude},
} as const;
type InvoiceVisit=Prisma.VisitGetPayload<{include:typeof visitInclude}>;
type InvoiceRecord=NonNullable<InvoiceVisit['invoice']>;
type Line={category:string;description:string;quantity:number;unit:string;unitPrice:number;lineTotal:number};
const money=(value:number)=>Number.isSafeInteger(value)&&value>=0&&value<=1000000000;
const txOpts={isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted,maxWait:5000,timeout:15000} as const;

function invoiceView(invoice:InvoiceRecord){
 return {id:invoice.id.toString(),number:invoice.invoiceNumber,status:invoice.status,subtotal:invoice.subtotal,total:invoice.total,
  createdAt:invoice.createdAt.toISOString(),
  items:invoice.items.map(item=>({category:item.category,description:item.description,quantity:item.quantity,unit:item.unit,unitPrice:item.unitPrice,lineTotal:item.lineTotal})),
  payment:invoice.payment?{method:invoice.payment.method,amount:invoice.payment.amount,receivedAmount:invoice.payment.receivedAmount,
   changeAmount:invoice.payment.changeAmount,referenceNumber:invoice.payment.referenceNumber,paidAt:invoice.payment.paidAt.toISOString(),
   cashierName:invoice.payment.cashier.fullName}:null};
}
function readyForPayment(visit:InvoiceVisit){
 return visit.visitStatus==='AWAITING_PAYMENT' &&
  ((visit.medicalRecord?.prescriptionItems.length??0)===0 || visit.pharmacyOrder?.status==='READY');
}
function relevant(visit:InvoiceVisit){
 if(!visit.medicalRecord||visit.medicalRecord.status!=='COMPLETED')throw new AppError('Pemeriksaan Dokter belum selesai.',409);
 return visit;
}
function patientView(visit:InvoiceVisit){
 return {visitId:visit.id.toString(),visitNumber:visit.visitNumber,queueNumber:visit.queueNumber,
  visitDate:visit.visitDate.toISOString().slice(0,10),visitStatus:visit.visitStatus,payerType:visit.payerType,
  payerNumber:visit.payerNumber,insuranceName:visit.insuranceName,visitType:visit.visitType,serviceTariffName:visit.serviceTariffNameSnapshot,serviceIncludesConsultation:visit.serviceIncludesConsultation,
  patient:{name:visit.patient.fullName,rm:visit.patient.medicalRecordNumber},doctor:visit.doctor.fullName,polyclinic:visit.polyclinic.name,
  hasPrescription:(visit.medicalRecord?.prescriptionItems.length??0)>0,pharmacyStatus:visit.pharmacyOrder?.status??null,
  canPay:readyForPayment(visit),invoice:visit.invoice?invoiceView(visit.invoice):null};
}
function baseItems(visit:InvoiceVisit):Line[]{
 const result:Line[]=[];
  if(visit.adminTariffNameSnapshot&&visit.adminTariffAmountSnapshot!==null){
   result.push({category:'ADMINISTRATION',description:visit.adminTariffNameSnapshot,quantity:1,unit:'layanan',unitPrice:visit.adminTariffAmountSnapshot,lineTotal:visit.adminTariffAmountSnapshot});
  }
  if(visit.serviceTariffNameSnapshot&&visit.serviceTariffAmountSnapshot!==null){
   result.push({category:visit.visitType==='MCU'?'MCU':'CERTIFICATE',description:visit.serviceTariffNameSnapshot,quantity:1,unit:'layanan',unitPrice:visit.serviceTariffAmountSnapshot,lineTotal:visit.serviceTariffAmountSnapshot});
  }
  if(visit.medicalRecord?.examinationNameSnapshot&&visit.medicalRecord.examinationPriceSnapshot!==null){
   result.push({category:'CONSULTATION',description:visit.medicalRecord.examinationNameSnapshot,quantity:1,unit:'pemeriksaan',unitPrice:visit.medicalRecord.examinationPriceSnapshot,lineTotal:visit.medicalRecord.examinationPriceSnapshot});
  }
 for(const p of visit.medicalRecord?.procedures??[]){
  const amount=p.unitPriceSnapshot*p.quantity;
  result.push({category:'PROCEDURE',description:p.nameSnapshot,quantity:p.quantity,unit:'tindakan',unitPrice:p.unitPriceSnapshot,lineTotal:amount});
 }
 if(visit.pharmacyOrder?.status==='READY'||visit.pharmacyOrder?.status==='DISPENSED'){
  for(const item of visit.pharmacyOrder.items){
   if(!item.medicineId||item.dispenseQuantity<=0||!item.medicine)continue;
   const label=[item.medicine.name,item.medicine.strength].filter(Boolean).join(' ');
   result.push({category:'MEDICINE',description:label,quantity:item.dispenseQuantity,unit:item.medicine.unit,
    unitPrice:item.unitPriceSnapshot,lineTotal:item.unitPriceSnapshot*item.dispenseQuantity});
  }
 }
 return result;
}
async function findVisit(tx:Prisma.TransactionClient|typeof prisma,id:bigint){
 const visit=await tx.visit.findUnique({where:{id},include:visitInclude});
 if(!visit)throw new AppError('Kunjungan tidak ditemukan.',404);
 return relevant(visit);
}
export async function tariffs(){
 const rows=await prisma.tariff.findMany({where:{isActive:true,category:{in:['ADMINISTRATION','CONSULTATION']}},orderBy:[{category:'asc'},{name:'asc'}]});
 return rows.map(row=>({id:row.id.toString(),category:row.category,name:row.name,amount:row.amount,code:row.code}));
}
export async function listInvoices(){
 const rows=await prisma.visit.findMany({
  where:{visitStatus:{in:['AWAITING_PHARMACY','AWAITING_PAYMENT','PAID','COMPLETED']},medicalRecord:{status:'COMPLETED'}},
  include:visitInclude,orderBy:[{visitDate:'desc'},{id:'desc'}],take:200,
 });
 return rows.map(v=>({ ...patientView(v),baseTotal:baseItems(v).reduce((sum,item)=>sum+item.lineTotal,0)}));
}
export async function invoiceDetail(id:bigint){
 const visit=await findVisit(prisma,id);
 return {...patientView(visit),baseItems:visit.invoice?[]:baseItems(visit),tariffOptions:[],
  outsideItems:visit.pharmacyOrder?.items.filter(x=>x.outsideQuantity.toNumber()>0).length??0};
}
export async function listPayments(){
 const payments=await prisma.cashierPayment.findMany({
  include:{invoice:{include:{visit:{include:{patient:{select:{fullName:true,medicalRecordNumber:true}}}}}},cashier:{select:{fullName:true}}},
  orderBy:{paidAt:'desc'},take:200,
 });
 return payments.map(p=>({visitId:p.invoice.visitId.toString(),visitNumber:p.invoice.visit.visitNumber,queueNumber:p.invoice.visit.queueNumber,
  patientName:p.invoice.visit.patient.fullName,rm:p.invoice.visit.patient.medicalRecordNumber,
  invoiceNumber:p.invoice.invoiceNumber,total:p.amount,method:p.method,paidAt:p.paidAt.toISOString(),cashierName:p.cashier.fullName}));
}
function dayRange(){
 const today=clinicToday();const start=new Date(`${today}T00:00:00+07:00`);
 return {gte:start,lt:new Date(start.getTime()+86400000)};
}
export async function summary(){
 const [waiting,pharmacyWaiting,paidToday,totals]=await Promise.all([
  prisma.visit.count({where:{visitStatus:'AWAITING_PAYMENT',medicalRecord:{status:'COMPLETED'}}}),
  prisma.visit.count({where:{visitStatus:'AWAITING_PHARMACY',medicalRecord:{status:'COMPLETED'}}}),
  prisma.cashierPayment.count({where:{paidAt:dayRange()}}),
  prisma.cashierPayment.aggregate({where:{paidAt:dayRange()},_sum:{amount:true}}),
 ]);
 return {waiting,pharmacyWaiting,paidToday,revenueToday:totals._sum.amount??0};
}
export async function pay(visitId:bigint,input:PayInput,cashierId:bigint){
 await prisma.$transaction(async tx=>{
  // Lock kunjungan terlebih dahulu: hanya satu kasir yang dapat membayar satu kunjungan.
  await tx.$queryRaw`SELECT id FROM visits WHERE id=${visitId} FOR UPDATE`;
  const visit=await findVisit(tx,visitId);
  if(visit.invoice||visit.visitStatus==='PAID'||visit.visitStatus==='COMPLETED')throw new AppError('Kunjungan sudah dibayar. Silakan buka kuitansi.',409);
  if(!readyForPayment(visit))throw new AppError('Tagihan belum dapat dibayar. Tunggu pemeriksaan atau penyiapan Farmasi selesai.',409);
  if(visit.payerType!=='SELF')throw new AppError('Pembayaran BPJS/asuransi belum terintegrasi. Jangan tarik pembayaran penuh sebelum manfaat dan tanggungan pasien terverifikasi.',409);
  // Kasir tidak boleh memilih atau mengubah harga. Semua komponen berasal dari snapshot layanan.
  if(!visit.adminTariffNameSnapshot||visit.adminTariffAmountSnapshot===null)throw new AppError('Tarif administrasi belum tersimpan pada kunjungan. Koreksi data kunjungan sebelum pembayaran.',409);
  if(!visit.serviceIncludesConsultation&&(!visit.medicalRecord?.examinationNameSnapshot||visit.medicalRecord.examinationPriceSnapshot===null))throw new AppError('Tarif pemeriksaan Dokter belum tersimpan. Tagihan belum dapat diproses.',409);
  if(['MCU','HEALTH_CERTIFICATE'].includes(visit.visitType)&&(!visit.serviceTariffNameSnapshot||visit.serviceTariffAmountSnapshot===null))throw new AppError('Tarif MCU/Surat Sehat belum tersimpan.',409);
  const items=baseItems(visit);
  const total=items.reduce((sum,line)=>sum+line.lineTotal,0);
  if(!items.every(x=>money(x.unitPrice)&&money(x.lineTotal)&&x.quantity>0)||!money(total))throw new AppError('Nilai tagihan tidak valid atau melebihi batas sistem.',409);
  if(total!==input.expectedTotal)throw new AppError('Rincian biaya berubah. Muat ulang halaman dan periksa kembali sebelum membayar.',409);
  if(total===0&&input.method!=='NO_CHARGE')throw new AppError('Total nol harus diselesaikan sebagai Tanpa Tagihan.',400);
  if(total>0&&input.method==='NO_CHARGE')throw new AppError('Metode Tanpa Tagihan hanya untuk total nol.',400);
  if(input.method==='CASH'&&input.receivedAmount<total)throw new AppError('Uang diterima kurang dari total tagihan.',400);
  if(input.method==='NO_CHARGE'&&input.receivedAmount!==0)throw new AppError('Tidak ada uang diterima untuk tagihan nol.',400);
  // QRIS sengaja belum diaktifkan; metode selain tunai tidak dapat dimanipulasi lewat API.
  const invoice=await tx.cashierInvoice.create({data:{visitId,subtotal:total,total,status:'PAID',items:{create:items.map((item,index)=>({...item,position:index}))}}});
  await tx.cashierInvoice.update({where:{id:invoice.id},data:{invoiceNumber:`INV-${clinicToday().replace(/-/g,'')}-${padNumber(invoice.id)}`}});
  await tx.cashierPayment.create({data:{invoiceId:invoice.id,cashierId,method:input.method,
   amount:total,receivedAmount:input.receivedAmount,changeAmount:input.method==='CASH'?input.receivedAmount-total:0,
   referenceNumber:input.referenceNumber?.trim()||null,payerConfirmed:input.payerConfirmed}});
  // Tidak ada pemanggilan ulang oleh kasir. Resep READY => PAID; tanpa resep langsung COMPLETED.
  const hasPrescription=(visit.medicalRecord?.prescriptionItems.length??0)>0;
  await tx.visit.update({where:{id:visitId},data:{visitStatus:hasPrescription?'PAID':'COMPLETED'}});
 },txOpts);
 return receiptDetail(visitId);
}
export async function receiptDetail(visitId:bigint){
 const visit=await findVisit(prisma,visitId);
 if(!visit.invoice?.payment)throw new AppError('Kuitansi hanya tersedia setelah pembayaran tercatat.',404);
 return patientView(visit);
}

// Dokumen medis dibaca Kasir hanya untuk pencetakan setelah pembayaran.
// Dokter tetap penanggung jawab isi, tidak tersedia endpoint untuk menyuntingnya dari Kasir.
export async function printableMedicalDocument(visitId:bigint){
 const visit=await prisma.visit.findUnique({where:{id:visitId},include:{
  patient:{select:{fullName:true,medicalRecordNumber:true,birthDate:true,birthPlace:true,gender:true,address:true}},
  doctor:{select:{fullName:true}},
  medicalRecord:{select:{status:true,medicalDocumentPayload:true,completedAt:true,
   systolicBloodPressure:true,diastolicBloodPressure:true,pulseBpm:true,respiratoryRate:true,temperatureCelsius:true,weightKg:true,heightCm:true}},
  invoice:{include:{payment:{select:{paidAt:true}}}},
 }});
 if(!visit||!['MCU','HEALTH_CERTIFICATE'].includes(visit.visitType))throw new AppError('Dokumen medis kunjungan tidak ditemukan.',404);
 if(visit.medicalRecord?.status!=='COMPLETED'||!visit.medicalRecord.medicalDocumentPayload)throw new AppError('Dokumen belum disahkan Dokter.',409);
 if(visit.invoice?.status!=='PAID'||!visit.invoice.payment)throw new AppError('Dokumen final baru dapat dicetak setelah pembayaran lunas.',409);
 const examinationDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(visit.medicalRecord.completedAt??visit.visitDate);
 return {visitId:visit.id.toString(),visitNumber:visit.visitNumber,visitType:visit.visitType,date:examinationDate,
   city:'Bandung',clinicName:'Klinik Medika Utama',clinicAddress:'Jl. Kopo Sayati',
   documentNumber:`${visit.visitType==='MCU'?'MCU':'SKS'}/${examinationDate.slice(0,4)}/${visit.visitNumber??visit.id.toString()}`,
   purpose:visit.visitPurpose,doctorName:visit.doctor.fullName,
   patient:{...visit.patient,birthDate:visit.patient.birthDate?.toISOString().slice(0,10)??null},
   vitals:{systolicBloodPressure:visit.medicalRecord.systolicBloodPressure,diastolicBloodPressure:visit.medicalRecord.diastolicBloodPressure,
     pulseBpm:visit.medicalRecord.pulseBpm,respiratoryRate:visit.medicalRecord.respiratoryRate,
     temperatureCelsius:visit.medicalRecord.temperatureCelsius?.toNumber()??null,weightKg:visit.medicalRecord.weightKg?.toNumber()??null,heightCm:visit.medicalRecord.heightCm?.toNumber()??null},
   document:visit.medicalRecord.medicalDocumentPayload};
}
