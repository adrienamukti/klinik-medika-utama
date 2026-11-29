import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import prisma from "./config/database.ts";
import authRoutes from "./modules/auth/auth.route.ts";
import userRoutes from "./modules/users/user.route.ts";
import doctorRoutes from "./modules/doctors/doctor.route.ts";
import polyclinicRoutes from "./modules/polyclinics/polyclinic.route.ts";
import roomRoutes from "./modules/rooms/room.route.ts";
import scheduleRoutes from "./modules/schedules/schedule.route.ts";
import medicalServiceRoutes from "./modules/medical-services/medical-service.route.ts";
import tariffRoutes from "./modules/tariffs/tariff.route.ts";
import patientRoutes from "./modules/registration/patient.route.ts";
import visitRoutes from "./modules/registration/visit.route.ts";
import doctorQueueRoutes from "./modules/registration/doctor-queue.route.ts";
import examinationRoutes from "./modules/examinations/examination.route.ts";
import queueDisplayRoutes from "./modules/queue-display/queue-display.route.ts";
import pharmacyRoutes from "./modules/pharmacy/pharmacy.route.ts";
import cashierRoutes from "./modules/cashier/cashier.route.ts";
import clinicHeadRoutes from "./modules/clinic-head/clinic-head.route.ts";
import { authenticate } from "./middlewares/auth.middleware.ts";
import { requirePermission } from "./middlewares/permission.middleware.ts";
import { errorHandler } from "./middlewares/error.middleware.ts";
const app=express();
// Mencegah Error serialisasi BigInt pada respons Express tanpa mengubah ID database.
app.set("json replacer", (_key: string, value: unknown) => typeof value === "bigint" ? value.toString() : value);
app.use(helmet());
app.use(cors({origin:process.env.FRONTEND_URL||"http://localhost:5173"}));
app.use(express.json());
app.use(express.urlencoded({extended:true}));
app.get("/api/v1",(_req,res)=>res.json({success:true,message:"API Klinik Medika Utama berjalan."}));
app.get("/api/v1/health",async(_req,res)=>{
    try{await prisma.$queryRaw`SELECT 1`;res.json({success:true,message:"Server dan database terhubung."});}
    catch{res.status(503).json({success:false,message:"Database tidak terhubung."});}
});
app.use("/api/v1/queue-display",queueDisplayRoutes);
app.use("/api/v1/auth",authRoutes);
app.use("/api/v1/users",userRoutes);
app.use("/api/v1/doctors",doctorRoutes);
app.use("/api/v1/polyclinics",polyclinicRoutes);
app.use("/api/v1/rooms",roomRoutes);
app.use("/api/v1/schedules",scheduleRoutes);
app.use("/api/v1/medical-services",medicalServiceRoutes);
app.use("/api/v1/tariffs",tariffRoutes);
app.use("/api/v1/patients",patientRoutes);
app.use("/api/v1/visits",visitRoutes);
app.use("/api/v1/doctor-queue",doctorQueueRoutes);
app.use("/api/v1/examinations",examinationRoutes);
app.use("/api/v1/pharmacy",pharmacyRoutes);
app.use("/api/v1/cashier",cashierRoutes);
app.use("/api/v1/clinic-head",clinicHeadRoutes);
const dashboards=[
    ["system-admin","dashboard.system_admin"],["clinic-head","dashboard.clinic_head"],
    ["registration","dashboard.registration"],["doctor","dashboard.doctor"],
    ["pharmacy","dashboard.pharmacy"],["cashier","dashboard.cashier"],
] as const;
for(const [path,permission] of dashboards){
    app.get(`/api/v1/dashboard/${path}`,authenticate,requirePermission(permission),(_req,res)=>res.json({success:true,message:"Akses dashboard berhasil."}));
}
app.use((_req,res)=>res.status(404).json({success:false,message:"Endpoint tidak ditemukan."}));
app.use(errorHandler);
export default app;
