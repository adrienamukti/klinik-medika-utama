import prisma from '../../config/database.ts';
import {Prisma} from '../../generated/prisma/client.ts';
import {AppError} from '../../utils/app-error.ts';
import {clinicToday,padNumber} from '../registration/registration.utils.ts';
import type {CreateMedicineInput,MedicineInput,VerifyInput,ReadyInput} from './pharmacy.validation.ts';

const medicineView=(m:{id:bigint;code:string|null;name:string;strength:string|null;dosageForm:string;unit:string;packageDescription:string|null;stockQty:number;reservedQty:number;unitPrice:number;isActive:boolean})=>({
 id:m.id.toString(),code:m.code,name:m.name,strength:m.strength,dosageForm:m.dosageForm,unit:m.unit,packageDescription:m.packageDescription,
 stockQty:m.stockQty,reservedQty:m.reservedQty,availableQty:m.stockQty-m.reservedQty,unitPrice:m.unitPrice,isActive:m.isActive,
});
const normalized=(value:string|null|undefined)=>(value??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('id-ID');
const titleName=(raw:string)=>raw.trim().replace(/\s+/g,' ').split(' ').map(word=>/[a-z].*[A-Z]/.test(word)||/^[A-Z0-9]{2,4}$/.test(word)?word:word.charAt(0).toLocaleUpperCase('id-ID')+word.slice(1)).join(' ');
const rowSelect={id:true,code:true,name:true,strength:true,dosageForm:true,unit:true,packageDescription:true,stockQty:true,reservedQty:true,unitPrice:true,isActive:true} as const;
const orderInclude={
 items:{include:{medicine:{select:rowSelect},prescriptionItem:true},orderBy:{id:'asc' as const}},
} as const;
const prescriptionSelect={id:true,medicineName:true,strength:true,dosageForm:true,dosage:true,route:true,frequency:true,durationDays:true,quantity:true,unit:true,instructions:true,position:true} as const;
const visitInclude={
 patient:{select:{id:true,fullName:true,medicalRecordNumber:true,birthDate:true}},
 doctor:{select:{id:true,fullName:true}},
 medicalRecord:{include:{prescriptionItems:{select:prescriptionSelect,orderBy:{position:'asc' as const}}}},
 pharmacyOrder:{include:orderInclude},
} as const;
type VisitDetails=Prisma.VisitGetPayload<{include:typeof visitInclude}>;
function orderView(visit:VisitDetails){
 const order=visit.pharmacyOrder;
 const itemsByRx=new Map(order?.items.map(i=>[i.prescriptionItemId.toString(),i] as const)??[]);
 return {visitId:visit.id.toString(),visitNumber:visit.visitNumber,queueNumber:visit.queueNumber,visitStatus:visit.visitStatus,visitDate:visit.visitDate.toISOString().slice(0,10),
   patient:{id:visit.patient.id.toString(),fullName:visit.patient.fullName,medicalRecordNumber:visit.patient.medicalRecordNumber},
   doctor:{id:visit.doctor.id.toString(),fullName:visit.doctor.fullName},
   allergyStatus:visit.medicalRecord?.allergyStatus??'UNKNOWN',allergyDetails:visit.medicalRecord?.allergyDetails??null,currentMedications:visit.medicalRecord?.currentMedications??null,
   orderId:order?.id.toString()??null,status:order?.status??'PENDING',verifiedAt:order?.verifiedAt?.toISOString()??null,readyAt:order?.readyAt?.toISOString()??null,
   prescriptions:(visit.medicalRecord?.prescriptionItems??[]).map(rx=>{
    const item=itemsByRx.get(rx.id.toString());return {id:rx.id.toString(),medicineName:rx.medicineName,strength:rx.strength,dosageForm:rx.dosageForm,
    dosage:rx.dosage,route:rx.route,frequency:rx.frequency,durationDays:rx.durationDays,
    quantity:rx.quantity.toNumber(),unit:rx.unit,instructions:rx.instructions,
    allocation:item?{medicineId:item.medicineId?.toString()??null,medicine:item.medicine?medicineView(item.medicine):null,dispenseQuantity:item.dispenseQuantity,outsideQuantity:item.outsideQuantity.toNumber(),unitPrice:item.unitPriceSnapshot}:null};
   }),
 };
}
async function getVisit(tx:Prisma.TransactionClient|typeof prisma,visitId:bigint){
 const visit=await tx.visit.findUnique({where:{id:visitId},include:visitInclude});
 if(!visit||!visit.medicalRecord||visit.medicalRecord.status!=='COMPLETED'||visit.medicalRecord.prescriptionItems.length===0)throw new AppError('Resep pemeriksaan tidak ditemukan.',404);
 return visit;
}
export async function listMedicines(q='',activeOnly=false){
 const where={...(q.trim()?{OR:[{name:{contains:q.trim()}},{code:{contains:q.trim()}}]}:{}),...(activeOnly?{isActive:true}:{})};
 const rows=await prisma.medicine.findMany({where,orderBy:[{name:'asc'},{id:'asc'}],take:200,select:rowSelect});
 return rows.map(medicineView);
}
export async function createMedicine(input:CreateMedicineInput,actorId:bigint){
 return prisma.$transaction(async tx=>{
  const duplicate=await tx.medicine.findFirst({where:{name:titleName(input.name),strength:input.strength||null,dosageForm:input.dosageForm,unit:input.unit.trim().toUpperCase()},select:{id:true}});
  if(duplicate)throw new AppError('Obat dengan nama, kekuatan, sediaan, dan satuan yang sama sudah ada.',409);
  const row=await tx.medicine.create({data:{name:titleName(input.name),dosageForm:input.dosageForm,strength:input.strength||null,
   unit:input.unit.trim().toUpperCase(),packageDescription:input.packageDescription||null,unitPrice:input.unitPrice,stockQty:input.initialStock}});
  const numbered=await tx.medicine.update({where:{id:row.id},data:{code:`OBT-${padNumber(row.id)}`},select:rowSelect});
  if(input.initialStock>0)await tx.medicineStockMovement.create({data:{medicineId:row.id,actorId,kind:'INITIAL',quantity:input.initialStock,notes:'Stok awal saat membuat master obat.'}});
  return medicineView(numbered);
 });
}
export async function updateMedicine(id:bigint,input:MedicineInput){
 const existing=await prisma.medicine.findUnique({where:{id},select:{id:true,name:true,strength:true,dosageForm:true,unit:true,reservedQty:true,stockQty:true}});if(!existing)throw new AppError('Obat tidak ditemukan.',404);
 if(normalized(existing.unit)!==normalized(input.unit)&&(existing.stockQty>0||existing.reservedQty>0))throw new AppError('Tidak boleh mengganti satuan stok yang sudah terisi. Catat stok dalam kemasan STRIP yang benar terlebih dahulu.',409);
 if(existing.reservedQty>0&&(normalized(existing.name)!==normalized(input.name)||normalized(existing.strength)!==normalized(input.strength)||normalized(existing.dosageForm)!==normalized(input.dosageForm)||normalized(existing.unit)!==normalized(input.unit)))throw new AppError('Identitas atau satuan obat tidak boleh diubah ketika stok masih dicadangkan.',409);
 const duplicate=await prisma.medicine.findFirst({where:{id:{not:id},name:titleName(input.name),strength:input.strength||null,dosageForm:input.dosageForm,unit:input.unit.trim().toUpperCase()},select:{id:true}});
 if(duplicate)throw new AppError('Obat dengan identitas yang sama sudah ada.',409);
 const row=await prisma.medicine.update({where:{id},data:{name:titleName(input.name),strength:input.strength||null,dosageForm:input.dosageForm,
 unit:input.unit.trim().toUpperCase(),packageDescription:input.packageDescription||null,unitPrice:input.unitPrice},select:rowSelect});
 return medicineView(row);
}
export async function setMedicineStatus(id:bigint,isActive:boolean){
 const row=await prisma.medicine.findUnique({where:{id},select:{reservedQty:true}});if(!row)throw new AppError('Obat tidak ditemukan.',404);
 if(!isActive&&row.reservedQty>0)throw new AppError('Obat masih dicadangkan untuk resep. Selesaikan penyerahan terlebih dahulu.',409);
 return medicineView(await prisma.medicine.update({where:{id},data:{isActive},select:rowSelect}));
}
export async function adjustStock(id:bigint,quantity:number,notes:string,actorId:bigint){
 return prisma.$transaction(async tx=>{
  const row=await tx.medicine.findUnique({where:{id},select:{id:true}});if(!row)throw new AppError('Obat tidak ditemukan.',404);
  const updated=await tx.$executeRaw`UPDATE medicines SET stock_qty=stock_qty+${quantity} WHERE id=${id} AND stock_qty+${quantity}>=reserved_qty AND stock_qty+${quantity}>=0`;
  if(updated!==1)throw new AppError('Pengurangan stok melebihi jumlah yang tersedia atau masih dicadangkan.',409);
  await tx.medicineStockMovement.create({data:{medicineId:id,actorId,kind:quantity>0?'RESTOCK':'CORRECTION',quantity,notes}});
  return medicineView(await tx.medicine.findUniqueOrThrow({where:{id},select:rowSelect}));
 });
}
export async function listOrders(){
 const rows=await prisma.visit.findMany({
  where:{medicalRecord:{status:'COMPLETED',prescriptionItems:{some:{}}},visitStatus:{in:['AWAITING_PHARMACY','AWAITING_PAYMENT','PAID','COMPLETED']}},
  include:visitInclude,orderBy:{examFinishedAt:'desc'},take:100,
 });
 return rows.map(orderView);
}
export async function detailOrder(visitId:bigint){return orderView(await getVisit(prisma,visitId));}
export async function summary(){
 const orders=await listOrders();
 return {total:orders.length,pending:orders.filter(o=>o.status==='PENDING').length,verified:orders.filter(o=>o.status==='VERIFIED').length,
 ready:orders.filter(o=>o.status==='READY').length,dispensed:orders.filter(o=>o.status==='DISPENSED').length,
 medicines:await prisma.medicine.count({where:{isActive:true}}),lowStock:await prisma.medicine.count({where:{isActive:true,stockQty:{lte:5}}})};
}

// Memverifikasi seluruh baris resep dalam satu transaksi. Stok dicadangkan secara atomik,
// tetapi tidak dikurangi sampai apoteker benar-benar menyerahkannya setelah dibayar.
export async function verifyOrder(visitId:bigint,input:VerifyInput,actorId:bigint){
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM visits WHERE id=${visitId} FOR UPDATE`;
  const visit=await getVisit(tx,visitId);
  if(visit.visitStatus!=='AWAITING_PHARMACY')throw new AppError('Resep sudah diproses atau kunjungan tidak menunggu farmasi.',409);
  if(visit.pharmacyOrder)throw new AppError('Resep ini sudah diverifikasi.',409);
  const rx=visit.medicalRecord!.prescriptionItems;
  const expected=new Set(rx.map(i=>i.id.toString()));
  if(input.items.length!==rx.length||new Set(input.items.map(x=>x.prescriptionItemId)).size!==rx.length||input.items.some(i=>!expected.has(i.prescriptionItemId)))throw new AppError('Seluruh item resep harus diverifikasi tepat satu kali.',400);
  const order=await tx.pharmacyOrder.create({data:{visitId,status:'VERIFIED',verifiedById:actorId,verifiedAt:new Date()}});
  for(const prescribed of rx){
   const chosen=input.items.find(x=>x.prescriptionItemId===prescribed.id.toString())!;
   const qty=prescribed.quantity.toNumber();
   if(!Number.isInteger(qty)||qty<=0)throw new AppError(`Jumlah resep ${prescribed.medicineName} harus berupa kemasan utuh. Klarifikasi resep lama dengan dokter.`,409);
   if(['tablet','kapsul'].includes(normalized(prescribed.dosageForm))&&normalized(prescribed.unit)!=='strip')throw new AppError(`Resep ${prescribed.medicineName} menggunakan satuan lama ${prescribed.unit}. Klarifikasi jumlah strip dengan dokter sebelum verifikasi.`,409);
   if(chosen.dispenseQuantity>qty)throw new AppError(`Jumlah ${prescribed.medicineName} melebihi resep dokter.`,400);
   if(chosen.dispenseQuantity>0&&!chosen.medicineId)throw new AppError('Pilih obat stok untuk jumlah yang disiapkan.',400);
   if(chosen.dispenseQuantity===0&&chosen.medicineId)throw new AppError('Hilangkan pilihan obat jika semua jumlah menjadi resep luar.',400);
   if(chosen.dispenseQuantity===0&&!chosen.outsideConfirmed)throw new AppError(`Item ${prescribed.medicineName} belum diputuskan. Cari obat terlebih dahulu atau konfirmasi resep luar.`,400);
   if(chosen.dispenseQuantity<qty&&!chosen.outsideConfirmed)throw new AppError(`Konfirmasi jumlah ${prescribed.medicineName} yang belum dipenuhi sebagai resep luar.`,400);
   let chosenMedicine=null;
   if(chosen.medicineId){
    chosenMedicine=await tx.medicine.findUnique({where:{id:BigInt(chosen.medicineId)},select:rowSelect});
    if(!chosenMedicine||!chosenMedicine.isActive)throw new AppError('Obat stok yang dipilih tidak tersedia atau nonaktif.',400);
    // Unit kemasan HARUS sama. Tidak mengubah tablet menjadi strip secara diam-diam.
    if(normalized(chosenMedicine.unit)!==normalized(prescribed.unit)){
     throw new AppError(`Satuan resep ${prescribed.unit} dan stok ${chosenMedicine.unit} berbeda. Klarifikasi jumlah/kemasan kepada dokter dahulu.`,409);
    }
    const dosageFormDiff=!!prescribed.dosageForm&&normalized(chosenMedicine.dosageForm)!==normalized(prescribed.dosageForm);
    const strengthDiff=!!prescribed.strength&&normalized(chosenMedicine.strength)!==normalized(prescribed.strength);
    if(dosageFormDiff||strengthDiff){
     throw new AppError(`Kekuatan atau bentuk sediaan ${prescribed.medicineName} tidak sesuai dengan produk stok. Perlu klarifikasi ke dokter, bukan penggantian otomatis.`,409);
    }
    // Nama bebas dokter boleh dicocokkan secara manual, bukan exact-match otomatis.
    // Jika nama tidak sama atau kekuatan/bentuk resep belum ada, apoteker harus memberi konfirmasi eksplisit.
    const needsReview=normalized(chosenMedicine.name)!==normalized(prescribed.medicineName)||!prescribed.strength||!prescribed.dosageForm;
    if(needsReview&&!chosen.matchConfirmed){
     throw new AppError(`Konfirmasi kecocokan dan klarifikasi resep ${prescribed.medicineName} dengan dokter sebelum melanjutkan.`,409);
    }
    const affected=await tx.$executeRaw`UPDATE medicines SET reserved_qty=reserved_qty+${chosen.dispenseQuantity} WHERE id=${chosenMedicine.id} AND is_active=1 AND stock_qty-reserved_qty>=${chosen.dispenseQuantity}`;
    if(affected!==1)throw new AppError(`Stok ${chosenMedicine.name} tidak mencukupi. Muat ulang data stok.`,409);
   }
   await tx.pharmacyOrderItem.create({data:{pharmacyOrderId:order.id,prescriptionItemId:prescribed.id,
    medicineId:chosenMedicine?.id??null,dispenseQuantity:chosen.dispenseQuantity,
    outsideQuantity:new Prisma.Decimal(qty).minus(chosen.dispenseQuantity),unitPriceSnapshot:chosenMedicine?.unitPrice??0}});
  }
  return orderView(await getVisit(tx,visitId));
 },{isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted,maxWait:5000,timeout:15000});
}
export async function markReady(visitId:bigint,actorId:bigint,prepared:ReadyInput){
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM visits WHERE id=${visitId} FOR UPDATE`;
  const visit=await getVisit(tx,visitId);
  if(visit.pharmacyOrder?.status!=='VERIFIED')throw new AppError('Verifikasi resep terlebih dahulu.',409);
  const labelsNeeded=visit.pharmacyOrder.items.some(item=>item.dispenseQuantity>0);
  const outsideNeeded=visit.pharmacyOrder.items.some(item=>item.outsideQuantity.toNumber()>0);
  if(labelsNeeded&&!prepared.labelsPrepared)throw new AppError('Cetak dan tempel seluruh etiket obat, lalu konfirmasi penyiapannya sebelum memanggil pasien.',409);
  if(outsideNeeded&&!prepared.outsidePrepared)throw new AppError('Siapkan dan periksa dokumen resep luar sebelum memanggil pasien.',409);
  await tx.pharmacyOrder.update({where:{id:visit.pharmacyOrder.id},data:{status:'READY',readyAt:new Date(),readyById:actorId}});
  await tx.visit.update({where:{id:visitId},data:{visitStatus:'AWAITING_PAYMENT'}});
  await tx.queueCallEvent.create({data:{visitId,queueNumber:visit.queueNumber,polyclinicName:'Farmasi dan Kasir',roomName:'Loket Farmasi dan Kasir',attempt:1}});
  return orderView(await getVisit(tx,visitId));
 });
}
// Endpoint ini belum dapat dipakai sebelum tahap Kasir mengonfirmasi pembayaran (PAID).
export async function dispenseOrder(visitId:bigint,actorId:bigint){
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM visits WHERE id=${visitId} FOR UPDATE`;
  const visit=await getVisit(tx,visitId);
  if(visit.visitStatus!=='PAID'||visit.pharmacyOrder?.status!=='READY')throw new AppError('Obat hanya bisa diserahkan setelah pembayaran dikonfirmasi.',409);
  for(const item of visit.pharmacyOrder.items){
   if(item.dispenseQuantity===0||!item.medicineId)continue;
   const affected=await tx.$executeRaw`UPDATE medicines SET stock_qty=stock_qty-${item.dispenseQuantity},reserved_qty=reserved_qty-${item.dispenseQuantity} WHERE id=${item.medicineId} AND reserved_qty>=${item.dispenseQuantity} AND stock_qty>=${item.dispenseQuantity}`;
   if(affected!==1)throw new AppError('Stok obat tidak konsisten dengan jumlah yang dicadangkan.',409);
   await tx.medicineStockMovement.create({data:{medicineId:item.medicineId,actorId,kind:'DISPENSE',quantity:-item.dispenseQuantity,
     pharmacyOrderId:visit.pharmacyOrder.id,notes:`Penyerahan obat kunjungan ${visit.visitNumber??visit.queueNumber}`}});
  }
  await tx.pharmacyOrder.update({where:{id:visit.pharmacyOrder.id},data:{status:'DISPENSED',dispensedAt:new Date(),dispensedById:actorId}});
  await tx.visit.update({where:{id:visitId},data:{visitStatus:'COMPLETED'}});
  return orderView(await getVisit(tx,visitId));
 });
}
