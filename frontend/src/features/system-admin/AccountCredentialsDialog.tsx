import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ShieldAlert } from 'lucide-react';
import type { AccountCredentials } from './user.types';

function fallbackCopy(text:string) {
    const node=document.createElement('textarea');
    node.value=text;node.style.position='fixed';node.style.left='-9999px';
    document.body.appendChild(node);node.focus();node.select();
    const copied=document.execCommand('copy');node.remove();
    if(!copied)throw new Error('Peramban menolak penyalinan.');
}
export default function AccountCredentialsDialog({credentials,onDone,kind}:{credentials:AccountCredentials;onDone:()=>void;kind:"create"|"reset"}){
    const dialogRef=useRef<HTMLDialogElement>(null);
    const [copied,setCopied]=useState(false);
    const [error,setError]=useState('');
    useEffect(()=>{
        const dlg=dialogRef.current;dlg?.showModal();
        // Browser tidak bisa melarang refresh/close secara mutlak; prompt ini hanya peringatan.
        const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
        window.addEventListener('beforeunload',warn);
        return()=>{window.removeEventListener('beforeunload',warn);dlg?.close();};
    },[]);
    const text=`INFORMASI AKUN KLINIK MEDIKA UTAMA\nNama: ${credentials.fullName}\nRole: ${credentials.role}\nEmail: ${credentials.email}\nPassword: ${credentials.password}`;
    async function copy(){
        setError('');
        try{
            if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
            else fallbackCopy(text);
            setCopied(true);
        }catch{
            // Browser menolak Clipboard API: coba alternatif manual programatis.
            try{fallbackCopy(text);setCopied(true);}catch{setError('Gagal menyalin. Pastikan clipboard diizinkan di browser lalu coba lagi.');}
        }
    }
    return <dialog ref={dialogRef} className="clinic-dialog" aria-labelledby="credential-title" onCancel={e=>e.preventDefault()} onClick={e=>{if(e.target===e.currentTarget)e.preventDefault();}}>
        <div className="max-w-lg space-y-4 p-5 sm:p-6">
            <div className="flex items-start gap-3"><ShieldAlert className="mt-1 shrink-0 text-primary" size={24}/><div>
                <h2 id="credential-title" className="text-lg font-semibold text-ink">{kind === "create" ? "Akun berhasil dibuat" : "Password berhasil direset"}</h2>
                <p className="mt-1 text-sm text-muted">Salin dan berikan kredensial secara pribadi kepada petugas. Password ini hanya tampil satu kali.</p>
            </div></div>
            <div className="rounded-lg border border-line bg-app p-4 text-sm">
                <p><span className="text-muted">Nama:</span> <strong>{credentials.fullName}</strong></p>
                <p className="mt-2"><span className="text-muted">Role:</span> {credentials.role}</p>
                <p className="mt-2"><span className="text-muted">Email:</span> {credentials.email}</p>
                <p className="mt-2 break-all"><span className="text-muted">Password:</span> <strong>{credentials.password}</strong></p>
            </div>
            {error&&<div className="notice-error" role="alert">{error}</div>}
            <p className="text-xs leading-5 text-muted">Tombol Selesai baru tersedia setelah sistem menerima konfirmasi berhasil menyalin ke clipboard. Jangan menyalin kredensial ke perangkat bersama atau kanal publik.</p>
            <div className="flex justify-end gap-2">
                <button className="clinic-button-secondary" type="button" onClick={()=>void copy()}><Copy size={16}/> {copied?'Salin ulang':'Salin informasi akun'}</button>
                {copied&&<button type="button" className="clinic-button" onClick={onDone}><Check size={16}/> Selesai</button>}
            </div>
        </div>
    </dialog>;
}
