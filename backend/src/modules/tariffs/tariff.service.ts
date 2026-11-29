import prisma from '../../config/database.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { AppError } from '../../utils/app-error.ts';
import type { TariffInput } from './tariff.validation.ts';
import { generatedCode, temporaryCode } from '../pricing/pricing.utils.ts';

const include = { medicalService: { select: { id:true, code:true, name:true, isActive:true } } } as const;
type TariffRow = Prisma.TariffGetPayload<{include: typeof include}>;
function serialize(row: TariffRow) {
  return {
    ...row, id:row.id.toString(),
    medicalServiceId:row.medicalServiceId?.toString()??null,
    medicalService:row.medicalService ? {...row.medicalService,id:row.medicalService.id.toString()} : null,
  };
}
function handlePrismaError(error:unknown):never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code==='P2002') throw new AppError('Tindakan medis telah memiliki tarif atau kode otomatis mengalami konflik. Silakan periksa data.',409);
    if (error.code==='P2025') throw new AppError('Tarif tidak ditemukan.',404);
    if (error.code==='P2003') throw new AppError('Tindakan medis yang dipilih tidak ditemukan.',400);
  }
  throw error;
}
async function ensureServiceActive(id:bigint|null) {
  if (id===null) return;
  const found=await prisma.medicalService.findUnique({where:{id},select:{isActive:true}});
  if (!found) throw new AppError('Tindakan medis tidak ditemukan.',400);
  if (!found.isActive) throw new AppError('Tindakan medis nonaktif tidak dapat dipakai untuk tarif aktif.',409);
}
function mapped(input:TariffInput) {
  return {
    name:input.name, category:input.category,
    medicalServiceId:input.medicalServiceId?BigInt(input.medicalServiceId):null,
    amount:input.amount, description:input.description||null, isDefault:input.isDefault, applicableVisitType:input.applicableVisitType, includesConsultation:input.includesConsultation,
  };
}
export async function listTariffs() {
  return (await prisma.tariff.findMany({include,orderBy:[{category:'asc'},{name:'asc'},{id:'asc'}]})).map(serialize);
}
export async function getTariff(id:bigint) {
  const row=await prisma.tariff.findUnique({where:{id},include});
  if (!row) throw new AppError('Tarif tidak ditemukan.',404);
  return serialize(row);
}
async function enforceDefault(input:TariffInput,exceptId?:bigint){
  if(!input.isDefault)return;
  if(!['ADMINISTRATION','CONSULTATION'].includes(input.category))throw new AppError('Default hanya untuk Administrasi dan Pemeriksaan.',400);
  const row=await prisma.tariff.findFirst({where:{isActive:true,isDefault:true,category:input.category,applicableVisitType:input.applicableVisitType,...(exceptId?{id:{not:exceptId}}:{})}});
  if(row)throw new AppError('Masih ada tarif default aktif untuk kategori dan jenis kunjungan yang sama. Nonaktifkan status default lama dahulu.',409);
}
export async function createTariff(input:TariffInput) {
  const data=mapped(input);
  await ensureServiceActive(data.medicalServiceId);
  await enforceDefault(input);
  try {
    const row=await prisma.$transaction(async tx=>{
      const created=await tx.tariff.create({data:{...data,code:temporaryCode()}});
      let codeNumber=created.id;
      let code=generatedCode('TRF',codeNumber);
      while (await tx.tariff.findUnique({where:{code},select:{id:true}})) {
        codeNumber+=1n;
        code=generatedCode('TRF',codeNumber);
      }
      return tx.tariff.update({where:{id:created.id},data:{code},include});
    });
    return serialize(row);
  } catch(error) {return handlePrismaError(error);}
}
export async function updateTariff(id:bigint,input:TariffInput) {
  const data=mapped(input);
  await ensureServiceActive(data.medicalServiceId);
  await enforceDefault(input,id);
  try {
    return serialize(await prisma.tariff.update({where:{id},data,include}));
  } catch(error) {return handlePrismaError(error);}
}
export async function setTariffStatus(id:bigint,isActive:boolean) {
  try {
    const row=await prisma.tariff.findUnique({where:{id},include});
    if (!row) throw new AppError('Tarif tidak ditemukan.',404);
    if (isActive && row.medicalServiceId) await ensureServiceActive(row.medicalServiceId);
    if (isActive && row.isDefault) await enforceDefault({name:row.name,category:row.category as TariffInput['category'],medicalServiceId:row.medicalServiceId?.toString(),amount:row.amount,description:row.description,isDefault:true,applicableVisitType:row.applicableVisitType as TariffInput['applicableVisitType'],includesConsultation:row.includesConsultation},id);
    return serialize(await prisma.tariff.update({where:{id},data:{isActive},include}));
  } catch(error) {return handlePrismaError(error);}
}
