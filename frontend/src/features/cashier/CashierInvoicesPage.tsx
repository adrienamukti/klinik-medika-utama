import {useCallback,useEffect,useMemo,useState} from 'react';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {Banknote,CheckCircle2,ChevronRight,Clock3,FileText,LockKeyhole,Pill,Printer,RefreshCw,Search,ShoppingBasket,Wallet,AlertCircle} from 'lucide-react';
import ConfirmDialog from '../../components/ConfirmDialog';
import {cashierApi,visitDate,rupiah,visitLabel} from './cashier.api';
import type {CashierVisit,Line} from './cashier.types';
import {errorMessage} from '../system-admin/user.api';

const rowsCls='flex items-center justify-between gap-4 border-b border-line py-2 text-sm last:border-b-0';
const cashPicks=[50000,100000,200000,500000];
const moneyInput=(value:string)=>value.replace(/\D/g,'').slice(0,12);

export default function CashierInvoicesPage(){
 const navigate=useNavigate();const {visitId}=useParams<{visitId:string}>();
 const [visits,setVisits]=useState<CashierVisit[]>([]);
 const [detail,setDetail]=useState<CashierVisit|null>(null);
 const [search,setSearch]=useState('');const [filter,setFilter]=useState<'ready'|'pharmacy'|'paid'|'all'>('ready');
 const [loading,setLoading]=useState(true);const [detailLoading,setDetailLoading]=useState(false);
 const [busy,setBusy]=useState(false);const [confirmOpen,setConfirmOpen]=useState(false);const [error,setError]=useState('');
 const [cash,setCash]=useState('');
 const selectedId=visitId??'';
 const loadList=useCallback(async()=>{try{const data=await cashierApi.invoices();setVisits(data);setError('');}catch(e){setError(errorMessage(e));}finally{setLoading(false);}},[]);
 useEffect(()=>{void loadList();const timer=window.setInterval(()=>void loadList(),12000);return()=>window.clearInterval(timer);},[loadList]);
 useEffect(()=>{if(!selectedId){setDetail(null);return;}
  let alive=true;setDetailLoading(true);setDetail(null);setCash('');setError('');
  void cashierApi.detail(selectedId).then(data=>{if(!alive)return;setDetail(data);

  }).catch(e=>{if(alive)setError(errorMessage(e));}).finally(()=>{if(alive)setDetailLoading(false);});
  return()=>{alive=false;};
 },[selectedId]);
 const filtered=useMemo(()=>visits.filter(v=>{
  if(filter==='ready'&&(!v.canPay||!!v.invoice))return false;
  if(filter==='pharmacy'&&v.visitStatus!=='AWAITING_PHARMACY')return false;
  if(filter==='paid'&&!v.invoice)return false;
  const q=search.trim().toLowerCase();return [v.patient.name,v.patient.rm??'',v.queueNumber,v.visitNumber??'',v.invoice?.number??''].some(x=>x.toLowerCase().includes(q));
 }),[visits,filter,search]);
 const baseItems=detail?.baseItems??[];
 const subtotal=baseItems.reduce((sum,x)=>sum+x.lineTotal,0);
 const total=subtotal;
 const cashValue=Number(cash||0);
 const change=Math.max(0,cashValue-total);
 const hasRequired=!!detail?.baseItems?.some(x=>x.category==='ADMINISTRATION')&&(detail.serviceTariffName?detail.baseItems?.some(x=>x.category==='MCU'||x.category==='CERTIFICATE'):true)&&(detail.serviceIncludesConsultation||detail.baseItems?.some(x=>x.category==='CONSULTATION'));
 const canPay=!!detail&&hasRequired&&!detail.invoice&&detail.canPay&&detail.payerType==='SELF'&&
  Number.isSafeInteger(total)&&total>=0&&(total===0||cashValue>=total)&&!busy;
 const invoiceLines:Line[]=baseItems;
 async function submit(){if(!detail||!canPay)return;setBusy(true);setError('');try{
  await cashierApi.pay(detail.visitId,{method:total===0?'NO_CHARGE':'CASH',receivedAmount:total===0?0:cashValue,referenceNumber:null,payerConfirmed:false,expectedTotal:total});
  setConfirmOpen(false);await loadList();navigate(`/cashier/receipt/${detail.visitId}`,{state:{justPaid:true}});
 }catch(e){setError(errorMessage(e));setConfirmOpen(false);}finally{setBusy(false);}}
 return <div className="space-y-5">
  <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="page-title">Kasir · Pembayaran POS</h1><p className="mt-1 text-sm text-muted">Pilih pasien, periksa tagihan, terima uang tunai, lalu selesaikan pembayaran.</p></div>
   <button type="button" className="clinic-button-secondary" onClick={()=>void loadList()}><RefreshCw size={17}/> Segarkan daftar</button></header>
  {error&&<p role="alert" className="notice-error">{error}</p>}
  <section className="grid gap-4 xl:grid-cols-[minmax(310px,0.95fr)_minmax(0,1.65fr)]">
   <aside className="clinic-card self-start overflow-hidden"><div className="border-b border-line p-4"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Antrean Kasir</h2><span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-primary">{visits.filter(v=>v.canPay&&!v.invoice).length} siap</span></div>
    <label className="relative block"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><span className="sr-only">Cari pasien</span><input className="clinic-input pl-10" placeholder="Cari nama, RM, nomor antrean..." value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <div className="mt-3 flex flex-wrap gap-2">{([['ready','Siap bayar'],['pharmacy','Menunggu obat'],['paid','Lunas'],['all','Semua']] as const).map(([key,label])=><button key={key} type="button" onClick={()=>setFilter(key)} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${filter===key?'border-primary bg-teal-50 text-primary':'border-line text-muted hover:bg-app'}`}>{label}</button>)}</div>
   </div><div className="max-h-[640px] space-y-1 overflow-y-auto p-2">{loading&&<p className="p-6 text-center text-sm text-muted">Memuat antrean...</p>}{!loading&&!filtered.length&&<p className="p-6 text-center text-sm text-muted">Belum ada pasien pada filter ini.</p>}
    {filtered.map(v=><button key={v.visitId} type="button" onClick={()=>navigate(`/cashier/invoices/${v.visitId}`)} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${selectedId===v.visitId?'border-primary bg-teal-50':'border-transparent hover:border-line hover:bg-app'}`}>
     <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white text-sm font-extrabold text-primary shadow-sm">{v.queueNumber}</span><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{v.patient.name}</span><span className="block truncate text-xs text-muted">RM {v.patient.rm??'—'} · {v.polyclinic}</span><span className={`mt-1 block text-xs font-medium ${v.canPay&&!v.invoice?'text-emerald-700':'text-muted'}`}>{visitLabel(v)}</span></span><ChevronRight size={17} className="shrink-0 text-muted"/>
    </button>)}</div></aside>
   <div className="space-y-4">
    {!selectedId?<div className="clinic-card flex min-h-[470px] flex-col items-center justify-center gap-3 p-8 text-center"><ShoppingBasket size={42} className="text-primary"/><h2 className="text-lg font-bold">Pilih pasien untuk mulai transaksi</h2><p className="max-w-sm text-sm text-muted">Pasien dengan resep akan muncul siap dibayar setelah Apoteker menekan Obat Siap Diserahkan. Kasir tidak perlu memanggil pasien lagi.</p></div>
    :detailLoading?<div className="clinic-card p-10 text-center text-muted">Memuat rincian tagihan...</div>
    :!detail?<div className="clinic-card p-8 text-sm text-muted">Rincian pasien tidak tersedia. Muat ulang dan pilih kembali.</div>
    :<>
     <section className="clinic-card p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted">Tagihan pasien</p><h2 className="mt-1 text-xl font-bold">{detail.patient.name}</h2><p className="mt-1 text-sm text-muted">{detail.queueNumber} · RM {detail.patient.rm??'—'} · Kunjungan {detail.visitNumber??'—'}</p><p className="text-xs text-muted">Dokter {detail.doctor} · {detail.polyclinic} · {visitDate(detail.visitDate)}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${detail.invoice?'bg-emerald-50 text-emerald-700':detail.canPay?'bg-teal-50 text-primary':'bg-amber-50 text-amber-700'}`}>{visitLabel(detail)}</span></div>
      {detail.hasPrescription&&<p className="mt-3 flex items-center gap-2 rounded-lg bg-teal-50 p-3 text-xs text-teal-800"><Pill size={15}/> Obat sudah disiapkan: pasien dipanggil oleh Farmasi. Setelah lunas, Apoteker dapat menyerahkan obat.</p>}
      {detail.payerType!=='SELF'&&<p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><AlertCircle className="mr-1 inline" size={16}/> Pasien BPJS/asuransi: pembayaran penjamin belum terintegrasi, tidak dapat diproses sebagai pembayaran mandiri.</p>}
      {!detail.canPay&&!detail.invoice&&<p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><Clock3 className="mr-1 inline" size={16}/> Menunggu proses Farmasi selesai sebelum pembayaran.</p>}
     </section>
     {detail.invoice?<div className="clinic-card p-6 text-center"><CheckCircle2 size={34} className="mx-auto text-emerald-600"/><h2 className="mt-3 font-bold">Pembayaran sudah lunas</h2><p className="mt-1 text-sm text-muted">Tidak dapat dibayar dua kali.</p><Link to={`/cashier/receipt/${detail.visitId}`} className="clinic-button mt-4 inline-flex"><Printer size={17}/> Lihat / Cetak kuitansi</Link></div>
     :<>
      <section className="clinic-card p-5"><h3 className="flex items-center gap-2 font-bold"><FileText size={18} className="text-primary"/> Rincian layanan</h3>
       <p className="mt-3 rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">Tarif administrasi, jenis pemeriksaan Dokter, layanan MCU/Surat Sehat, tindakan, dan obat terisi otomatis dari data pelayanan. Kasir tidak dapat mengubah nominal.</p>
       <div className="mt-4 rounded-xl bg-app p-3">{invoiceLines.length?invoiceLines.map((x,i)=><div key={`${x.category}-${i}`} className={rowsCls}><span className="min-w-0 flex-1"><span className="block font-medium">{x.description}</span><span className="text-xs text-muted">{x.quantity} {x.unit} × {rupiah(x.unitPrice)}</span></span><strong className="whitespace-nowrap">{rupiah(x.lineTotal)}</strong></div>):<p className="text-sm text-muted">Belum ada komponen tagihan. Periksa pengaturan Master Tarif dan hasil pemeriksaan Dokter.</p>}
       {detail.outsideItems? <p className="mt-3 text-xs text-muted">{detail.outsideItems} obat resep luar tidak dibebankan pada tagihan klinik.</p>:null}</div>
       <div className="mt-4 flex items-center justify-between gap-3"><span className="font-semibold">TOTAL TAGIHAN</span><span className="text-2xl font-extrabold text-primary">{rupiah(total)}</span></div>
      </section>
      <section className="clinic-card p-5"><h3 className="flex items-center gap-2 font-bold"><Wallet size={18} className="text-primary"/> Metode pembayaran</h3><div className="mt-3 grid grid-cols-2 gap-3"><div className="rounded-xl border-2 border-primary bg-teal-50 p-4"><Banknote size={21} className="text-primary"/><p className="mt-2 font-bold">Tunai</p><p className="text-xs text-muted">Tersedia</p></div><button type="button" disabled aria-label="QRIS belum tersedia" className="cursor-not-allowed rounded-xl border border-dashed border-line bg-app p-4 text-left opacity-60"><LockKeyhole size={21}/><p className="mt-2 font-bold">QRIS</p><p className="text-xs text-muted">Segera hadir</p></button></div>
       <label className="mt-5 block"><span className="mb-1 block text-sm font-semibold">Uang diterima (Rp)</span><input className="clinic-input text-lg font-bold" inputMode="numeric" placeholder="Masukkan nominal uang" value={cash?new Intl.NumberFormat('id-ID').format(Number(cash)):''} onChange={e=>setCash(moneyInput(e.target.value))} disabled={!detail.canPay||detail.payerType!=='SELF'||total===0}/></label>
       <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="rounded-lg border border-line px-3 py-2 text-xs hover:bg-app" onClick={()=>setCash(String(total))} disabled={!detail.canPay}>Uang pas</button>{cashPicks.map(p=><button key={p} type="button" className="rounded-lg border border-line px-3 py-2 text-xs hover:bg-app" onClick={()=>setCash(String(p))} disabled={!detail.canPay||p<total}>{rupiah(p)}</button>)}</div>
       <div className="mt-5 flex items-center justify-between rounded-xl bg-emerald-50 p-4"><span className="font-semibold text-emerald-800">Kembalian</span><strong className="text-xl text-emerald-800">{rupiah(change)}</strong></div>
       {!!cash&&cashValue<total&&<p className="mt-2 text-sm text-red-700">Uang diterima kurang {rupiah(total-cashValue)}.</p>}
       <button type="button" disabled={!canPay} onClick={()=>setConfirmOpen(true)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-4 text-base font-bold text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"><CheckCircle2 size={21}/> {total===0?'Selesaikan tanpa tagihan':'Konfirmasi pembayaran tunai'}</button>
       <p className="mt-3 text-center text-xs text-muted">Pastikan uang telah diterima. Pembayaran tidak dapat diulang dan tidak memicu panggilan pasien dari Kasir.</p>
      </section>
     </>}
    </>}
   </div>
  </section>
  <ConfirmDialog open={confirmOpen} title="Konfirmasi pembayaran pasien" description={`Pastikan pembayaran untuk ${detail?.patient.name??'pasien'} sebesar ${rupiah(total)} sudah diterima. ${total>0?`Uang diterima ${rupiah(cashValue)}, kembalian ${rupiah(change)}.`:'Tagihan bernilai nol.'} Setelah dikonfirmasi, tagihan dinyatakan LUNAS dan tidak bisa dibayar kembali.`} confirmLabel="Ya, Konfirmasi Lunas" loading={busy} onCancel={()=>{if(!busy)setConfirmOpen(false);}} onConfirm={()=>void submit()}/>
 </div>;
}
