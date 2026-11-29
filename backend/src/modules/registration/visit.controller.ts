import * as service from './visit.service.ts';
import {clinicToday,parseBody,parseDate,parseId,wrap} from './registration.utils.ts';
import {visitInput,visitEditInput,visitCancelInput} from './visit.validation.ts';
import {getAuth} from '../auth/auth.types.ts';
function dateOf(value:unknown){const d=typeof value==='string'&&value?value:clinicToday();parseDate(d);return d;}
function identifier(value:unknown){if(!value)return undefined;return parseId(value).toString();}
export const list=wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({success:true,data:await service.listVisits(dateOf(req.query.date),identifier(req.query.polyclinicId),identifier(req.query.doctorId))});});
export const overview=wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({success:true,data:await service.overview(dateOf(req.query.date))});});
export const schedules=wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({success:true,data:await service.availableSchedules(dateOf(req.query.date))});});
export const detail=wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({success:true,data:await service.getVisit(parseId(req.params.id))});});
export const create=wrap(async(req,res)=>{const auth=getAuth(res);const data=await service.createVisit(parseBody(visitInput,req.body),BigInt(auth.user.id));res.setHeader('Cache-Control','no-store');res.status(201).json({success:true,message:'Pendaftaran berhasil. Pasien masuk antrean menunggu.',data});});

export const update=wrap(async(req,res)=>{const auth=getAuth(res);const data=parseBody(visitEditInput,req.body);res.json({success:true,data:await service.modifyVisit(parseId(req.params.id),BigInt(auth.user.id),data)});});
export const cancel=wrap(async(req,res)=>{const auth=getAuth(res);const {reason}=parseBody(visitCancelInput,req.body);res.json({success:true,data:await service.cancelVisit(parseId(req.params.id),BigInt(auth.user.id),reason)});});
export const serviceTariffs=wrap(async(_req,res)=>res.json({success:true,data:await service.serviceTariffs()}));
