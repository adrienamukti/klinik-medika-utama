import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Eye, Pencil, Plus, RefreshCw, Search, Stethoscope, UserRoundCheck, UserRoundX, X } from 'lucide-react';
import api from '../../lib/api';
import type { ApiResponse } from '../auth/auth.types';
import type { StaffUser } from './user.types';
import { errorMessage } from './user.api';
import { StatusLabel } from './AdminHome';

async function loadDoctors(): Promise<StaffUser[]> {
    const response = await api.get<ApiResponse<StaffUser[]>>('/doctors');
    return response.data.data;
}
function toDate(value: string | null): string {
    if (!value) return '—';
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    }).format(date);
}
function DetailDialog({ doctor, onClose }: { doctor: StaffUser; onClose: () => void }) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current;
        dialog?.showModal();
        return () => dialog?.close();
    }, []);
    const fields: [string, string][] = [
        ['Nama lengkap', doctor.fullName],
        ['Email', doctor.email],
        ['Nomor telepon', doctor.phone ?? '—'],
        ['Nomor STR', doctor.strNumber ?? 'Belum diisi'],
        ['Jenis kelamin', doctor.gender === 'MALE' ? 'Laki-laki' : doctor.gender === 'FEMALE' ? 'Perempuan' : '—'],
        ['Tanggal lahir', toDate(doctor.birthDate)],
        ['Domisili', doctor.domicileCity ?? '—'],
        ['Tanggal bergabung', toDate(doctor.joinedAt)],
    ];
    return <dialog ref={ref} className="clinic-dialog" aria-labelledby="doctor-detail-title" onCancel={event => { event.preventDefault(); onClose(); }}>
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <div>
                <h2 id="doctor-detail-title" className="text-lg font-semibold text-ink">Detail dokter</h2>
                <p className="mt-1 text-xs text-muted">Data bersumber dari Manajemen Pengguna</p>
            </div>
            <button type="button" className="icon-button" aria-label="Tutup detail" onClick={onClose}><X size={20} /></button>
        </header>
        <div className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-3 rounded-xl bg-app p-4">
                <div className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-white"><Stethoscope size={21} /></div>
                <div className="min-w-0 flex-1"><p className="truncate font-semibold text-ink">{doctor.fullName}</p><p className="text-sm text-muted">Dokter</p></div>
                <StatusLabel active={doctor.isActive} />
            </div>
            <dl className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                {fields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="mb-1 text-xs text-muted">{label}</dt><dd className="break-words text-sm font-medium text-ink">{value}</dd></div>)}
            </dl>
            <p className="rounded-xl border border-line bg-app p-3 text-xs leading-5 text-muted">Nomor STR merupakan informasi yang diinput Administrator Sistem. Sistem belum melakukan verifikasi ke sumber registrasi profesi eksternal.</p>
            <footer className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                <button type="button" className="clinic-button-secondary" onClick={onClose}>Tutup</button>
                <Link className="clinic-button" to={`/system-admin/users?action=edit&id=${encodeURIComponent(doctor.id)}`} onClick={onClose}><Pencil size={16} /> Ubah di Manajemen Pengguna</Link>
            </footer>
        </div>
    </dialog>;
}

