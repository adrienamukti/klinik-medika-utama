import { useEffect,useState } from 'react';
import {BrowserRouter,Routes,Route,Navigate} from 'react-router-dom';
import api from './lib/api';
import LoginPage from './features/auth/LoginPage';
import type {AuthUser,ApiResponse} from './features/auth/auth.types';
import DashboardLayout from './layouts/DashboardLayout';
import {rolePages} from './layouts/navigation';
import AdminHome,{formatDate} from './features/system-admin/AdminHome';
import UsersPage from './features/system-admin/UsersPage';
import DoctorsPage from './features/system-admin/DoctorsPage';
import MasterDataPage from './features/system-admin/MasterDataPage';
import SchedulesPage from './features/system-admin/SchedulesPage';
import MedicalServicesPage from './features/system-admin/MedicalServicesPage';
import TariffsPage from './features/system-admin/TariffsPage';
import RegistrationHome from './features/registration/RegistrationHome';
import RegistrationBoard from './features/registration/RegistrationBoard';
import PatientsPage from './features/registration/PatientsPage';
import RegistrationSchedulesPage from './features/registration/RegistrationSchedulesPage';
import DoctorQueuePage from './features/registration/DoctorQueuePage';
import DoctorHome from './features/doctor/DoctorHome';
import DoctorRecordsPage from './features/doctor/DoctorRecordsPage';
import ExaminationPage from './features/doctor/ExaminationPage';
import QueueDisplayPage from './features/queue-display/QueueDisplayPage';
import PharmacyHome from './features/pharmacy/PharmacyHome';
import MedicinesPage from './features/pharmacy/MedicinesPage';
import PharmacyOrdersPage from './features/pharmacy/PharmacyOrdersPage';
import PharmacyPrintPage from './features/pharmacy/PharmacyPrintPage';
import CashierHome from './features/cashier/CashierHome';
import CashierInvoicesPage from './features/cashier/CashierInvoicesPage';
import CashierPaymentsPage from './features/cashier/CashierPaymentsPage';
import CashierReceiptPage from './features/cashier/CashierReceiptPage';
import CashierMedicalDocumentPage from './features/cashier/CashierMedicalDocumentPage';
import ClinicHeadHome from './features/clinic-head/ClinicHeadHome';
import ClinicHeadReportPage from './features/clinic-head/ClinicHeadReportPage';
function clearSession(){sessionStorage.removeItem('access_token');sessionStorage.removeItem('expires_at');}
function expiryTime():number|null{
    const val=sessionStorage.getItem('expires_at');
    if(val&&Number.isFinite(Date.parse(val)))return Date.parse(val);
    try {const token=sessionStorage.getItem('access_token');if(!token)return null;
        const payload=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
        return typeof payload.exp==='number'?payload.exp*1000:null;
    }catch{return null;}
}
function StaffHome({user}:{user:AuthUser}){
    return <div className="space-y-6"><header><h1 className="page-title">Selamat datang, {user.fullName}</h1><p className="mt-1 text-sm text-muted">{formatDate()} · Klinik Medika Utama</p></header><section className="clinic-card p-6"><h2 className="text-lg font-semibold">Beranda {rolePages[user.role].label}</h2><p className="mt-2 text-sm text-muted">Pilih menu di samping untuk mulai menggunakan layanan klinik.</p></section></div>;
}
export default function App(){
    const [user,setUser]=useState<AuthUser|null>(null),[loading,setLoading]=useState(true);
    useEffect(()=>{let live=true;async function check(){
        if(!sessionStorage.getItem('access_token')){if(live)setLoading(false);return;}
        const exp=expiryTime();if(exp!==null&&exp<=Date.now()){clearSession();if(live)setLoading(false);return;}
        try{const r=await api.get<ApiResponse<AuthUser>>('/auth/me');if(live)setUser(r.data.data);}
        catch{if(live){clearSession();setUser(null);}}finally{if(live)setLoading(false);}
    }void check();return()=>{live=false;};},[]);
    async function logout(){try{await api.post('/auth/logout');}catch{/* bersihkan sesi lokal juga */}finally{clearSession();setUser(null);}}
    useEffect(()=>{if(!user)return;const exp=expiryTime();if(exp===null)return;
        const timer=setTimeout(()=>{clearSession();setUser(null);},Math.max(0,exp-Date.now()));
        return()=>clearTimeout(timer);
    },[user]);
    if(loading)return <div className="grid min-h-dvh place-items-center bg-app text-muted">Memuat aplikasi...</div>;
    const home=user?rolePages[user.role]?.path||'/login':'/login';
    return <BrowserRouter><Routes>
        <Route path="/queue-display" element={<QueueDisplayPage/>} />
        <Route path="/login" element={user?<Navigate to={home} replace/>:<LoginPage onLogin={setUser}/>} />
        {Object.entries(rolePages).map(([role,page])=><Route key={role} path={page.path} element={!user?<Navigate to="/login" replace/>:user.role!==role?<Navigate to={home} replace/>:<DashboardLayout user={user} onLogout={logout}/>}>
            <Route index element={user?(role==='SYSTEM_ADMIN'?<AdminHome user={user}/>:role==='REGISTRATION_ADMIN'?<RegistrationHome user={user}/>:role==='DOCTOR'?<DoctorHome user={user}/>:role==='PHARMACIST'?<PharmacyHome user={user}/>:role==='CASHIER'?<CashierHome user={user}/>:role==='CLINIC_HEAD'?<ClinicHeadHome user={user}/>:<StaffHome user={user}/>):null}/>
            {role==='SYSTEM_ADMIN'&&<><Route path="users" element={user?<UsersPage user={user} onProfileUpdate={updated=>{if(user.email!==updated.email){clearSession();setUser(null);}else setUser(updated);}}/>:null}/><Route path="doctors" element={<DoctorsPage/>}/><Route path="polyclinics" element={<MasterDataPage kind="polyclinics"/>}/><Route path="rooms" element={<MasterDataPage kind="rooms"/>}/><Route path="schedules" element={<SchedulesPage/>}/><Route path="services" element={<MedicalServicesPage/>}/><Route path="tariffs" element={<TariffsPage/>}/></>}
            {role==='REGISTRATION_ADMIN'&&<><Route path="visits" element={<RegistrationBoard/>}/><Route path="patients" element={<PatientsPage/>}/><Route path="schedules" element={<RegistrationSchedulesPage/>}/></>}
            {role==='DOCTOR'&&<><Route path="queue" element={user?<DoctorQueuePage user={user}/>:null}/><Route path="medical-records" element={<DoctorRecordsPage/>}/><Route path="medical-records/:visitId" element={<ExaminationPage/>}/><Route path="examinations/:visitId" element={<ExaminationPage/>}/></>}
            {role==='PHARMACIST'&&<><Route path="prescriptions" element={<PharmacyOrdersPage/>}/><Route path="prescriptions/:visitId" element={<PharmacyOrdersPage/>}/><Route path="inventory" element={<MedicinesPage/>}/><Route path="print/:visitId" element={<PharmacyPrintPage/>}/></>}
            {role==='CLINIC_HEAD'&&<Route path="reports/:kind" element={<ClinicHeadReportPage/>}/>}
            {role==='CASHIER'&&<><Route path="invoices" element={<CashierInvoicesPage/>}/><Route path="invoices/:visitId" element={<CashierInvoicesPage/>}/><Route path="payments" element={<CashierPaymentsPage/>}/><Route path="receipt/:visitId" element={<CashierReceiptPage/>}/><Route path="medical-document/:visitId" element={<CashierMedicalDocumentPage/>}/></>}
            <Route path="*" element={<Navigate to={page.path} replace/>}/>
        </Route>)}
        <Route path="*" element={<Navigate to={home} replace/>}/>
    </Routes></BrowserRouter>;
}
