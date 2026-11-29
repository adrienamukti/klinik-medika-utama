import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Banknote,CalendarDays,CheckCircle2,Clock3,Pill,RefreshCw,ReceiptText} from 'lucide-react';
import type {AuthUser} from '../auth/auth.types';
import {errorMessage} from '../system-admin/user.api';
import {cashierApi,rupiah} from './cashier.api';
import type {CashierSummary} from './cashier.types';
export default function CashierHome({user}:{user:AuthUser}){
 const [data,setData]=useState<CashierSummary|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 async function load(){try{setData(await cashierApi.summary());setError('');}catch(e){setError(errorMessage(e));}finally{setLoading(false);}}
 useEffect(()=>{void load();const t=window.setInterval(()=>void load(),12000);return()=>window.clearInterval(t);},[]);
 const tiles=[{name:'Menunggu pembayaran',value:data?.waiting??0,icon:Clock3},{name:'Menunggu Farmasi',value:data?.pharmacyWaiting??0,icon:Pill},{name:'Transaksi lunas hari ini',value:data?.paidToday??0,icon:CheckCircle2}];
 return <div className="space-y-6">
 <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="page-title">Selamat datang, {user.fullName}</h1><p className="mt-1 text-sm text-muted">Kasir · Klinik Medika Utama</p></div><button className="clinic-button-secondary" type="button" disabled={loading} onClick={()=>void load()}><RefreshCw size={17}/> Muat ulang</button></header>
 {error&&<p className="notice-error" role="alert">{error}</p>}
 <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{tiles.map(x=>{const Icon=x.icon;return <article key={x.name} className="clinic-card p-5"><div className="flex items-center justify-between text-sm text-muted"><span>{x.name}</span><Icon size={19}/></div><p className="mt-3 text-3xl font-bold text-primary">{loading?'–':x.value}</p></article>;})}<article className="clinic-card p-5"><div className="flex items-center justify-between text-sm text-muted"><span>Pendapatan hari ini</span><Banknote size={19}/></div><p className="mt-3 text-2xl font-bold text-primary">{loading?'–':rupiah(data?.revenueToday??0)}</p></article></section>
 <section className="grid gap-4 lg:grid-cols-2"><Link to="/cashier/invoices" className="clinic-card flex items-center justify-between gap-3 p-6 hover:border-primary"><div><h2 className="text-lg font-bold">Tagihan pasien</h2><p className="mt-1 text-sm text-muted">Periksa rincian tindakan, tarif, dan obat sebelum konfirmasi pembayaran.</p></div><ArrowRight size={21} className="text-primary"/></Link><Link to="/cashier/payments" className="clinic-card flex items-center justify-between gap-3 p-6 hover:border-primary"><div><h2 className="text-lg font-bold">Riwayat pembayaran</h2><p className="mt-1 text-sm text-muted">Lihat pembayaran selesai dan cetak kuitansi pasien.</p></div><ReceiptText size={22} className="text-primary"/></Link></section>
 <section className="clinic-card p-5"><h2 className="flex items-center gap-2 text-base font-semibold"><CalendarDays size={18} className="text-primary"/> Alur loket Farmasi & Kasir</h2><p className="mt-2 text-sm leading-6 text-muted">Pasien dengan resep dipanggil sekali oleh Apoteker setelah obat siap. Kasir cukup menerima pembayaran tanpa panggilan baru. Setelah lunas, sistem membuka penyerahan obat di Farmasi. Pasien tanpa resep dapat langsung membayar setelah pemeriksaan selesai.</p></section>
 </div>;
}
