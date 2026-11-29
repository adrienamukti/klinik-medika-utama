import prisma from '../../config/database.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { AppError } from '../../utils/app-error.ts';
import type { PatientInput } from './patient.validation.ts';
import { padNumber,parseDate,titleCase,maskNumber } from './registration.utils.ts';
const dataSelect={id:true,medicalRecordNumber:true,fullName:true,nik:true,birthDate:true,birthPlace:true,gender:true,phone:true,address:true,guardianName:true,createdAt:true,updatedAt:true} as const;
type PatientRow=Prisma.PatientGetPayload<{select:typeof dataSelect}>;
const serialize=(r:PatientRow)=>({...r,id:r.id.toString(),birthDate:r.birthDate?.toISOString().slice(0,10)||null});
const candidate=(r:PatientRow)=>({id:r.id.toString(),medicalRecordNumber:r.medicalRecordNumber,fullName:r.fullName,birthDate:r.birthDate?.toISOString().slice(0,10)||null,gender:r.gender,phoneMasked:maskNumber(r.phone),nikMasked:maskNumber(r.nik)});
function values(input:PatientInput){return {fullName:titleCase(input.fullName),nik:input.nik||null,birthDate:input.birthDate?parseDate(input.birthDate):null,birthPlace:input.birthPlace?.trim()||null,gender:input.gender,phone:input.phone?.trim()||null,address:input.address?.trim()||null,guardianName:input.guardianName?titleCase(input.guardianName):null};}
function safe(error:unknown):never {
 if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')throw new AppError('NIK atau nomor rekam medis sudah terdaftar. Cari data pasien terlebih dahulu.',409);
 throw error;
}
export async function searchPatients(query:string,by:string){
  const q=query.trim();
  if(!q)return [];
  const min=by==='nik'?16:by==='phone'?6:by==='rm'?3:2;
  if(q.length<min)throw new AppError(`Masukkan minimal ${min} karakter untuk pencarian ${by}.`,400);
  const where:Prisma.PatientWhereInput=by==='nik'?{nik:{contains:q}}:by==='phone'?{phone:{contains:q}}:by==='rm'?{medicalRecordNumber:{contains:q}}:{fullName:{contains:q}};
  const rows=await prisma.patient.findMany({where,select:dataSelect,orderBy:{fullName:'asc'},take:20});
  return rows.map(candidate);
}
export async function listPatients(){
 const rows=await prisma.patient.findMany({select:dataSelect,orderBy:{createdAt:'desc'},take:50});
 return rows.map(candidate);
}
export async function getPatient(id:bigint){const row=await prisma.patient.findUnique({where:{id},select:dataSelect});if(!row)throw new AppError('Pasien tidak ditemukan.',404);return serialize(row);}
export async function createPatient(input:PatientInput){
 try{return await prisma.$transaction(async tx=>{
  const row=await tx.patient.create({data:values(input),select:dataSelect});
  const updated=await tx.patient.update({where:{id:row.id},data:{medicalRecordNumber:padNumber(row.id)},select:dataSelect});
  return serialize(updated);
 });}catch(error){return safe(error);}
}
export async function updatePatient(id:bigint,input:PatientInput){
 try{const row=await prisma.patient.update({where:{id},data:values(input),select:dataSelect});return serialize(row);}
 catch(error){if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2025')throw new AppError('Pasien tidak ditemukan.',404);return safe(error);}
}
