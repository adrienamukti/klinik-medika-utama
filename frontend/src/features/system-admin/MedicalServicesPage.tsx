import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Pencil, Plus, RefreshCw, Search, UserRoundCheck, UserRoundX, X } from 'lucide-react';
import api from '../../lib/api';
import type { ApiResponse } from '../auth/auth.types';
import { errorMessage } from './user.api';
import { StatusLabel } from './AdminHome';
import { titleCaseName } from './pricing-format';

export type MedicalService = {
  id:string; code:string; name:string; description:string|null; isActive:boolean;
  tariff: { id:string; code:string; amount:number; isActive:boolean } | null;
};
type DialogState = {type:'create'} | {type:'edit';item:MedicalService} | {type:'status';item:MedicalService};
type Form = {name:string;description:string};
const rupiah = new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0});
function ActionDialog({state,close,saved}:{state:DialogState;close:()=>void;saved:(message:string)=>void}) {
  const el=useRef<HTMLDialogElement>(null);
  const item='item' in state?state.item:undefined;
  const [data,setData]=useState<Form>(()=>({name:item?.name||'',description:item?.description||''}));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{const d=el.current;d?.showModal();return()=>d?.close();},[]);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;setBusy(true);setError('');
    try{
      if(state.type==='status' && item){
        await api.patch(`/medical-services/${item.id}/status`,{isActive:!item.isActive});
        saved(`Tindakan ${item.name} berhasil ${item.isActive?'dinonaktifkan':'diaktifkan'}.`);return;
      }
      const payload={name:titleCaseName(data.name.trim()),description:data.description.trim()||null};
      if(state.type==='edit' && item) await api.put(`/medical-services/${item.id}`,payload);
      else await api.post('/medical-services',payload);
      saved('Data tindakan medis berhasil disimpan.');
    }catch(err){setError(errorMessage(err));}finally{setBusy(false);}
  }
  const title=state.type==='create'?'Tambah tindakan medis':state.type==='edit'?'Ubah tindakan medis':`${item?.isActive?'Nonaktifkan':'Aktifkan'} tindakan medis`;
  return <dialog ref={el} className="clinic-dialog" aria-labelledby="service-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
    <form onSubmit={submit}>
      <header className="flex items-center justify-between border-b border-line px-5 py-4"><h2 id="service-title" className="text-lg font-semibold">{title}</h2>
        <button type="button" className="icon-button" disabled={busy} aria-label="Tutup" onClick={close}><X size={18}/></button></header>
      <div className="space-y-4 p-5">
        {error&&<div className="notice-error" role="alert">{error}</div>}
        {state.type==='status'&&item?<p className="text-sm leading-6">Apakah Anda yakin ingin <strong>{item.isActive?'menonaktifkan':'mengaktifkan'}</strong> tindakan <strong>{item.name}</strong>? {item.isActive&&item.tariff?.isActive&&<span className="text-amber-700"> Tarif tindakan aktif harus dinonaktifkan terlebih dahulu.</span>}</p>:<>
          <label className="block"><span className="field-label">Nama tindakan *</span><input className="clinic-input" required minLength={3} maxLength={150} placeholder="Pemberian Injeksi" value={data.name} onChange={e=>setData({...data,name:titleCaseName(e.target.value)})}/></label>
          <p className="text-xs text-muted">Kode tindakan dibuat otomatis oleh sistem saat data disimpan.</p>
          <label className="block"><span className="field-label">Deskripsi (opsional)</span><textarea className="clinic-input min-h-24" rows={3} maxLength={500} value={data.description} onChange={e=>setData({...data,description:e.target.value})}/></label>
          <p className="rounded-xl bg-app p-3 text-xs text-muted">Biaya ditentukan melalui menu Master Tarif, bukan dari tindakan medis.</p>
        </>}
        <footer className="flex justify-end gap-2 border-t border-line pt-4"><button type="button" className="clinic-button-secondary" disabled={busy} onClick={close}>Batal</button>
          <button className={state.type==='status'&&item?.isActive?'clinic-button-danger':'clinic-button'} disabled={busy}>{busy?'Memproses...':state.type==='status'?'Ya, lanjutkan':'Simpan'}</button></footer>
      </div>
    </form>
  </dialog>;
}
export default function MedicalServicesPage(){
  const [items,setItems]=useState<MedicalService[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('all');
  const [modal,setModal]=useState<DialogState|null>(null);
  const [reload,setReload]=useState(0);
  useEffect(()=>{let live=true;setLoading(true);
    api.get<ApiResponse<MedicalService[]>>('/medical-services').then(r=>{if(live){setItems(r.data.data);setError('');}})
      .catch(e=>{if(live)setError(errorMessage(e));}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[reload]);
  const refresh=()=>setReload(x=>x+1);
  const filtered=items.filter(x=>(status==='all'||x.isActive===(status==='active'))&&
    [x.code,x.name,x.description||''].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  const active=items.filter(x=>x.isActive).length;
  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="page-title">Tindakan medis</h1><p className="mt-1 text-sm text-muted">Katalog tindakan klinis yang dapat dipilih dokter saat pemeriksaan.</p></div>
      <button className="clinic-button inline-flex items-center gap-2" onClick={()=>setModal({type:'create'})}><Plus size={16}/> Tambah tindakan</button></header>
    {error&&<div className="notice-error" role="alert">{error} <button className="underline" onClick={refresh}>Coba lagi</button></div>}
    {notice&&<div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700" role="status">{notice}</div>}
    <div className="grid gap-3 sm:grid-cols-3">{[['Total tindakan',items.length],['Aktif',active],['Nonaktif',items.length-active]].map(([label,value])=><div key={label} className="clinic-card p-5"><p className="text-sm text-muted">{label}</p><p className="mt-2 text-3xl font-semibold text-primary">{value}</p></div>)}</div>
    <section className="clinic-card overflow-hidden">
      <div className="flex flex-wrap gap-3 border-b border-line p-4"><label className="flex min-w-44 flex-1 items-center gap-2 rounded-xl border border-line px-3"><Search size={16} className="text-muted"/><input className="min-h-10 w-full bg-transparent text-sm outline-none" placeholder="Cari tindakan medis" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <select className="clinic-input max-w-40" aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select>
        <button type="button" className="icon-button" aria-label="Muat ulang" onClick={refresh}><RefreshCw size={17}/></button></div>
      <div className="overflow-x-auto"><table className="clinic-table"><thead><tr><th>Kode</th><th>Nama tindakan</th><th>Tarif terkait</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        {filtered.map(item=><tr key={item.id}><td className="font-medium">{item.code}</td><td><p className="font-medium">{item.name}</p><p className="text-xs text-muted">{item.description||'—'}</p></td>
          <td className="text-sm">{item.tariff?`${rupiah.format(item.tariff.amount)} (${item.tariff.isActive?'aktif':'nonaktif'})`:'Belum diatur'}</td><td><StatusLabel active={item.isActive}/></td>
          <td><div className="flex gap-2"><button className="icon-button" title="Ubah" aria-label={`Ubah ${item.name}`} onClick={()=>setModal({type:'edit',item})}><Pencil size={16}/></button>
            <button className="icon-button" title="Ubah status" aria-label={`Ubah status ${item.name}`} onClick={()=>setModal({type:'status',item})}>{item.isActive?<UserRoundX size={17}/>:<UserRoundCheck size={17}/>}</button></div></td></tr>)}
        {!filtered.length&&<tr><td colSpan={5} className="py-8 text-center text-sm text-muted">{loading?'Memuat data...':'Belum ada data sesuai filter.'}</td></tr>}
      </tbody></table></div><div className="border-t border-line px-5 py-3 text-xs text-muted">Menampilkan {filtered.length} dari {items.length} tindakan</div>
    </section>
    {modal&&<ActionDialog key={modal.type+('item' in modal?modal.item.id:'')} state={modal} close={()=>setModal(null)} saved={message=>{setModal(null);setNotice(message);refresh();}}/>}
  </div>;
}
