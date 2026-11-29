import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../../utils/app-error.ts';
import * as service from './medical-service.service.ts';
import { idSchema, serviceInputSchema, statusSchema } from './medical-service.validation.ts';

function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) throw new AppError(result.error.issues[0]?.message || 'Data tidak valid.', 400);
  return result.data;
}
const wrap = (fn: RequestHandler): RequestHandler => async (req,res,next) => {
  try { await fn(req,res,next); } catch(error) { next(error); }
};
const idOf = (raw: unknown) => BigInt(parse(idSchema, raw));
const noStore = (res: {setHeader: (key:string, value:string)=>unknown}) => res.setHeader('Cache-Control','no-store');
export const list = wrap(async (_req,res) => { noStore(res); res.json({ success:true, data:await service.listServices() }); });
export const detail = wrap(async (req,res) => { noStore(res); res.json({ success:true, data:await service.getService(idOf(req.params.id)) }); });
export const create = wrap(async (req,res) => {
  noStore(res); res.status(201).json({success:true,message:'Tindakan medis berhasil ditambahkan.',data:await service.createService(parse(serviceInputSchema,req.body))});
});
export const update = wrap(async (req,res) => {
  noStore(res); res.json({success:true,message:'Tindakan medis berhasil diperbarui.',data:await service.updateService(idOf(req.params.id),parse(serviceInputSchema,req.body))});
});
export const status = wrap(async (req,res) => {
  noStore(res); const {isActive}=parse(statusSchema,req.body);
  res.json({success:true,message:`Tindakan medis berhasil ${isActive?'diaktifkan':'dinonaktifkan'}.`,data:await service.setServiceStatus(idOf(req.params.id),isActive)});
});
