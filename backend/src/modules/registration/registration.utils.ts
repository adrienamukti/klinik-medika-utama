import { AppError } from '../../utils/app-error.ts';
import { z } from 'zod';
export const numericId = z.string().regex(/^[1-9]\d*$/, 'ID tidak valid.');
export function parseId(value:unknown):bigint {
  const result = numericId.safeParse(value);
  if(!result.success)throw new AppError('ID tidak valid.',400);
  return BigInt(result.data);
}
export function parseBody<T>(schema:z.ZodType<T>,body:unknown):T {
  const parsed=schema.safeParse(body);
  if(!parsed.success)throw new AppError(parsed.error.issues[0]?.message||'Data tidak valid.',400);
  return parsed.data;
}
export const padNumber = (id:bigint|number) => id.toString().padStart(5,'0');
export const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
export function parseDate(raw:string):Date {
  if(!dateRegex.test(raw))throw new AppError('Tanggal harus YYYY-MM-DD.',400);
  const date=new Date(`${raw}T00:00:00.000Z`);
  if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==raw)throw new AppError('Tanggal tidak valid.',400);
  return date;
}
export function clinicToday():string {
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const take=(type:string)=>parts.find(p=>p.type===type)?.value||'';
  return `${take('year')}-${take('month')}-${take('day')}`;
}
export function titleCase(value:string):string {
  return value.trim().replace(/\s+/g,' ').toLocaleLowerCase('id-ID').replace(/(^|[\s\-/])([a-zà-ÿ])/g,(_,pre,ch:string)=>pre+ch.toLocaleUpperCase('id-ID'));
}
export function maskNumber(input:string|null):string|null {if(!input)return null;return input.length<=4?'•'.repeat(input.length):'•'.repeat(Math.max(0,input.length-4))+input.slice(-4);}
export const wrap = (handler:import('express').RequestHandler):import('express').RequestHandler => async(req,res,next)=>{try{await handler(req,res,next);}catch(err){next(err);}};