export default function DoctorsPage() {
    const [doctors, setDoctors] = useState<StaffUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [selected, setSelected] = useState<StaffUser | null>(null);
    const [reload, setReload] = useState(0);
    useEffect(() => {
        let active = true;
        loadDoctors()
            .then(data => { if (active) { setDoctors(data); setError(''); } })
            .catch(reason => { if (active) setError(errorMessage(reason)); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [reload]);
    const activeCount = doctors.filter(doctor => doctor.isActive).length;
    const query = search.trim().toLowerCase();
    const filtered = doctors.filter(doctor =>
        (status === 'all' || doctor.isActive === (status === 'active')) &&
        (!query || [doctor.fullName, doctor.email, doctor.phone ?? '', doctor.strNumber ?? '']
            .some(value => value.toLowerCase().includes(query)))
    );
    function refresh() { setLoading(true); setReload(value => value + 1); }
    return <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
                <h1 className="page-title">Data dokter</h1>
                <p className="mt-1 text-sm text-muted">Informasi dokter yang telah mempunyai akun di Klinik Medika Utama.</p>
            </div>
            <Link to="/system-admin/users?action=create&role=DOCTOR" className="clinic-button"><Plus size={18} /> Tambah dokter</Link>
        </header>
        <section className="grid gap-3 sm:grid-cols-3" aria-label="Ringkasan dokter">
            {[
                { label: 'Total dokter', value: doctors.length, hint: 'Akun dengan role Dokter', icon: Stethoscope },
                { label: 'Dokter aktif', value: activeCount, hint: 'Dapat mengakses sistem', icon: UserRoundCheck },
                { label: 'Dokter nonaktif', value: doctors.length - activeCount, hint: 'Akun tidak dapat login', icon: UserRoundX },
            ].map(item => <div key={item.label} className="clinic-card flex items-center gap-4 p-5">
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-app text-primary"><item.icon size={22}/></div>
                <div><p className="text-sm text-muted">{item.label}</p><p className="mt-1 text-2xl font-semibold text-ink">{loading ? '—' : item.value}</p><p className="mt-1 text-xs text-muted">{item.hint}</p></div>
            </div>)}
        </section>
        <section className="clinic-card overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><ClipboardList size={19} className="text-primary"/> Daftar dokter</h2>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <div className="relative min-w-[175px] flex-1 sm:w-64 sm:flex-none">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/>
                        <input className="clinic-input pl-10" aria-label="Cari dokter" placeholder="Cari nama, email, STR..." value={search} onChange={event => setSearch(event.target.value)}/>
                    </div>
                    <select className="clinic-input w-auto" aria-label="Filter status dokter" value={status} onChange={event => setStatus(event.target.value)}>
                        <option value="all">Semua status</option>
                        <option value="active">Aktif</option>
                        <option value="inactive">Nonaktif</option>
                    </select>
                    <button type="button" className="icon-button border border-line bg-white" aria-label="Muat ulang data dokter" title="Muat ulang" disabled={loading} onClick={refresh}><RefreshCw size={17}/></button>
                </div>
            </header>
            {error && <div className="notice-error m-4" role="alert">{error} <button type="button" className="font-semibold underline" onClick={refresh}>Coba lagi</button></div>}
            <div className="overflow-x-auto"><table className="clinic-table min-w-[730px]">
                <thead><tr><th>Nama dokter</th><th>Nomor STR</th><th>Kontak</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>{!loading && filtered.map(doctor => <tr key={doctor.id}>
                    <td><p className="font-medium text-ink">{doctor.fullName}</p><p className="mt-0.5 text-xs text-muted">Bergabung: {toDate(doctor.joinedAt)}</p></td>
                    <td>{doctor.strNumber ? <span className="break-all text-sm">{doctor.strNumber}</span> : <span className="text-xs text-muted">Belum diisi</span>}</td>
                    <td><p className="break-all text-sm">{doctor.email}</p><p className="text-xs text-muted">{doctor.phone || '—'}</p></td>
                    <td><StatusLabel active={doctor.isActive}/></td>
                    <td><div className="flex items-center gap-1">
                        <button type="button" className="icon-button" title="Lihat detail" aria-label={`Lihat detail ${doctor.fullName}`} onClick={() => setSelected(doctor)}><Eye size={17}/></button>
                        <Link className="icon-button" title="Ubah identitas dan akun" aria-label={`Ubah ${doctor.fullName}`} to={`/system-admin/users?action=edit&id=${encodeURIComponent(doctor.id)}`}><Pencil size={17}/></Link>
                    </div></td>
                </tr>)}
                {(loading || filtered.length===0) && <tr><td colSpan={5} className="py-10 text-center text-muted">{loading ? 'Memuat data dokter...' : error ? 'Data gagal dimuat.' : doctors.length===0 ? 'Belum ada akun dengan role Dokter.' : 'Tidak ada dokter yang sesuai pencarian.'}</td></tr>}
                </tbody>
            </table></div>
            <footer className="border-t border-line px-5 py-3 text-xs text-muted">Menampilkan {loading ? '—' : `${filtered.length} dari ${doctors.length}`} dokter</footer>
        </section>
        <p className="text-xs leading-5 text-muted">Tambah, ubah data, dan pengelolaan akun dokter dilakukan oleh Administrator Sistem melalui Manajemen Pengguna. Tidak ada akun dokter maupun nomor STR duplikat.</p>
        {selected && <DetailDialog doctor={selected} onClose={() => setSelected(null)}/>}
    </div>;
}
