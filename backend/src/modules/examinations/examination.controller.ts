import {getAuth} from '../auth/auth.types.ts';
import {parseBody,parseId,wrap} from '../registration/registration.utils.ts';
import {draftExaminationSchema} from './examination.validation.ts';
import * as service from './examination.service.ts';
function doctor(res:import('express').Response){return BigInt(getAuth(res).user.id);}
function send(res:import('express').Response,data:unknown){res.setHeader('Cache-Control','no-store');return res.json({success:true,data});}
export const catalog=wrap(async(_req,res)=>{send(res,await service.proceduresCatalog());});
export const records=wrap(async(_req,res)=>{send(res,await service.doctorRecords(doctor(res)));});
export const history=wrap(async(req,res)=>{send(res,await service.patientHistory(doctor(res),parseId(req.params.patientId)));});
export const detail=wrap(async(req,res)=>{send(res,await service.readVisit(doctor(res),parseId(req.params.visitId)));});
export const save=wrap(async(req,res)=>{send(res,await service.saveDraft(doctor(res),parseId(req.params.visitId),parseBody(draftExaminationSchema,req.body)));});
export const complete=wrap(async(req,res)=>{send(res,await service.finishExamination(doctor(res),parseId(req.params.visitId)));});

export const examinationTariffs=wrap(async(_req,res)=>{send(res,await service.examinationTariffsCatalog(doctor(res)));});
