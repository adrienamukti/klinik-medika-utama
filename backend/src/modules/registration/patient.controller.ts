import type {RequestHandler} from 'express';
import {AppError} from '../../utils/app-error.ts';
import * as service from './patient.service.ts';
import {parseBody,parseId,wrap} from './registration.utils.ts';
import {patientInput} from './patient.validation.ts';
export const list=wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');const query=typeof req.query.q==='string'?req.query.q:'';const by=typeof req.query.by==='string'?req.query.by:'name';if(!['name','nik','phone','rm'].includes(by))throw new AppError('Metode pencarian tidak dikenal.',400);res.json({success:true,data:query?await service.searchPatients(query,by):await service.listPatients()});});
export const detail=wrap(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({success:true,data:await service.getPatient(parseId(req.params.id))});});
export const create=wrap(async(req,res)=>{const data=await service.createPatient(parseBody(patientInput,req.body));res.setHeader('Cache-Control','no-store');res.status(201).json({success:true,message:'Pasien berhasil ditambahkan.',data});});
export const update=wrap(async(req,res)=>{const data=await service.updatePatient(parseId(req.params.id),parseBody(patientInput,req.body));res.setHeader('Cache-Control','no-store');res.json({success:true,message:'Identitas pasien diperbarui.',data});});
