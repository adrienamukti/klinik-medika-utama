import {useEffect,useRef,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {ArrowLeft,Printer} from 'lucide-react';
import {cashierApi} from './cashier.api';
import type {MedicalDocumentResponse} from './cashier.api';
import {errorMessage} from '../system-admin/user.api';

const show=(value:unknown)=>value===null||value===undefined||String(value).trim()===''?'—':String(value);
const formatDate=(date:string)=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
const ageDate=(date:string|null)=>date?formatDate(date):'—';

export default function CashierMedicalDocumentPage(){
 const {visitId}=useParams<{visitId:string}>();
 const [data,setData]=useState<MedicalDocumentResponse|null>(null);
 const [error,setError]=useState('');
 const firstPrint=useRef(false);
 useEffect(()=>{let alive=true;if(!visitId)return;void cashierApi.medicalDocument(visitId).then(row=>{if(alive)setData(row);}).catch(e=>{if(alive)setError(errorMessage(e));});return()=>{alive=false;};},[visitId]);
 useEffect(()=>{if(!data||firstPrint.current)return;firstPrint.current=true;const timer=window.setTimeout(()=>window.print(),400);return()=>window.clearTimeout(timer);},[data]);
 const paper=data?.document??{};
 const isCertificate=data?.visitType==='HEALTH_CERTIFICATE';
 const vision=paper.colorVision==='NORMAL'?'Tidak buta warna':paper.colorVision==='ABNORMAL'?'Ada temuan pada pemeriksaan warna':'Tidak diperiksa';
 const bloodPressure=data?.vitals.systolicBloodPressure&&data.vitals.diastolicBloodPressure?`${data.vitals.systolicBloodPressure}/${data.vitals.diastolicBloodPressure} mmHg`:'—';
 return <div className="space-y-5">
  <style>{`@media print { @page {size:A4 portrait;margin:14mm 17mm} body * {visibility:hidden!important} #medical-document-print,#medical-document-print * {visibility:visible!important} #medical-document-print {visibility:visible!important;position:absolute!important;inset:0 auto auto 0!important;width:100%!important;max-width:none!important;min-height:0!important;box-shadow:none!important;border:none!important;margin:0!important;padding:0!important;background:#fff!important;color:#111!important;font-size:11pt!important} .medical-document-no-print {display:none!important} }`}</style>
  <div className="medical-document-no-print flex flex-wrap items-center justify-between gap-3"><Link to={`/cashier/receipt/${visitId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft size={18}/> Kembali ke kuitansi</Link><button className="clinic-button" disabled={!data} type="button" onClick={()=>window.print()}><Printer size={17}/> Cetak dokumen</button></div>
  {error&&<p role="alert" className="notice-error medical-document-no-print">{error}</p>}
  {!data&&!error&&<p className="medical-document-no-print text-sm text-muted">Memuat dokumen yang sudah disahkan Dokter...</p>}
  {data&&<article id="medical-document-print" className="mx-auto w-full max-w-[210mm] min-h-[270mm] bg-white px-8 py-9 text-[14px] leading-[1.55] text-slate-950 shadow-sm sm:border sm:border-line sm:px-14 sm:py-12">
   <header className="border-b-[3px] border-[#176b76] pb-4 text-center"><h1 className="text-[23px] font-extrabold tracking-wide text-[#174e5a]">KLINIK MEDIKA UTAMA</h1><p className="text-sm font-semibold">{data.clinicAddress}</p></header>
   <div className="mt-7 text-center"><h2 className="text-xl font-bold underline underline-offset-4">{isCertificate?'SURAT KETERANGAN SEHAT':'HASIL MEDICAL CHECK UP'}</h2><p className="text-sm">Nomor: {data.documentNumber}</p></div>
   <p className="mt-6 text-justify">{isCertificate?'Yang bertanda tangan di bawah ini, Dokter Pemeriksa Klinik Medika Utama, menerangkan bahwa pasien dengan identitas berikut telah menjalani pemeriksaan kesehatan:':'Berikut adalah hasil pemeriksaan Medical Check Up yang telah diisi dan disahkan oleh Dokter Pemeriksa Klinik Medika Utama:'}</p>
   <section className="mt-4"><h3 className="mb-2 font-bold underline">Identitas Pasien</h3><dl className="grid grid-cols-[150px_1fr] gap-y-1"><dt>Nama</dt><dd>: {data.patient.fullName}</dd><dt>Jenis Kelamin</dt><dd>: {data.patient.gender==='MALE'?'Laki-laki':'Perempuan'}</dd><dt>Tempat, Tanggal Lahir</dt><dd>: {[data.patient.birthPlace,ageDate(data.patient.birthDate)].filter(x=>x&&x!=='—').join(', ')||'—'}</dd><dt>Alamat</dt><dd>: {show(data.patient.address)}</dd><dt>Nomor Rekam Medis</dt><dd>: {data.patient.medicalRecordNumber||'—'}</dd></dl></section>
   <section className="mt-6"><h3 className="mb-3 font-bold underline">Hasil Pemeriksaan</h3><div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
    <p>Berat badan: <strong>{data.vitals.weightKg??'—'} kg</strong></p><p>Tekanan darah: <strong>{bloodPressure}</strong></p>
    <p>Tinggi badan: <strong>{data.vitals.heightCm??'—'} cm</strong></p><p>Nadi: <strong>{data.vitals.pulseBpm??'—'} x/menit</strong></p>
    <p>Suhu tubuh: <strong>{data.vitals.temperatureCelsius??'—'} °C</strong></p><p>Frekuensi napas: <strong>{data.vitals.respiratoryRate??'—'} x/menit</strong></p>
    {isCertificate&&<p className="col-span-2">Pemeriksaan buta warna: <strong>{vision}</strong></p>}
   </div><div className="mt-4"><p className="font-semibold">Hasil pemeriksaan fisik</p><p className="whitespace-pre-wrap">{show(paper.physicalExam)}</p></div>
    {!isCertificate&&<div className="mt-4"><p className="font-semibold">Pemeriksaan penunjang / hasil tambahan</p><p className="whitespace-pre-wrap">{show(paper.investigations)}</p></div>}
    {isCertificate&&Boolean(paper.remarks)&&<div className="mt-4"><p className="font-semibold">Catatan tambahan</p><p className="whitespace-pre-wrap">{show(paper.remarks)}</p></div>}
    {!isCertificate&&<div className="mt-4"><p className="font-semibold">Rekomendasi</p><p className="whitespace-pre-wrap">{show(paper.recommendations)}</p></div>}
    <div className="mt-4"><p className="font-semibold">Keperluan</p><p>{show(data.purpose)}</p></div>
   </section>
   <section className="mt-8 break-inside-avoid"><h3 className="mb-2 font-bold underline">Kesimpulan Pemeriksaan</h3><p className="whitespace-pre-wrap text-justify">{show(paper.conclusion)}</p></section>
   <section className="mt-9 flex justify-end break-inside-avoid"><div className="w-[240px] text-center"><p>Bandung, {formatDate(data.date)}</p><p className="mt-1">Dokter Pemeriksa,</p><div className="h-[105px]" aria-label="Ruang kosong untuk tanda tangan dan stempel manual"/><p className="font-semibold underline">{data.doctorName}</p><p>No. SIP</p></div></section>
  </article>}
  {data&&<p className="medical-document-no-print text-center text-xs text-muted">Setelah dicetak, surat perlu ditandatangani serta dicap secara manual oleh petugas berwenang. Nomor SIP tidak diisi oleh sistem.</p>}
 </div>;
}
