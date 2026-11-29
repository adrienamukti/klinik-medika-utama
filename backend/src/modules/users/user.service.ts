import bcrypt from "bcrypt";
import prisma from "../../config/database.ts";
import { Prisma } from "../../generated/prisma/client.ts";
import { AppError } from "../../utils/app-error.ts";
import type { CreateUserInput, UpdateUserInput } from "./user.validation.ts";
import { generateStaffPassword } from "./password-generator.ts";

const userSelect = {
    id:true, fullName:true, email:true, phone:true, gender:true, birthDate:true,
    domicileCity:true, joinedAt:true, strNumber:true,
    isActive:true, createdAt:true, updatedAt:true,
    role:{ select:{ id:true, name:true, description:true } },
} as const;
type SelectedUser = Prisma.UserGetPayload<{select:typeof userSelect}>;
function serializeUser(user:SelectedUser) {
    return { ...user, id:user.id.toString(),
        birthDate:user.birthDate?.toISOString().slice(0,10) || null,
        joinedAt:user.joinedAt?.toISOString().slice(0,10) || null,
        role:{...user.role,id:user.role.id.toString()},
    };
}
function dateOrNull(value:string|null|undefined) {
    return value ? new Date(`${value}T00:00:00.000Z`) : null;
}
function accountData(input:UpdateUserInput, roleName:string) {
    const professional = roleName === "DOCTOR" || roleName === "CLINIC_HEAD";
    if (!professional && input.strNumber?.trim()) throw new AppError("Nomor STR hanya tersedia untuk Dokter atau Kepala Klinik.",400);
    return {
        fullName:input.fullName, email:input.email.trim().toLowerCase(),
        phone:input.phone || null, roleId:BigInt(input.roleId),
        gender:input.gender || null, birthDate:dateOrNull(input.birthDate),
        domicileCity:input.domicileCity || null, joinedAt:dateOrNull(input.joinedAt),
        strNumber:professional ? input.strNumber?.trim() || null : null,
    };
}
async function requireTarget(tx:Prisma.TransactionClient,id:bigint) {
    const u=await tx.user.findUnique({where:{id},select:userSelect});
    if(!u)throw new AppError("Pengguna tidak ditemukan.",404);
    return u;
}
async function requireRole(tx:Prisma.TransactionClient,id:bigint) {
    const role=await tx.role.findUnique({where:{id},select:{name:true,description:true}});
    if(!role)throw new AppError("Role tidak ditemukan.",400);
    return role;
}
async function revokeSessions(tx:Prisma.TransactionClient,userId:bigint) {
    await tx.authSession.updateMany({where:{userId,revokedAt:null},data:{revokedAt:new Date()}});
}
async function withAdmin<T>(actorId:bigint, work:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T> {
    try {
        return await prisma.$transaction(async tx => {
            // Serialized administrative operations, and re-check actor in the transaction.
            await tx.$queryRaw`SELECT id FROM roles WHERE name = 'SYSTEM_ADMIN' FOR UPDATE`;
            const actor=await tx.user.findUnique({where:{id:actorId},select:{isActive:true,role:{select:{name:true}}}});
            if(!actor?.isActive || actor.role.name !== "SYSTEM_ADMIN")throw new AppError("Anda tidak memiliki akses.",403);
            return work(tx);
        });
    } catch(error) {
        if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2002")throw new AppError("Alamat email sudah digunakan.",409);
        throw error;
    }
}
export async function listUsers(){const rows=await prisma.user.findMany({select:userSelect,orderBy:{createdAt:"desc"}});return rows.map(serializeUser);}
export async function listRoles(){
    const roles=await prisma.role.findMany({select:{id:true,name:true,description:true,_count:{select:{users:true}},permissions:{select:{permission:{select:{code:true,name:true}}}}},orderBy:{id:"asc"}});
    return roles.map(r=>({id:r.id.toString(),name:r.name,description:r.description,userCount:r._count.users,permissions:r.permissions.map(p=>p.permission)}));
}
export async function createUser(input:CreateUserInput,actorId:bigint){
    return withAdmin(actorId,async tx=>{
        const role=await requireRole(tx,BigInt(input.roleId));
        const password=generateStaffPassword(role.name,input.fullName);
        const passwordHash=await bcrypt.hash(password,12);
        const created=await tx.user.create({data:{...accountData(input,role.name),passwordHash,isActive:true},select:userSelect});
        // Password plaintext dikirim SEKALI, tidak disimpan atau muncul dalam GET users.
        return {user:serializeUser(created),credentials:{fullName:created.fullName,email:created.email,role:role.description||role.name,password}};
    });
}
export async function updateUser(id:bigint,input:UpdateUserInput,actorId:bigint){
    return withAdmin(actorId,async tx=>{
        const target=await requireTarget(tx,id),roleId=BigInt(input.roleId);
        if(id===actorId && roleId!==target.role.id)throw new AppError("Anda tidak dapat mengubah role akun sendiri.",400);
        const role=await requireRole(tx,roleId),data=accountData(input,role.name);
        const updated=await tx.user.update({where:{id},data,select:userSelect});
        if(target.role.id!==roleId || target.email!==data.email)await revokeSessions(tx,id);
        return serializeUser(updated);
    });
}
export async function setUserStatus(id:bigint,isActive:boolean,actorId:bigint){
    if(id===actorId && !isActive)throw new AppError("Anda tidak dapat menonaktifkan akun sendiri.",400);
    return withAdmin(actorId,async tx=>{
        await requireTarget(tx,id);
        const updated=await tx.user.update({where:{id},data:{isActive},select:userSelect});
        if(!isActive)await revokeSessions(tx,id);
        return serializeUser(updated);
    });
}
export async function resetPassword(id:bigint,actorId:bigint){
    return withAdmin(actorId,async tx=>{
        const target=await requireTarget(tx,id);
        // Reset akun sendiri ditolak. Butuh prosedur pemulihan admin jika tidak bisa login.
        if(id===actorId)throw new AppError("Reset password akun Administrator yang sedang digunakan tidak tersedia.",400);
        const password=generateStaffPassword(target.role.name,target.fullName);
        const passwordHash=await bcrypt.hash(password,12);
        await tx.user.update({where:{id},data:{passwordHash}});
        await revokeSessions(tx,id);
        return {credentials:{fullName:target.fullName,email:target.email,role:target.role.description||target.role.name,password}};
    });
}
