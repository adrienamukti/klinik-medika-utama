import {useEffect,useRef,useState} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {ArrowLeft,Info,Printer,CheckCircle2} from 'lucide-react';
import {pharmacyApi,amountText} from './pharmacy.api';
import type {PharmacyOrder,Prescription} from './pharmacy.types';
import {errorMessage} from '../system-admin/user.api';

const printDate=()=>new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date());
const normalized=(v:string)=>(v||'').replace(/\s+/g,' ').trim();
// Format frekuensi untuk etiket: 1 kali sehari => 1 x sehari.
// Teks lainnya tetap dari dokter; jangan mengubah dosis secara otomatis.
function displayFrequency(frequency:string){
 const words:{[key:string]:string}={satu:'1',dua:'2',tiga:'3',empat:'4',lima:'5',enam:'6'};
 return normalized(frequency)
  .replace(/\b(satu|dua|tiga|empat|lima|enam)\s+kali\b/gi,(word:string)=>`${words[word.toLowerCase()]??word} x`)
  .replace(/\b(\d+)\s*kali\b/gi,'$1 x');
}
function Label({rx,order}:{rx:Prescription;order:PharmacyOrder}){
 const qty=rx.allocation?.dispenseQuantity??0;
 const selected=rx.allocation?.medicine;
 return <article className="pharmacy-label box-border bg-white text-black" aria-label={`Etiket ${rx.medicineName}`}>
   <header className="border-b border-black pb-1 text-center">
     <p className="text-[12px] font-extrabold leading-tight tracking-wide">KLINIK MEDIKA UTAMA</p>
     <p className="text-[8px] font-medium">ETIKET OBAT PASIEN</p>
   </header>
   <div className="mt-1 flex justify-between gap-2 text-[9px]"><span>Tanggal: {printDate()}</span><span>RM: {order.patient.medicalRecordNumber??'-'}</span></div>
   <p className="mt-1 text-[10px] leading-tight">Nama: <strong>{order.patient.fullName}</strong></p>
   <div className="my-1.5 border-y border-dashed border-black py-1">
     <div className="flex items-start justify-between gap-2">
       <p className="text-[11px] font-extrabold leading-tight">{selected?.name??rx.medicineName} {selected?.strength??rx.strength??''}</p>
       <p className="shrink-0 text-[10px] font-bold">{amountText(qty)} {rx.unit}</p>
     </div>
     {selected?.packageDescription&&<p className="mt-0.5 text-[8px]">Kemasan: {selected.packageDescription}</p>}
   </div>
   <p className="text-center text-[12px] font-extrabold leading-tight">{rx.dosage} · {displayFrequency(rx.frequency)}</p>
   <p className="mt-1 text-center text-[9px]">{rx.route}{rx.durationDays?` · ${rx.durationDays} hari`:''}</p>
   {rx.instructions&&<p className="mt-1 text-center text-[9px] leading-snug">{rx.instructions}</p>}
   <p className="mt-auto border-t border-black pt-1 text-center text-[8px]">Semoga lekas sembuh</p>
 </article>;
}
export default function PharmacyPrintPage(){
 const {visitId}=useParams();const [params]=useSearchParams();
 const kind=params.get('kind')==='outside'?'outside':'labels';
 const auto=params.get('auto')==='1';
 const [loaded,setLoaded]=useState<{visitId:string;order:PharmacyOrder|null;error:string}|null>(null);
 const [promptedVisitId,setPromptedVisitId]=useState('');
 const current=loaded?.visitId===visitId?loaded:null;
 const order=current?.order??null;
 const error=current?.error??'';
 const dialogPrompted=promptedVisitId===visitId;
 const autoOnce=useRef('');
 useEffect(()=>{
   if(!visitId)return;
   let active=true;
  void pharmacyApi.order(visitId).then(data=>{if(active)setLoaded({visitId,order:data,error:''});}).catch(e=>{if(active)setLoaded({visitId,order:null,error:errorMessage(e)});});
   return()=>{active=false;};
 },[visitId]);
 const items=order?.prescriptions.filter(rx=>kind==='labels'?(rx.allocation?.dispenseQuantity??0)>0:(rx.allocation?.outsideQuantity??0)>0)??[];
 useEffect(()=>{
   if(!auto||!order||!items.length)return;
   const key=`${order.visitId}-${kind}`;
   if(autoOnce.current===key)return;
   autoOnce.current=key;
   // Menunggu DOM etiket selesai dirender; Chrome akan menampilkan pilihan printer.
   // Tidak ada API browser yang memastikan kertas benar-benar telah dicetak.
  const timer=window.setTimeout(()=>{setPromptedVisitId(visitId??'');window.print();},550);
   return()=>window.clearTimeout(timer);
 },[auto,order,items.length,kind]);
 const style=kind==='labels'?`
 @page{size:95mm 62mm;margin:0}
 @media print{body *{visibility:hidden!important}#pharmacy-print-root,#pharmacy-print-root *{visibility:visible!important}
 #pharmacy-print-root{position:absolute!important;top:0!important;left:0!important;width:95mm!important;margin:0!important;padding:0!important;border:0!important;background:white!important}
 .pharmacy-label{width:95mm!important;height:62mm!important;padding:4mm!important;border:0!important;break-after:page;page-break-after:always;overflow:hidden!important}
 .pharmacy-label:last-child{break-after:auto;page-break-after:auto}
 .no-print{display:none!important}}
 `:`
 @page{size:A4;margin:13mm}
 @media print{body *{visibility:hidden!important}#pharmacy-print-root,#pharmacy-print-root *{visibility:visible!important}
 #pharmacy-print-root{position:absolute!important;top:0;left:0;width:100%!important;padding:0!important;border:0!important;background:white!important}
 .no-print{display:none!important}}
 `;
 return <div className="space-y-5">
   <style>{style}</style>
   <div className="no-print flex flex-wrap items-center justify-between gap-3">
     <Link className="inline-flex items-center gap-2 text-sm text-primary" to={`/pharmacy/prescriptions/${visitId}`}><ArrowLeft size={17}/> Kembali ke Detail Resep</Link>
    <button type="button" className="clinic-button flex items-center gap-2" disabled={!items.length} onClick={()=>{setPromptedVisitId(visitId??'');window.print();}}><Printer size={17}/> Buka Preview dan Pilih Printer</button>
   </div>
   {error&&<p role="alert" className="notice-error no-print">{error}</p>}
   {order&&items.length>0&&<div className="no-print rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
     <p className="flex items-center gap-2 font-bold"><Info size={17}/> {kind==='labels'?'Cetak etiket obat':'Cetak dokumen resep luar'} · {items.length} item</p>
     <p className="mt-1">{kind==='labels'?'Preview cetak akan terbuka otomatis. Pilih printer label dan pastikan ukuran kertas 95 × 62 mm atau sesuaikan pengaturan printer. Setiap obat dicetak satu label.':'Preview cetak akan terbuka otomatis. Pilih printer kertas A4.'}</p>
     <p className="mt-1">{dialogPrompted?'Setelah selesai mencetak dan memeriksa hasilnya, kembali ke Detail Resep untuk konfirmasi penyiapan.':'Jika dialog tidak muncul, klik tombol Buka Preview dan Pilih Printer.'}</p>
   </div>}
   <div id="pharmacy-print-root" className={kind==='labels'?'flex flex-wrap items-start gap-4':'rounded-xl border border-line bg-white p-6'}>
     {!order?<p>Memuat resep...</p>:items.length===0?<p>Belum ada item yang perlu dicetak.</p>:kind==='labels'?
       items.map(rx=><Label key={rx.id} rx={rx} order={order}/>):
       <div className="w-full text-black">
         <div className="border-b-2 border-slate-800 pb-3 text-center"><h1 className="text-xl font-bold">KLINIK MEDIKA UTAMA</h1><p className="text-sm font-semibold">DAFTAR OBAT YANG BELUM DILAYANI — RESEP LUAR</p></div>
         <dl className="mt-4 grid grid-cols-2 gap-2 text-sm"><div>Pasien: <strong>{order.patient.fullName}</strong></div><div>No. RM: <strong>{order.patient.medicalRecordNumber??'-'}</strong></div><div>Dokter: <strong>{order.doctor.fullName}</strong></div><div>Tanggal: <strong>{printDate()}</strong></div><div>Kunjungan: <strong>{order.visitNumber}</strong></div><div>Antrean: <strong>{order.queueNumber}</strong></div></dl>
         <div className="mt-5 space-y-3">{items.map((rx,i)=><section key={rx.id} className="break-inside-avoid rounded-lg border p-3 text-sm"><p className="font-bold">{i+1}. {rx.medicineName} {rx.strength??''}</p><p>Jumlah belum dilayani: <strong>{amountText(rx.allocation?.outsideQuantity??0)} {rx.unit}</strong></p><p>Dosis: {rx.dosage} · {displayFrequency(rx.frequency)}</p><p>Rute: {rx.route}{rx.durationDays?` · ${rx.durationDays} hari`:''}</p>{rx.instructions&&<p>Petunjuk: {rx.instructions}</p>}</section>)}</div>
         <p className="mt-6 border-t pt-4 text-sm"><strong>Catatan:</strong> Dokumen ini adalah daftar obat yang belum dilayani klinik, belum merupakan salinan resep yang sah. Perlu diperiksa dan disahkan petugas berwenang sebelum diberikan kepada pasien.</p>
         <p className="mt-12 text-right text-sm">Pengesahan Apoteker/Dokter: __________________</p>
       </div>}
   </div>
   {order&&items.length>0&&<div className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"><CheckCircle2 size={18}/><p>Setelah mencetak, periksa hasil fisiknya. Kembali ke detail dan centang konfirmasi penyiapan secara manual; menutup dialog Print bukan bukti cetak berhasil.</p></div>}
   <style>{`.pharmacy-label{display:flex;flex-direction:column;width:95mm;height:62mm;padding:4mm;border:1px solid #222;break-inside:avoid;page-break-inside:avoid;overflow:hidden;box-sizing:border-box;background:white}`}</style>
 </div>;
}
