import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { usersApi, errorMessage } from './user.api';
import type { RoleDetail } from './user.types';

export default function RolesPage() {
    const [roles, setRoles] = useState<RoleDetail[] | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        let live = true;
        usersApi.roles().then(data => { if (live) setRoles(data); }).catch(e => { if (live) setError(errorMessage(e)); });
        return () => { live = false; };
    }, []);
    return <div className="space-y-5">
        <header><h1 className="page-title">Role & hak akses</h1><p className="mt-1 text-sm text-muted">Pembagian kewenangan berdasarkan role petugas klinik.</p></header>
        {error && <div role="alert" className="notice-error">{error}</div>}
        {!roles && !error && <div className="clinic-card p-6 text-muted">Memuat role...</div>}
        <div className="grid gap-4 xl:grid-cols-2">{roles?.map(role => <section key={role.id} className="clinic-card p-5">
            <div className="flex items-start gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-sidebar text-primary"><ShieldCheck size={22} /></div><div className="min-w-0 flex-1"><h2 className="font-semibold">{role.description || role.name}</h2><p className="break-all text-xs text-muted">{role.name}</p></div><span className="rounded-full bg-app px-2.5 py-1 text-xs text-muted">{role.userCount} akun</span></div>
            <div className="mt-4 border-t border-line pt-3"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Hak akses saat ini</p><ul className="space-y-2">{role.permissions.map(permission => <li key={permission.code} className="flex items-start gap-2 text-sm"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />{permission.name}</li>)}</ul>{role.permissions.length === 0 && <p className="text-sm text-muted">Belum ada permission.</p>}</div>
        </section>)}</div>
        <p className="text-xs text-muted">Daftar hak akses akan bertambah saat modul lain diimplementasikan. Pengaturan permission melalui UI belum tersedia.</p>
    </div>;
}
