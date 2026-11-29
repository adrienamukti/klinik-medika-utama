import "dotenv/config";
import prisma from "../src/config/database.ts";
import bcrypt from "bcrypt";
import { generateStaffPassword } from "../src/modules/users/password-generator.ts";
const roles=[
    ["SYSTEM_ADMIN","Administrator Sistem"], ["CLINIC_HEAD","Kepala Klinik"],
    ["REGISTRATION_ADMIN","Admin Pendaftaran"],["DOCTOR","Dokter"],
    ["PHARMACIST","Apoteker"],["CASHIER","Kasir"],
] as const;
const permissions=[
    ["dashboard.system_admin","Dashboard Administrator Sistem","SYSTEM_ADMIN"],
    ["dashboard.clinic_head","Dashboard Kepala Klinik","CLINIC_HEAD"],
    ["dashboard.registration","Dashboard Pendaftaran","REGISTRATION_ADMIN"],
    ["dashboard.doctor","Dashboard Dokter","DOCTOR"],
    ["dashboard.pharmacy","Dashboard Apoteker","PHARMACIST"],
    ["dashboard.cashier","Dashboard Kasir","CASHIER"],
    ["users.read","Melihat akun","SYSTEM_ADMIN"],
    ["users.create","Membuat akun","SYSTEM_ADMIN"],
    ["users.update","Mengubah akun","SYSTEM_ADMIN"],
    ["users.status","Mengaktifkan/menonaktifkan akun","SYSTEM_ADMIN"],
    ["users.reset_password","Reset password","SYSTEM_ADMIN"],
    ["roles.read","Melihat role dan akses","SYSTEM_ADMIN"],
    ["doctors.read","Melihat data dokter","SYSTEM_ADMIN"],
    ["polyclinics.read","Melihat data poli","SYSTEM_ADMIN"],
    ["polyclinics.create","Menambah data poli","SYSTEM_ADMIN"],
    ["polyclinics.update","Mengubah data poli","SYSTEM_ADMIN"],
    ["polyclinics.status","Mengubah status poli","SYSTEM_ADMIN"],
    ["rooms.read","Melihat data ruangan","SYSTEM_ADMIN"],
    ["rooms.create","Menambah data ruangan","SYSTEM_ADMIN"],
    ["rooms.update","Mengubah data ruangan","SYSTEM_ADMIN"],
    ["rooms.status","Mengubah status ruangan","SYSTEM_ADMIN"],
    ["schedules.read","Melihat jadwal praktik","SYSTEM_ADMIN"],
    ["schedules.create","Menambah jadwal praktik","SYSTEM_ADMIN"],
    ["schedules.update","Mengubah jadwal praktik","SYSTEM_ADMIN"],
    ["schedules.status","Mengubah status jadwal praktik","SYSTEM_ADMIN"],
    ["medical_services.read","Melihat tindakan medis","SYSTEM_ADMIN"],
    ["medical_services.create","Menambah tindakan medis","SYSTEM_ADMIN"],
    ["medical_services.update","Mengubah tindakan medis","SYSTEM_ADMIN"],
    ["medical_services.status","Mengubah status tindakan medis","SYSTEM_ADMIN"],
    ["tariffs.read","Melihat master tarif","SYSTEM_ADMIN"],
    ["tariffs.create","Menambah master tarif","SYSTEM_ADMIN"],
    ["tariffs.update","Mengubah master tarif","SYSTEM_ADMIN"],
    ["tariffs.status","Mengubah status master tarif","SYSTEM_ADMIN"],
    ["patients.read","Melihat dan mencari pasien","REGISTRATION_ADMIN"],
    ["patients.create","Mendaftarkan pasien baru","REGISTRATION_ADMIN"],
    ["patients.update","Memperbarui profil pasien","REGISTRATION_ADMIN"],
    ["visits.read","Melihat kunjungan dan antrean","REGISTRATION_ADMIN"],
    ["visits.create","Mendaftarkan kunjungan","REGISTRATION_ADMIN"],
    ["doctor_queue.manage","Mengelola antrean dokter","DOCTOR"],
    ["examinations.read","Melihat pemeriksaan pasien sendiri","DOCTOR"],
    ["examinations.write","Menyimpan draft pemeriksaan","DOCTOR"],
    ["examinations.complete","Menyelesaikan pemeriksaan","DOCTOR"],
] as const;
const demoAccounts=[
    ["CLINIC_HEAD","Budi Santoso","kepalaklinik@medikautama.test"],
    ["REGISTRATION_ADMIN","Ratna Puspita","pendaftaran@medikautama.test"],
    ["DOCTOR","Aditya Pratama","dokter@medikautama.test"],
    ["PHARMACIST","Sinta Maharani","apoteker@medikautama.test"],
    ["CASHIER","Fajar Ramadhan","kasir@medikautama.test"],
] as const;
function validEmail(raw:string) {
    const email=raw.trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>150)throw new Error("SEED_ADMIN_EMAIL wajib email valid.");
    return email;
}
async function main(){
    const adminEmail=validEmail(process.env.SEED_ADMIN_EMAIL||"admin@medikautama.test");
    const adminName=process.env.SEED_ADMIN_FULL_NAME?.trim()||"Administrator Sistem";
    for(const [name,description] of roles){
        await prisma.role.upsert({where:{name},update:{description},create:{name,description}});
    }
    for(const [code,name,roleName] of permissions){
        const role=await prisma.role.findUniqueOrThrow({where:{name:roleName}});
        const perm=await prisma.permission.upsert({where:{code},update:{name},create:{code,name}});
        await prisma.rolePermission.upsert({where:{roleId_permissionId:{roleId:role.id,permissionId:perm.id}},update:{},create:{roleId:role.id,permissionId:perm.id}});
    }
    const accounts:Array<{roleName:string,fullName:string,email:string}>=[{roleName:"SYSTEM_ADMIN",fullName:adminName,email:adminEmail}];
    if(process.env.SEED_DEMO_USERS==="true")for(const [roleName,fullName,email] of demoAccounts)accounts.push({roleName,fullName,email});
    const newlyCreated:Array<{role:string,fullName:string,email:string,password:string}>=[];
    for(const account of accounts){
        const existing=await prisma.user.findUnique({where:{email:account.email}});
        if(existing)continue;
        const role=await prisma.role.findUniqueOrThrow({where:{name:account.roleName}});
        const password=generateStaffPassword(role.name,account.fullName);
        await prisma.user.create({data:{email:account.email,fullName:account.fullName,roleId:role.id,passwordHash:await bcrypt.hash(password,12),isActive:true}});
        newlyCreated.push({role:role.description||role.name,fullName:account.fullName,email:account.email,password});
    }
    console.log(`Seeder: ${roles.length} role, ${permissions.length} permission, ${newlyCreated.length} akun baru.`);
    if(newlyCreated.length){
        console.log("=== KREDENSIAL SEED DEVELOPMENT: CATAT SEKARANG, JANGAN BAGIKAN OUTPUT TERMINAL ===");
        for(const c of newlyCreated)console.log(`${c.role} | ${c.fullName} | ${c.email} | ${c.password}`);
        console.log("=== Password di atas tidak bisa dilihat kembali dari DB. ===");
    } else console.log("Tidak ada akun baru; password akun lama tidak diubah.");
}
main().catch(e=>{console.error("Seed gagal:",e);process.exitCode=1}).finally(async()=>prisma.$disconnect());
