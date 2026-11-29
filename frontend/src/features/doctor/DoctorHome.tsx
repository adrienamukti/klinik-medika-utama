import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Activity,ClipboardList,Clock3,Stethoscope,Users,RefreshCw,BellRing,ArrowRight} from 'lucide-react';
import type {AuthUser} from '../auth/auth.types';
import {clinicDate,displayDate,registrationApi} from '../registration/registration.api';
import type {DoctorQueueData} from '../registration/registration.types';
import {errorMessage} from '../system-admin/user.api';
export default function DoctorHome({user}:{user:AuthUser}){
 const [data,setData]=useState<DoctorQueueData|null>(null),[error,setError]=useState('');
 async function load(){try{setData(await registrationApi.doctorQueue());setError('');}catch(e){setError(errorMessage(e));}}
 useEffect(()=>{void load();const interval=window.setInterval(()=>void load(),7000);return()=>window.clearInterval(interval);},[]);
 const visits=data?.visits||[];const current=visits.find(v=>v.queueStatus==='IN_EXAM')||visits.find(v=>v.queueStatus==='CALLED');
 const waitingCount=visits.filter(v=>v.queueStatus==='WAITING').length;
 const reminderVisible=Boolean(data&&waitingCount>0&&(!data.control.isReady||data.control.isPaused||!current));
 const reminderTitle=!data?.control.isReady?'Pasien sudah menunggu, segera mulai pelayanan':data.control.isPaused?'Pelayanan sedang dijeda':'Ada pasien yang menunggu dipanggil';
 const reminderMessage=!data?.control.isReady?'Nyatakan kesiapan terlebih dahulu agar sistem dapat memanggil pasien sesuai antrean.':data.control.isPaused?'Lanjutkan pelayanan saat dokter sudah siap menerima pasien berikutnya.':'Buka antrean untuk memanggil pasien berikutnya.';
 const stats=[{label:'Pasien hari ini',count:visits.length,Icon:Users},{label:'Menunggu',count:visits.filter(v=>v.queueStatus==='WAITING').length,Icon:Clock3},{label:'Di ruang periksa',count:visits.filter(v=>v.queueStatus==='IN_EXAM').length,Icon:Stethoscope},{label:'Selesai pemeriksaan',count:visits.filter(v=>v.queueStatus==='EXAM_DONE').length,Icon:ClipboardList}];
 return <div className="space-y-5"><header className="flex flex-wrap justify-between gap-3"><div><h1 className="page-title">Selamat datang, {user.fullName}</h1><p className="mt-1 text-sm text-muted">{displayDate(clinicDate())} · Klinik Medika Utama</p></div><button onClick={()=>void load()} className="icon-button" aria-label="Muat ulang"><RefreshCw size={18}/></button></header>
 {error&&<div className="notice-error" role="alert">{error}</div>}
 {reminderVisible&&<section role="status" aria-live="polite" className={`flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${data?.control.isPaused?'border-amber-200 bg-amber-50':'border-cyan-200 bg-cyan-50'}`}>
  <div className="flex items-start gap-3">
   <span className={`rounded-xl p-2 ${data?.control.isPaused?'bg-amber-100 text-amber-700':'bg-cyan-100 text-primary'}`}><BellRing size={21}/></span>
   <div>
    <p className="font-semibold text-ink">{reminderTitle}</p>
    <p className="mt-1 text-sm text-muted">{waitingCount} pasien menunggu pemeriksaan. {reminderMessage}</p>
   </div>
  </div>
  <Link to="/doctor/queue" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">
   Buka antrean <ArrowRight size={17}/>
  </Link>
 </section>}
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({label,count,Icon})=><section className="clinic-card p-5" key={label}><p className="flex items-center gap-2 text-sm text-muted"><Icon size={16}/>{label}</p><p className="mt-2 text-3xl font-semibold text-primary">{count}</p></section>)}</div>
 <div className="grid gap-4 lg:grid-cols-[1.3fr_.7fr]"><section className="clinic-card space-y-3 p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Pelayanan aktif</h2><span className={`rounded-lg px-3 py-1 text-xs font-semibold ${data?.control.isReady&&!data?.control.isPaused?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700'}`}>{!data?.control.isReady?'Belum siap':data.control.isPaused?'Sedang jeda':'Siap melayani'}</span></div>
 {current?<div className="rounded-xl bg-app p-4"><p className="text-lg font-semibold">{current.queueNumber} · {current.patient.fullName}</p><p className="mt-1 text-sm text-muted">{current.polyclinic.name} · {current.room.name} · {current.queueStatus==='IN_EXAM'?'Dalam pemeriksaan':'Sedang dipanggil'}</p><div className="mt-3 flex flex-wrap gap-2">{current.queueStatus==='IN_EXAM'&&<Link className="clinic-button" to={`/doctor/examinations/${current.id}`}>Buka pemeriksaan</Link>}<Link className="clinic-button-secondary" to="/doctor/queue">Kelola antrean</Link></div></div>:<p className="rounded-xl bg-app p-5 text-sm text-muted">Belum ada pasien aktif. Buka menu antrean untuk menyatakan siap atau menerima pasien.</p>}</section>
 <section className="clinic-card space-y-3 p-5"><h2 className="text-lg font-semibold">Menu dokter</h2><Link className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm font-medium text-primary hover:bg-app" to="/doctor/queue"><Activity size={18}/> Antrean pemeriksaan</Link><Link className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm font-medium text-primary hover:bg-app" to="/doctor/medical-records"><ClipboardList size={18}/> Rekam medis selesai</Link></section></div>
 </div>;
}
