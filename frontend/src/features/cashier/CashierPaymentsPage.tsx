import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,Printer,RefreshCw,Search} from 'lucide-react';
import {cashierApi,methodLabel,rupiah,tanggal} from './cashier.api';
import type {CashierPaymentItem} from './cashier.types';
import {errorMessage} from '../system-admin/user.api';
export default function CashierPaymentsPage(){
 const [rows,setRows]=useState<CashierPaymentItem[]>([]);const [search,setSearch]=useState('');const [error,setError]=useState('');const [loading,setLoading]=useState(true);
 async function load(){try{setRows(await cashierApi.payments());setError('');}catch(e){setError(errorMessage(e));}finally{setLoading(false);}}
 useEffect(()=>{void load();},[]);
 const found=useMemo(()=>rows.filter(x=>[x.patientName,x.rm??'',x.queueNumber,x.visitNumber??'',x.invoiceNumber??''].some(s=>s.toLowerCase().includes(search.trim().toLowerCase()))),[rows,search]);
 return <div className="space-y-5"><header className="flex flex-wrap items-start justify-between gap-3"><div><Link to="/cashier/invoices" className="mb-2 inline-flex items-center gap-1 text-sm text-primary"><ArrowLeft size={16}/> Kembali ke Kasir</Link><h1 className="page-title">Riwayat pembayaran</h1><p className="mt-1 text-sm text-muted">Transaksi yang sudah lunas dan kuitansi yang bisa dicetak ulang.</p></div><button className="clinic-button-secondary" onClick={()=>void load()}><RefreshCw size={16}/> Segarkan</button></header>
 {error&&<p className="notice-error" role="alert">{error}</p>}
 <div className="clinic-card overflow-hidden"><div className="border-b border-line p-4"><label className="relative block max-w-lg"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input className="clinic-input pl-10" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari pasien, RM, nomor kuitansi..."/></label></div>
 <div className="overflow-x-auto"><table className="w-full min-w-[750px] text-left text-sm"><thead className="border-b border-line bg-app text-xs text-muted"><tr><th className="px-5 py-3">Kuitansi / tanggal</th><th className="px-4 py-3">Pasien</th><th className="px-4 py-3">Metode</th><th className="px-4 py-3 text-right">Nominal</th><th className="px-5 py-3 text-right">Aksi</th></tr></thead><tbody>{found.map(v=><tr key={v.visitId} className="border-b border-line last:border-0"><td className="px-5 py-4"><p className="font-semibold">{v.invoiceNumber??'—'}</p><p className="text-xs text-muted">{tanggal(v.paidAt)}</p></td><td className="px-4 py-4"><p className="font-semibold">{v.patientName}</p><p className="text-xs text-muted">RM {v.rm??'—'} · {v.queueNumber}</p></td><td className="px-4 py-4">{methodLabel[v.method]??v.method}</td><td className="px-4 py-4 text-right font-bold">{rupiah(v.total)}</td><td className="px-5 py-4 text-right"><Link className="inline-flex items-center gap-1 font-semibold text-primary" to={`/cashier/receipt/${v.visitId}`}><Printer size={16}/> Kuitansi</Link></td></tr>)}</tbody></table>{loading&&<p className="p-8 text-center text-sm text-muted">Memuat...</p>}{!loading&&!found.length&&<p className="p-8 text-center text-sm text-muted">Tidak ada transaksi yang cocok.</p>}</div></div>
 </div>;
}
