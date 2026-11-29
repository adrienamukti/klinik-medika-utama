import {useEffect,useRef,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import type {FormEvent,ReactNode} from 'react';
import {Search,Plus,Pencil,KeyRound,UserRoundCheck,UserRoundX,RefreshCw,X} from 'lucide-react';
import type {AuthUser} from '../auth/auth.types';
import type {RoleDetail,StaffUser,UserInput,AccountCredentials} from './user.types';
import {usersApi,errorMessage} from './user.api';
import {StatusLabel} from './AdminHome';
import AccountCredentialsDialog from './AccountCredentialsDialog';

type ModalState={type:'create';roleId?:string}|{type:'edit'|'reset'|'status';user:StaffUser};
type CredentialState={kind:'create'|'reset';credentials:AccountCredentials};

function Modal({title,onClose,busy,children}:{title:string;onClose:()=>void;busy:boolean;children:ReactNode}){
    const ref=useRef<HTMLDialogElement>(null);
    useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close();},[]);
    return <dialog ref={ref} className="clinic-dialog" aria-labelledby="modal-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <h2 id="modal-title" className="text-lg font-semibold">{title}</h2>
            <button className="icon-button" disabled={busy} type="button" onClick={onClose} aria-label="Tutup"><X size={19}/></button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
    </dialog>;
}
const emptyInput:UserInput={fullName:'',email:'',phone:'',roleId:'',gender:'',birthDate:'',domicileCity:'',joinedAt:'',strNumber:''};
function UserDialog({state,roles,currentUser,onClose,onSaved,onCredentials}:{
    state:ModalState;roles:RoleDetail[];currentUser:AuthUser;onClose:()=>void;
    onSaved:(message:string,updated?:StaffUser)=>void;
    onCredentials:(kind:'create'|'reset',credential:AccountCredentials)=>void;
}){
    const target=state.type==='create'?null:state.user;
    const accountForm=state.type==='create'||state.type==='edit';
    const [form,setForm]=useState<UserInput>(target?{
        fullName:target.fullName,email:target.email,phone:target.phone||'',roleId:target.role.id,
        gender:target.gender||'',birthDate:target.birthDate||'',domicileCity:target.domicileCity||'',
        joinedAt:target.joinedAt||'',strNumber:target.strNumber||'',
    }:{...emptyInput,roleId:state.type==='create'?(state.roleId??''):''});
    const [busy,setBusy]=useState(false),[error,setError]=useState('');
    const selectedRole=roles.find(role=>role.id===form.roleId)?.name;
    const hasStr=selectedRole==='DOCTOR'||selectedRole==='CLINIC_HEAD';
    function setField<K extends keyof UserInput>(key:K,value:UserInput[K]){
        setForm(old=>({...old,[key]:value}));
    }
    function changeRole(id:string){
        const role=roles.find(r=>r.id===id)?.name;
        setForm(old=>({...old,roleId:id,strNumber:role==='DOCTOR'||role==='CLINIC_HEAD'?old.strNumber:''}));
    }
    async function submit(event:FormEvent<HTMLFormElement>){
        event.preventDefault();setBusy(true);setError('');
        try{
            if(state.type==='create'){
                const result=await usersApi.create({...form,strNumber:hasStr?form.strNumber:''});
                onCredentials('create',result.credentials);
            }else if(state.type==='edit'){
                const updated=await usersApi.update(state.user.id,{...form,strNumber:hasStr?form.strNumber:''});
                onSaved('Data pengguna berhasil diperbarui.',updated);
            }else if(state.type==='reset'){
                const result=await usersApi.resetPassword(state.user.id);
                onCredentials('reset',result.credentials);
            }else{
                const updated=await usersApi.setStatus(state.user.id,!state.user.isActive);
                onSaved(updated.isActive?'Akun berhasil diaktifkan.':'Akun dinonaktifkan dan semua sesi dicabut.',updated);
            }
        }catch(e){setError(errorMessage(e));}finally{setBusy(false);}
    }
    const title=state.type==='create'?'Tambah pengguna':state.type==='edit'?'Ubah data pengguna':state.type==='reset'?'Konfirmasi reset password':target?.isActive?'Nonaktifkan akun':'Aktifkan akun';
    return <Modal title={title} busy={busy} onClose={onClose}>
        <form className="space-y-4" onSubmit={e=>void submit(e)}>
            {error&&<div className="notice-error" role="alert">{error}</div>}
            {accountForm&&<>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block sm:col-span-2"><span className="field-label">Nama lengkap *</span><input className="clinic-input" required minLength={2} maxLength={150} placeholder="Nama lengkap petugas" value={form.fullName} onChange={e=>setField('fullName',e.target.value)}/></label>
                    <label className="block"><span className="field-label">Role *</span><select className="clinic-input" required disabled={target?.id===currentUser.id} value={form.roleId} onChange={e=>changeRole(e.target.value)}><option value="">Pilih role</option>{roles.map(r=><option key={r.id} value={r.id}>{r.description||r.name}</option>)}</select></label>
                    <label className="block"><span className="field-label">Email *</span><input className="clinic-input" required type="email" maxLength={150} placeholder="nama@email.com" value={form.email} onChange={e=>setField('email',e.target.value)}/></label>
                    <label className="block"><span className="field-label">Nomor telepon</span><input className="clinic-input" maxLength={20} type="tel" placeholder="08xxxxxxxxxx" value={form.phone} onChange={e=>setField('phone',e.target.value)}/></label>
                    {hasStr&&<label className="block"><span className="field-label">Nomor STR</span><input className="clinic-input" maxLength={100} placeholder="Nomor STR (jika tersedia)" value={form.strNumber} onChange={e=>setField('strNumber',e.target.value)}/><small className="mt-1 block text-xs text-muted">Khusus dokter atau Kepala Klinik yang memiliki STR.</small></label>}
                </div>
                <div className="border-t border-line pt-4">
                    <h3 className="mb-3 text-sm font-semibold text-ink">Informasi identitas (opsional)</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block"><span className="field-label">Jenis kelamin</span><select className="clinic-input" value={form.gender} onChange={e=>setField('gender',e.target.value)}><option value="">Tidak diisi</option><option value="MALE">Laki-laki</option><option value="FEMALE">Perempuan</option></select></label>
                        <label className="block"><span className="field-label">Tanggal lahir</span><input className="clinic-input" type="date" value={form.birthDate} onChange={e=>setField('birthDate',e.target.value)}/></label>
                        <label className="block"><span className="field-label">Kota/kabupaten domisili</span><input className="clinic-input" maxLength={100} placeholder="Contoh: Bandung" value={form.domicileCity} onChange={e=>setField('domicileCity',e.target.value)}/></label>
                        <label className="block"><span className="field-label">Tanggal bergabung</span><input className="clinic-input" type="date" value={form.joinedAt} onChange={e=>setField('joinedAt',e.target.value)}/></label>
                    </div>
                </div>
                {state.type==='create'&&<p className="rounded-lg bg-app p-3 text-xs leading-5 text-muted">Password dibuat otomatis dari posisi, nama depan, serta karakter dan angka acak yang kuat. Tidak perlu mengisi password.</p>}
                {state.type==='edit'&&target?.id===currentUser.id&&<p className="text-xs text-muted">Role akun sendiri tidak dapat diubah. Mengubah email sendiri akan meminta login ulang.</p>}
            </>}
            {state.type==='reset'&&<div className="space-y-2 text-sm leading-6"><p>Apakah Anda yakin ingin mereset password akun <strong>{target?.fullName}</strong>?</p><p>Sistem akan membuat password baru secara otomatis. Bagian posisi dan nama tetap; bagian karakter/angka acak diganti. <strong>Semua sesi akun ini akan dicabut.</strong></p></div>}
            {state.type==='status'&&<p className="text-sm leading-6">{target?.isActive?'Nonaktifkan':'Aktifkan'} akun <strong>{target?.fullName}</strong>? {target?.isActive?'Akun tidak dapat login dan seluruh sesi aktif akan dicabut.':'Petugas dapat kembali login menggunakan akun yang ada.'}</p>}
            <div className="flex justify-end gap-2 pt-3"><button className="clinic-button-secondary" type="button" disabled={busy} onClick={onClose}>Batal</button>
                <button className={state.type==='status'&&target?.isActive?'clinic-button-danger':'clinic-button'} type="submit" disabled={busy}>{busy?'Memproses...':state.type==='reset'?'Ya, reset password':state.type==='create'?'Simpan pengguna':state.type==='status'?(target?.isActive?'Nonaktifkan':'Aktifkan'):'Simpan perubahan'}</button>
            </div>
        </form>
    </Modal>;
}
export default function UsersPage({user,onProfileUpdate}:{user:AuthUser;onProfileUpdate:(updated:AuthUser)=>void}){
    const [users,setUsers]=useState<StaffUser[]>([]),[roles,setRoles]=useState<RoleDetail[]>([]);
    const [searchParams,setSearchParams]=useSearchParams();
    const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
    const [search,setSearch]=useState(''),[roleFilter,setRoleFilter]=useState(''),[statusFilter,setStatusFilter]=useState('');
    const [modal,setModal]=useState<ModalState|null>(null);
    const [credentials,setCredentials]=useState<CredentialState|null>(null),[reload,setReload]=useState(0);
    useEffect(()=>{let active=true;
        Promise.all([usersApi.list(),usersApi.roles()]).then(([u,r])=>{if(active){setUsers(u);setRoles(r);setError('');}})
            .catch(e=>{if(active)setError(errorMessage(e));}).finally(()=>{if(active)setLoading(false);});
        return()=>{active=false;};
    },[reload]);
    // Deep-link dari menu Data Dokter: buka form akun yang sudah ada,
    // bukan membuat formulir identitas dokter duplikat.
    useEffect(()=>{
        if(loading || roles.length===0)return;
        const action=searchParams.get('action');
        if(!action)return;
        if(action==='create' && searchParams.get('role')==='DOCTOR'){
            const role=roles.find(r=>r.name==='DOCTOR');
            if(role){setRoleFilter(role.id);setModal({type:'create',roleId:role.id});}
        }else if(action==='edit'){
            const target=users.find(u=>u.id===searchParams.get('id') && u.role.name==='DOCTOR');
            if(target){setRoleFilter(target.role.id);setModal({type:'edit',user:target});}
        }
        setSearchParams({}, {replace:true});
    },[loading,roles,users,searchParams,setSearchParams]);
    function refresh(){setLoading(true);setReload(n=>n+1);}
    const filtered=users.filter(u=>{const term=search.trim().toLowerCase();
        return(!term||[u.fullName,u.email,u.phone||'',u.domicileCity||'',u.strNumber||''].some(s=>s.toLowerCase().includes(term)))
            &&(!roleFilter||u.role.id===roleFilter)&&(!statusFilter||u.isActive===(statusFilter==='active'));
    });
    function saved(message:string,updated?:StaffUser){
        setModal(null);setNotice(message);
        if(updated?.id===user.id)onProfileUpdate({...user,fullName:updated.fullName,email:updated.email});
        refresh();
    }
    function onCredentials(kind:'create'|'reset',credential:AccountCredentials){
        setModal(null);setCredentials({kind,credentials:credential});setNotice('');refresh();
    }
    return <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="page-title">Manajemen pengguna</h1><p className="mt-1 text-sm text-muted">Kelola identitas dan akses petugas klinik.</p></div><button className="clinic-button" type="button" disabled={loading||roles.length===0||!!credentials} onClick={()=>setModal({type:'create'})}><Plus size={18}/> Tambah pengguna</button></header>
        {notice&&<div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="Tutup pemberitahuan" type="button"><X size={16}/></button></div>}
        {error&&<div className="notice-error" role="alert">{error}</div>}
        <section className="clinic-card overflow-hidden"><div className="flex flex-wrap items-center gap-3 border-b border-line p-4 sm:p-5">
            <div className="relative min-w-[180px] flex-1"><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input aria-label="Cari pengguna" className="clinic-input pl-10" placeholder="Cari nama, email, atau STR..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
            <select className="clinic-input sm:w-auto" aria-label="Filter role" value={roleFilter} onChange={e=>setRoleFilter(e.target.value)}><option value="">Semua role</option>{roles.map(r=><option key={r.id} value={r.id}>{r.description||r.name}</option>)}</select>
            <select className="clinic-input sm:w-auto" aria-label="Filter status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select>
            <button type="button" className="icon-button border border-line bg-white" disabled={loading} onClick={refresh} aria-label="Muat ulang"><RefreshCw size={17}/></button>
        </div>
            <div className="overflow-x-auto"><table className="clinic-table min-w-[750px]"><thead><tr><th>Nama pengguna</th><th>Role</th><th>Kontak</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
                {!loading&&filtered.map(u=><tr key={u.id}><td><p className="font-medium">{u.fullName}{u.id===user.id&&<span className="ml-1 text-xs font-normal text-muted">(Anda)</span>}</p><p className="mt-0.5 text-xs text-muted">{u.email}</p></td><td>{u.role.description||u.role.name}{u.strNumber&&<p className="mt-1 text-xs text-muted">STR: {u.strNumber}</p>}</td><td><p>{u.phone||'—'}</p><p className="text-xs text-muted">{u.domicileCity||'—'}</p></td><td><StatusLabel active={u.isActive}/></td><td><div className="flex gap-1">
                    <button type="button" className="icon-button" title="Ubah data" aria-label={`Ubah ${u.fullName}`} onClick={()=>setModal({type:'edit',user:u})}><Pencil size={17}/></button>
                    <button type="button" className="icon-button" title={u.id===user.id?'Reset password akun sendiri tidak tersedia':'Reset password'} aria-label={`Reset password ${u.fullName}`} disabled={u.id===user.id} onClick={()=>setModal({type:'reset',user:u})}><KeyRound size={17}/></button>
                    <button type="button" className={`icon-button ${u.isActive?'text-red-700':'text-emerald-700'}`} title={u.isActive?'Nonaktifkan':'Aktifkan'} aria-label={`${u.isActive?'Nonaktifkan':'Aktifkan'} ${u.fullName}`} disabled={u.id===user.id} onClick={()=>setModal({type:'status',user:u})}>{u.isActive?<UserRoundX size={17}/>:<UserRoundCheck size={17}/>}</button>
                </div></td></tr>)}
                {(loading||filtered.length===0)&&<tr><td colSpan={5} className="py-10 text-center text-muted">{loading?'Memuat data pengguna...':error?'Data gagal dimuat.':'Tidak ada pengguna yang sesuai.'}</td></tr>}
            </tbody></table></div><div className="border-t border-line px-5 py-3 text-xs text-muted">Menampilkan {loading?'—':`${filtered.length} dari ${users.length}`} pengguna</div></section>
        {modal&&!credentials&&<UserDialog state={modal} roles={roles} currentUser={user} onClose={()=>setModal(null)} onSaved={saved} onCredentials={onCredentials}/>}
        {credentials&&<AccountCredentialsDialog kind={credentials.kind} credentials={credentials.credentials} onDone={()=>{setCredentials(null);setNotice(credentials.kind==='create'?'Akun berhasil ditambahkan.':'Password berhasil direset dan sesi lama dicabut.');}}/>}
    </div>;
}
