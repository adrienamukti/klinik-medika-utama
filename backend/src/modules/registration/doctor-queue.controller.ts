import {z} from 'zod';
import {getAuth} from '../auth/auth.types.ts';
import {parseBody,parseId,wrap} from './registration.utils.ts';
import * as service from './doctor-queue.service.ts';
const state=z.object({isReady:z.boolean()}).strict();
const pause=z.object({isPaused:z.boolean()}).strict();
function doctor(res:import('express').Response){return BigInt(getAuth(res).user.id);}
export const list=wrap(async(_req,res)=>{res.setHeader('Cache-Control','no-store');res.json({success:true,data:await service.overview(doctor(res))});});
export const ready=wrap(async(req,res)=>{res.json({success:true,data:await service.setReady(doctor(res),parseBody(state,req.body).isReady)});});
export const paused=wrap(async(req,res)=>{res.json({success:true,data:await service.setPaused(doctor(res),parseBody(pause,req.body).isPaused)});});
export const next=wrap(async(_req,res)=>{res.json({success:true,data:await service.callNext(doctor(res))});});
export const start=wrap(async(req,res)=>{res.json({success:true,data:await service.startExamination(doctor(res),parseId(req.params.id))});});
export const repeat=wrap(async(req,res)=>{res.json({success:true,data:await service.repeatCall(doctor(res),parseId(req.params.id))});});
export const skip=wrap(async(req,res)=>{res.json({success:true,data:await service.skip(doctor(res),parseId(req.params.id))});});
export const retry=wrap(async(req,res)=>{res.json({success:true,data:await service.retry(doctor(res),parseId(req.params.id))});});
