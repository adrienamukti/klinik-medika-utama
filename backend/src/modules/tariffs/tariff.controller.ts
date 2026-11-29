import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../../utils/app-error.ts';
import * as service from './tariff.service.ts';
import { idSchema, tariffInputSchema, statusSchema } from './tariff.validation.ts';
function parse<T>(schema:z.ZodType<T>,raw:unknown):T {
  const parsed=schema.safeParse(raw);
  if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message||'Data tidak valid.',400);
  return parsed.data;
}
const wrap=(fn:RequestHandler):RequestHandler=>async(req,res,next)=>{try{await fn(req,res,next);}catch(error){next(error);}};
const idOf=(raw:unknown)=>BigInt(parse(idSchema,raw));
const noStore=(res:{setHeader:(key:string,value:string)=>unknown})=>res.setHeader('Cache-Control','no-store');
export const list=wrap(async(_req,res)=>{noStore(res);res.json({success:true,data:await service.listTariffs()});});
export const detail=wrap(async(req,res)=>{noStore(res);res.json({success:true,data:await service.getTariff(idOf(req.params.id))});});
export const create=wrap(async(req,res)=>{noStore(res);res.status(201).json({success:true,message:'Tarif berhasil ditambahkan.',data:await service.createTariff(parse(tariffInputSchema,req.body))});});
export const update=wrap(async(req,res)=>{noStore(res);res.json({success:true,message:'Tarif berhasil diperbarui.',data:await service.updateTariff(idOf(req.params.id),parse(tariffInputSchema,req.body))});});
export const status=wrap(async(req,res)=>{noStore(res);const {isActive}=parse(statusSchema,req.body);res.json({success:true,message:`Tarif berhasil ${isActive?'diaktifkan':'dinonaktifkan'}.`,data:await service.setTariffStatus(idOf(req.params.id),isActive)});});
