import type { RequestHandler, Response } from "express";
import { z } from "zod";
import { AppError } from "../../utils/app-error.ts";
import { getAuth } from "../auth/auth.types.ts";
import * as service from "./user.service.ts";
import { createUserSchema, updateUserSchema, idSchema, statusSchema } from "./user.validation.ts";
function validate<T>(schema:z.ZodType<T>,value:unknown):T {
    const r=schema.safeParse(value);
    if(!r.success)throw new AppError(r.error.issues[0]?.message||"Input tidak valid.",400);
    return r.data;
}
function actorId(res:Response){return BigInt(getAuth(res).user.id);}
function handle(fn:RequestHandler):RequestHandler{return async(req,res,next)=>{try{await fn(req,res,next);}catch(e){next(e);}};}
export const list=handle(async(_req,res)=>res.json({success:true,data:await service.listUsers()}));
export const roles=handle(async(_req,res)=>res.json({success:true,data:await service.listRoles()}));
export const create=handle(async(req,res)=>{
    const input=validate(createUserSchema,req.body),result=await service.createUser(input,actorId(res));
    res.setHeader("Cache-Control","no-store");
    res.status(201).json({success:true,message:"Akun berhasil dibuat.",data:result});
});
export const update=handle(async(req,res)=>{
    const id=BigInt(validate(idSchema,req.params.id)),input=validate(updateUserSchema,req.body);
    const data=await service.updateUser(id,input,actorId(res));
    res.json({success:true,message:"Pengguna berhasil diperbarui.",data});
});
export const status=handle(async(req,res)=>{
    const id=BigInt(validate(idSchema,req.params.id)),{isActive}=validate(statusSchema,req.body);
    const data=await service.setUserStatus(id,isActive,actorId(res));
    res.json({success:true,message:"Status pengguna berhasil diperbarui.",data});
});
export const resetPassword=handle(async(req,res)=>{
    const id=BigInt(validate(idSchema,req.params.id));
    const data=await service.resetPassword(id,actorId(res));
    res.setHeader("Cache-Control","no-store");
    res.json({success:true,message:"Password telah diganti otomatis dan sesi lama dicabut.",data});
});
