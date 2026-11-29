import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Users, Stethoscope, Building2, DoorOpen, CalendarDays, ClipboardList, Banknote } from 'lucide-react';
import type { AuthUser } from '../auth/auth.types';
import type { StaffUser } from './user.types';
import { usersApi, errorMessage } from './user.api';

export function StatusLabel({ active }: { active: boolean }) {
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{active ? 'Aktif' : 'Nonaktif'}</span>;
}

export function formatDate() {
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(new Date());
}

export default function AdminHome({ user }: { user: AuthUser }) {
    const [users, setUsers] = useState<StaffUser[] | null>(null);
    const [error, setError] = useState('');
    const [reload, setReload] = useState(0);
    useEffect(() => {
        let live = true;
        usersApi.list().then(data => { if (live) { setUsers(data); setError(''); } })
            .catch(e => { if (live) setError(errorMessage(e)); });
        return () => { live = false; };
    }, [reload]);
    const active = users?.filter(u => u.isActive).length;
    const stats = [
        { label: 'Total pengguna', value: users?.length, hint: 'Seluruh akun petugas', color: 'text-ink' },
        { label: 'Pengguna aktif', value: active, hint: 'Dapat mengakses sistem', color: 'text-emerald-700' },
        { label: 'Pengguna nonaktif', value: users && active !== undefined ? users.length - active : undefined, hint: 'Akses dinonaktifkan', color: 'text-amber-700' },
    ];
    return <div className="space-y-6">
        <header><h1 className="page-title">Selamat datang, {user.fullName}</h1><p className="mt-1 text-sm text-muted">{formatDate()} · Klinik Medika Utama</p></header>
        {error && <div role="alert" className="notice-error">{error} <button onClick={() => setReload(n => n + 1)} className="font-semibold underline">Coba lagi</button></div>}
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Ringkasan pengguna">
            {stats.map(s => <div key={s.label} className="clinic-card p-5"><p className="text-sm text-muted">{s.label}</p><p className={`mt-2 text-3xl font-semibold tracking-tight ${s.color}`}>{s.value ?? '—'}</p><p className="mt-1 text-xs text-muted">{s.hint}</p></div>)}
        </section>
        <section><p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Pengelolaan sistem</p><div className="grid gap-3 sm:grid-cols-2">
            {[{ path: 'users', label: 'Manajemen pengguna', icon: Users, desc: 'Kelola akun petugas klinik' }, { path: 'doctors', label: 'Data dokter', icon: Stethoscope, desc: 'Lihat profil dokter dan nomor STR' }, { path: 'polyclinics', label: 'Data poli', icon: Building2, desc: 'Kelola poli pelayanan klinik' }, { path: 'rooms', label: 'Data ruangan', icon: DoorOpen, desc: 'Kelola ruang pemeriksaan dan loket' }, { path: 'schedules', label: 'Jadwal praktik', icon: CalendarDays, desc: 'Atur dokter, poli, ruangan, hari, dan jam praktik' }, { path: 'services', label: 'Tindakan medis', icon: ClipboardList, desc: 'Kelola katalog tindakan klinis' }, { path: 'tariffs', label: 'Master tarif', icon: Banknote, desc: 'Atur biaya administrasi, konsultasi, dan tindakan' }].map(item => <Link key={item.path} to={item.path} className="clinic-card flex items-center gap-4 p-5 hover:border-primary"><item.icon size={23} className="shrink-0 text-primary" /><div className="flex-1"><p className="font-medium">{item.label}</p><p className="mt-1 text-sm text-muted">{item.desc}</p></div><ArrowRight size={17} className="text-primary" /></Link>)}
        </div></section>
        <section className="clinic-card overflow-hidden"><header className="flex flex-wrap items-center justify-between gap-3 p-5"><h2 className="text-lg font-semibold">Pengguna terbaru</h2><Link className="flex items-center gap-1 text-sm font-medium text-primary hover:underline" to="users">Lihat semua <ArrowRight size={15} /></Link></header>
            <div className="overflow-x-auto"><table className="clinic-table"><thead><tr><th>Nama pengguna</th><th>Role</th><th>Status</th></tr></thead><tbody>
                {users?.slice(0, 6).map(u => <tr key={u.id}><td><p className="font-medium">{u.fullName}</p><p className="text-xs text-muted">{u.email}</p></td><td>{u.role.description || u.role.name}</td><td><StatusLabel active={u.isActive} /></td></tr>)}
                {(!users || users.length === 0) && <tr><td colSpan={3} className="text-center text-muted">{error ? 'Data gagal dimuat.' : users ? 'Belum ada pengguna.' : 'Memuat data...'}</td></tr>}
            </tbody></table></div>
        </section>
    </div>;
}
