import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Pencil, Plus, RefreshCw, Search, UserRoundCheck, UserRoundX, X } from 'lucide-react';
import api from '../../lib/api';
import type { ApiResponse } from '../auth/auth.types';
import { errorMessage } from './user.api';
import { StatusLabel } from './AdminHome';
import type { MedicalService } from './MedicalServicesPage';
import { digitsOnly, formatThousands, titleCaseName } from './pricing-format';

type Category = 'ADMINISTRATION'|'CONSULTATION'|'PROCEDURE'|'CERTIFICATE'|'MCU';
type Tariff = {
  id:string; code:string; name:string; category:Category; medicalServiceId:string|null;
  medicalService:{id:string;name:string;code:string;isActive:boolean}|null;
  amount:number; description:string|null; isActive:boolean;isDefault:boolean;applicableVisitType:string|null;includesConsultation:boolean;
};
type Form={name:string;category:Category;medicalServiceId:string;amount:string;description:string;isDefault:boolean;applicableVisitType:string;includesConsultation:boolean};
type DialogState={type:'create'}|{type:'edit';item:Tariff}|{type:'status';item:Tariff};
const labels:Record<Category,string>={ADMINISTRATION:'Administrasi',CONSULTATION:'Konsultasi',PROCEDURE:'Tindakan medis',CERTIFICATE:'Surat Keterangan Sehat',MCU:'Medical Check Up'};
const rupiah=new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0});
function TariffDialog({state,services,tariffs,close,saved}:{
  state:DialogState;services:MedicalService[];tariffs:Tariff[];close:()=>void;saved:(message:string)=>void;
}){
  const el=useRef<HTMLDialogElement>(null);
  const item='item' in state?state.item:undefined;
  const [data,setData]=useState<Form>(()=>({name:item?.name||'',category:item?.category||'ADMINISTRATION',medicalServiceId:item?.medicalServiceId||'',amount:item?String(item.amount):'',description:item?.description||'',isDefault:item?.isDefault??false,applicableVisitType:item?.applicableVisitType??'',includesConsultation:item?.includesConsultation??false}));
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const amountInput=useRef<HTMLInputElement>(null);
  const caretDigitPosition=useRef<number|null>(null);
  useEffect(()=>{const d=el.current;d?.showModal();return()=>d?.close();},[]);
  // Keep the typing cursor in place when a thousands separator is inserted.
  useLayoutEffect(()=>{
    if(caretDigitPosition.current===null||!amountInput.current)return;
    const input=amountInput.current;
    const digitsBefore=caretDigitPosition.current;
    let position=0,seen=0;
    while(position<input.value.length&&seen<digitsBefore){
      if(/[0-9]/.test(input.value[position]))seen++;
      position++;
    }
    if(document.activeElement===input)input.setSelectionRange(position,position);
    caretDigitPosition.current=null;
  });
  function field<K extends keyof Form>(key:K,value:Form[K]){setData(v=>({...v,[key]:value}));}
  function changeAmount(event:ChangeEvent<HTMLInputElement>){
    const beforeCaret=event.target.value.slice(0,event.target.selectionStart??event.target.value.length);
    caretDigitPosition.current=(beforeCaret.match(/[0-9]/g)||[]).length;
    field('amount',digitsOnly(event.target.value));
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;setBusy(true);setError('');
    try{
      if(state.type==='status'&&item){
        await api.patch(`/tariffs/${item.id}/status`,{isActive:!item.isActive});
        saved(`Tarif berhasil ${item.isActive?'dinonaktifkan':'diaktifkan'}.`);return;
      }
      if(!/^\d+$/.test(data.amount)||Number(data.amount)>1000000000){setError('Nominal harus bilangan bulat Rp0–Rp1.000.000.000.');return;}
      if(data.category==='PROCEDURE'&&!data.medicalServiceId){setError('Pilih tindakan medis.');return;}
      const payload={name:titleCaseName(data.name.trim()),category:data.category,
        medicalServiceId:data.category==='PROCEDURE'?data.medicalServiceId:null,
        amount:Number(data.amount),description:data.description.trim()||null,isDefault:data.isDefault,applicableVisitType:data.applicableVisitType||null,includesConsultation:data.includesConsultation};
      if(state.type==='edit'&&item) await api.put(`/tariffs/${item.id}`,payload);
      else await api.post('/tariffs',payload);
      saved('Master tarif berhasil disimpan.');
    }catch(err){setError(errorMessage(err));}finally{setBusy(false);}
  }
  const eligibleServices=services.filter(s=>(s.isActive||s.id===data.medicalServiceId)&&!tariffs.some(t=>t.medicalServiceId===s.id&&t.id!==item?.id));
  const title=state.type==='create'?'Tambah tarif':state.type==='edit'?'Ubah tarif':`${item?.isActive?'Nonaktifkan':'Aktifkan'} tarif`;
  return <dialog ref={el} className="clinic-dialog" aria-labelledby="tariff-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
    <form onSubmit={submit}>
      <header className="flex items-center justify-between border-b border-line px-5 py-4"><h2 id="tariff-title" className="text-lg font-semibold">{title}</h2><button type="button" className="icon-button" aria-label="Tutup" disabled={busy} onClick={close}><X size={18}/></button></header>
      <div className="space-y-4 p-5">
        {error&&<div className="notice-error" role="alert">{error}</div>}
        {state.type==='status'&&item?<p className="text-sm leading-6">Apakah Anda yakin ingin <strong>{item.isActive?'menonaktifkan':'mengaktifkan'}</strong> tarif <strong>{item.name}</strong>? Data tidak akan dihapus permanen.</p>:<>
          <label className="block"><span className="field-label">Kategori *</span><select className="clinic-input" value={data.category} onChange={e=>{const category=e.target.value as Category;setData(v=>({...v,category,medicalServiceId:category==='PROCEDURE'?v.medicalServiceId:'',isDefault:['ADMINISTRATION','CONSULTATION'].includes(category)?v.isDefault:false,includesConsultation:['MCU','CERTIFICATE'].includes(category)?v.includesConsultation:false,applicableVisitType:['ADMINISTRATION','CONSULTATION'].includes(category)?v.applicableVisitType:''}));}}>
            {(Object.keys(labels) as Category[]).map(c=><option key={c} value={c}>{labels[c]}</option>)}
          </select></label>
          <label className="block"><span className="field-label">Nama tarif *</span><input className="clinic-input" required minLength={3} maxLength={150} placeholder="Konsultasi Dokter Umum" value={data.name} onChange={e=>field('name',titleCaseName(e.target.value))}/></label>
          <p className="text-xs text-muted">Kode tarif dibuat otomatis oleh sistem saat data disimpan.</p>
          {data.category==='PROCEDURE'&&<label className="block"><span className="field-label">Tindakan medis *</span>
            <select className="clinic-input" required value={data.medicalServiceId} onChange={e=>field('medicalServiceId',e.target.value)}><option value="">Pilih tindakan medis</option>
              {eligibleServices.map(s=><option key={s.id} value={s.id} disabled={!s.isActive}>{s.name} ({s.code}){s.isActive?'':' (nonaktif)'}</option>)}
            </select><p className="mt-1 text-xs text-muted">Satu tindakan hanya dapat memiliki satu tarif.</p></label>}
          {['ADMINISTRATION','CONSULTATION'].includes(data.category)&&<label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={data.isDefault} onChange={e=>field('isDefault',e.target.checked)}/> Jadikan tarif default otomatis</label>}
          {['ADMINISTRATION','CONSULTATION'].includes(data.category)&&<label className="block"><span className="field-label">Berlaku untuk jenis kunjungan</span><select className="clinic-input" value={data.applicableVisitType} onChange={e=>field('applicableVisitType',e.target.value)}><option value="">Semua jenis yang sesuai</option><option value="SICK">Kunjungan Sakit</option><option value="EMERGENCY">Gawat Darurat</option><option value="MCU">MCU</option><option value="HEALTH_CERTIFICATE">Surat Keterangan Sehat</option></select></label>}
          {['CERTIFICATE','MCU'].includes(data.category)&&<label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={data.includesConsultation} onChange={e=>field('includesConsultation',e.target.checked)}/> Harga sudah termasuk pemeriksaan Dokter (hindari tagihan ganda)</label>}
          <label className="block"><span className="field-label">Nominal *</span>
            <div className="flex min-h-10 overflow-hidden rounded-lg border border-line bg-white text-sm text-ink transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <span className="flex items-center border-r border-line bg-app px-3 font-semibold" aria-hidden="true">Rp</span>
              <input ref={amountInput} className="w-full min-w-0 bg-transparent px-3 py-2 text-sm tabular-nums outline-none placeholder:text-muted/80" type="text" required inputMode="numeric" autoComplete="off" placeholder="0" value={formatThousands(data.amount)} onChange={changeAmount} aria-label="Nominal dalam rupiah" />
            </div>
          </label>
          <label className="block"><span className="field-label">Deskripsi (opsional)</span><textarea className="clinic-input min-h-20" rows={2} maxLength={500} value={data.description} onChange={e=>field('description',e.target.value)}/></label>
          <p className="rounded-xl bg-app p-3 text-xs leading-5 text-muted">Tarif baru berlaku untuk transaksi berikutnya. Pada modul tagihan, nominal akan disalin ke rincian transaksi supaya perubahan master tidak mengubah tagihan lama.</p>
        </>}
        <footer className="flex justify-end gap-2 border-t border-line pt-4"><button type="button" className="clinic-button-secondary" disabled={busy} onClick={close}>Batal</button>
          <button className={state.type==='status'&&item?.isActive?'clinic-button-danger':'clinic-button'} disabled={busy}>{busy?'Memproses...':state.type==='status'?'Ya, lanjutkan':'Simpan'}</button></footer>
      </div>
    </form>
  </dialog>;
}
export default function TariffsPage(){
  const [rows,setRows]=useState<Tariff[]>([]);const [services,setServices]=useState<MedicalService[]>([]);
  const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [notice,setNotice]=useState('');
  const [search,setSearch]=useState('');const [category,setCategory]=useState('all');const [status,setStatus]=useState('all');
  const [modal,setModal]=useState<DialogState|null>(null);const [reload,setReload]=useState(0);
  const refresh=()=>setReload(x=>x+1);
  useEffect(()=>{let live=true;setLoading(true);
    Promise.all([api.get<ApiResponse<Tariff[]>>('/tariffs'),api.get<ApiResponse<MedicalService[]>>('/medical-services')])
      .then(([t,s])=>{if(live){setRows(t.data.data);setServices(s.data.data);setError('');}})
      .catch(e=>{if(live)setError(errorMessage(e));}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[reload]);
  const active=rows.filter(x=>x.isActive).length;
  const filtered=rows.filter(x=>(category==='all'||x.category===category)&&(status==='all'||x.isActive===(status==='active'))&&
    [x.code,x.name,x.description||'',x.medicalService?.name||''].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="page-title">Master tarif</h1><p className="mt-1 text-sm text-muted">Atur administrasi default, pemeriksaan, tindakan, surat sehat, dan paket MCU.</p></div>
      <button className="clinic-button inline-flex items-center gap-2" onClick={()=>setModal({type:'create'})}><Plus size={16}/> Tambah tarif</button></header>
    {error&&<div className="notice-error" role="alert">{error} <button className="underline" onClick={refresh}>Coba lagi</button></div>}
    {notice&&<div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700" role="status">{notice}</div>}
    <div className="grid gap-3 sm:grid-cols-3">{[['Total tarif',rows.length],['Aktif',active],['Nonaktif',rows.length-active]].map(([label,value])=><div key={label} className="clinic-card p-5"><p className="text-sm text-muted">{label}</p><p className="mt-2 text-3xl font-semibold text-primary">{value}</p></div>)}</div>
    <section className="clinic-card overflow-hidden">
      <div className="flex flex-wrap gap-3 border-b border-line p-4"><label className="flex min-w-44 flex-1 items-center gap-2 rounded-xl border border-line px-3"><Search size={16} className="text-muted"/><input className="min-h-10 w-full bg-transparent text-sm outline-none" placeholder="Cari tarif" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <select className="clinic-input max-w-44" aria-label="Filter kategori" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Semua kategori</option>{(Object.keys(labels) as Category[]).map(c=><option key={c} value={c}>{labels[c]}</option>)}</select>
        <select className="clinic-input max-w-40" aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select>
        <button type="button" className="icon-button" aria-label="Muat ulang" onClick={refresh}><RefreshCw size={17}/></button></div>
      <div className="overflow-x-auto"><table className="clinic-table"><thead><tr><th>Kode</th><th>Nama tarif</th><th>Kategori</th><th>Nominal</th><th>Default / Paket</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        {filtered.map(item=><tr key={item.id}><td className="font-medium">{item.code}</td><td><p className="font-medium">{item.name}</p>{item.medicalService&&<p className="text-xs text-muted">{item.medicalService.name}</p>}</td>
          <td>{labels[item.category]}</td><td className="whitespace-nowrap font-medium">{rupiah.format(item.amount)}</td><td className="text-xs">{item.isDefault?'Default':item.includesConsultation?'Termasuk pemeriksaan':'—'}</td><td><StatusLabel active={item.isActive}/></td>
          <td><div className="flex gap-2"><button className="icon-button" title="Ubah" aria-label={`Ubah ${item.name}`} onClick={()=>setModal({type:'edit',item})}><Pencil size={16}/></button>
            <button className="icon-button" title="Ubah status" aria-label={`Ubah status ${item.name}`} onClick={()=>setModal({type:'status',item})}>{item.isActive?<UserRoundX size={17}/>:<UserRoundCheck size={17}/>}</button></div></td></tr>)}
        {!filtered.length&&<tr><td colSpan={7} className="py-8 text-center text-sm text-muted">{loading?'Memuat data...':'Belum ada data sesuai filter.'}</td></tr>}
      </tbody></table></div><div className="border-t border-line px-5 py-3 text-xs text-muted">Menampilkan {filtered.length} dari {rows.length} tarif</div>
    </section>
    {modal&&<TariffDialog key={modal.type+('item' in modal?modal.item.id:'')} state={modal} services={services} tariffs={rows} close={()=>setModal(null)} saved={msg=>{setModal(null);setNotice(msg);refresh();}}/>}
  </div>;
}
