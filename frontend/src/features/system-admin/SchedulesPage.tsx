import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, Clock3, Pencil, Plus, RefreshCw, Search, UserRoundCheck, UserRoundX, X } from 'lucide-react';
import api from '../../lib/api';
import type { ApiResponse } from '../auth/auth.types';
import { errorMessage } from './user.api';
import { StatusLabel } from './AdminHome';

type Doctor = { id: string; fullName: string; email: string; isActive: boolean };
type Polyclinic = { id: string; code: string; name: string; isActive: boolean };
type Room = { id: string; code: string; name: string; roomType: string; isActive: boolean };
type Schedule = {
    id: string;
    doctorId: string; polyclinicId: string; roomId: string;
    dayOfWeek: number; startTime: string; endTime: string;
    notes: string | null; isActive: boolean;
    createdAt: string; updatedAt: string;
    doctor: Doctor; polyclinic: Polyclinic; room: Room;
};
type FormValues = {
    doctorId: string; polyclinicId: string; roomId: string;
    dayOfWeek: number; startTime: string; endTime: string; notes: string;
};
type ModalState = { type: 'create' } | { type: 'edit'; item: Schedule } | { type: 'status'; item: Schedule };
const days = ['','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
const initial = (item?: Schedule): FormValues => ({
    doctorId: item?.doctorId || '', polyclinicId: item?.polyclinicId || '', roomId: item?.roomId || '',
    dayOfWeek: item?.dayOfWeek || 1, startTime: item?.startTime || '08:00',
    endTime: item?.endTime || '12:00', notes: item?.notes || '',
});
function ScheduleDialog({ state, doctors, polyclinics, rooms, onClose, onSaved }: {
    state: ModalState; doctors: Doctor[]; polyclinics: Polyclinic[]; rooms: Room[];
    onClose: () => void; onSaved: (message: string) => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const item = 'item' in state ? state.item : null;
    const [form, setForm] = useState<FormValues>(() => initial(item || undefined));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
    function field<K extends keyof FormValues>(key: K, value: FormValues[K]) {
        setForm(current => ({ ...current, [key]: value }));
    }
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        setBusy(true); setError('');
        try {
            if (state.type === 'status' && item) {
                await api.patch(`/schedules/${item.id}/status`, { isActive: !item.isActive });
                onSaved(`Jadwal praktik berhasil ${item.isActive ? 'dinonaktifkan' : 'diaktifkan'}.`);
                return;
            }
            if (!form.doctorId || !form.polyclinicId || !form.roomId) {
                setError('Silakan pilih dokter, poli, dan ruangan.'); return;
            }
            if (form.startTime >= form.endTime) {
                setError('Jam selesai harus setelah jam mulai pada hari yang sama.'); return;
            }
            const payload = {
                doctorId: form.doctorId, polyclinicId: form.polyclinicId, roomId: form.roomId,
                dayOfWeek: form.dayOfWeek, startTime: form.startTime, endTime: form.endTime,
                notes: form.notes.trim() || null,
            };
            if (state.type === 'edit' && item) {
                await api.put(`/schedules/${item.id}`, payload);
                onSaved('Jadwal praktik berhasil diperbarui.');
            } else {
                await api.post('/schedules', payload);
                onSaved('Jadwal praktik berhasil ditambahkan.');
            }
        } catch (reason) { setError(errorMessage(reason)); }
        finally { setBusy(false); }
    }
    const title = state.type === 'create' ? 'Tambah jadwal praktik'
        : state.type === 'edit' ? 'Ubah jadwal praktik'
            : `${item?.isActive ? 'Nonaktifkan' : 'Aktifkan'} jadwal praktik`;
    const optionDoctor = doctors.filter(d => d.isActive || d.id === form.doctorId);
    const optionPoli = polyclinics.filter(p => p.isActive || p.id === form.polyclinicId);
    const optionRoom = rooms.filter(r => (r.isActive && r.roomType === 'EXAMINATION') || r.id === form.roomId);
    return <dialog ref={ref} className="clinic-dialog" aria-labelledby="schedule-dialog-title"
        onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
        <form onSubmit={submit}>
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div><h2 id="schedule-dialog-title" className="text-lg font-semibold text-ink">{title}</h2>
                    <p className="mt-1 text-xs text-muted">Jadwal mingguan berulang · WIB</p></div>
                <button type="button" className="icon-button" aria-label="Tutup" onClick={onClose} disabled={busy}><X size={20}/></button>
            </header>
            <div className="space-y-4 p-5 sm:p-6">
                {error && <div className="notice-error" role="alert">{error}</div>}
                {state.type === 'status' && item ? <div className="text-sm leading-6 text-ink">
                    Apakah Anda yakin ingin <strong>{item.isActive ? 'menonaktifkan' : 'mengaktifkan'}</strong> jadwal
                    <strong> {item.doctor.fullName}</strong> setiap <strong>{days[item.dayOfWeek]}</strong> pukul
                    <strong> {item.startTime}–{item.endTime}</strong>?
                    <p className="mt-2 text-muted">Jadwal tidak dihapus permanen. Saat diaktifkan kembali, sistem memeriksa benturan jadwal.</p>
                </div> : <>
                    <label className="block"><span className="field-label">Dokter *</span>
                        <select className="clinic-input" required value={form.doctorId} onChange={e => field('doctorId',e.target.value)}>
                            <option value="">Pilih dokter</option>
                            {optionDoctor.map(d => <option key={d.id} value={d.id} disabled={!d.isActive}>{d.fullName}{!d.isActive ? ' (nonaktif)' : ''}</option>)}
                        </select></label>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block"><span className="field-label">Poli *</span>
                            <select className="clinic-input" required value={form.polyclinicId} onChange={e => field('polyclinicId',e.target.value)}>
                                <option value="">Pilih poli</option>
                                {optionPoli.map(p => <option key={p.id} value={p.id} disabled={!p.isActive}>{p.name}{!p.isActive ? ' (nonaktif)' : ''}</option>)}
                            </select></label>
                        <label className="block"><span className="field-label">Ruang pemeriksaan *</span>
                            <select className="clinic-input" required value={form.roomId} onChange={e => field('roomId',e.target.value)}>
                                <option value="">Pilih ruangan</option>
                                {optionRoom.map(r => <option key={r.id} value={r.id} disabled={!r.isActive || r.roomType !== 'EXAMINATION'}>{r.name} ({r.code}){!r.isActive ? ' (nonaktif)' : ''}</option>)}
                            </select></label>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <label className="block"><span className="field-label">Hari *</span>
                            <select className="clinic-input" required value={form.dayOfWeek} onChange={e => field('dayOfWeek',Number(e.target.value))}>
                                {days.slice(1).map((day, i) => <option key={day} value={i+1}>{day}</option>)}
                            </select></label>
                        <label className="block"><span className="field-label">Jam mulai *</span>
                            <input className="clinic-input" type="time" required step="60" value={form.startTime} onChange={e => field('startTime',e.target.value)}/></label>
                        <label className="block"><span className="field-label">Jam selesai *</span>
                            <input className="clinic-input" type="time" required step="60" value={form.endTime} onChange={e => field('endTime',e.target.value)}/></label>
                    </div>
                    <label className="block"><span className="field-label">Catatan (opsional)</span>
                        <textarea className="clinic-input min-h-20" rows={2} maxLength={300} placeholder="Contoh: Praktik sore"
                            value={form.notes} onChange={e => field('notes',e.target.value)}/></label>
                    <div className="rounded-xl border border-line bg-app p-3 text-xs leading-5 text-muted">
                        Satu jadwal berlaku setiap minggu. Jam tidak boleh melewati pergantian hari. Dokter dan ruangan tidak boleh memiliki jadwal aktif yang bertumpang tindih.
                    </div>
                </>}
                <footer className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                    <button type="button" className="clinic-button-secondary" onClick={onClose} disabled={busy}>Batal</button>
                    <button type="submit" className={state.type === 'status' && item?.isActive ? 'clinic-button-danger' : 'clinic-button'} disabled={busy}>
                        {busy ? 'Memproses...' : state.type === 'status' ? `Ya, ${item?.isActive ? 'nonaktifkan' : 'aktifkan'}` : state.type === 'create' ? 'Simpan jadwal' : 'Simpan perubahan'}
                    </button>
                </footer>
            </div>
        </form>
    </dialog>;
}

export default function SchedulesPage() {
    const [rows, setRows] = useState<Schedule[]>([]);
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [polyclinics, setPolyclinics] = useState<Polyclinic[]>([]);
    const [rooms, setRooms] = useState<Room[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [search, setSearch] = useState('');
    const [dayFilter, setDayFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [modal, setModal] = useState<ModalState | null>(null);
    const [reload, setReload] = useState(0);
    useEffect(() => {
        let live = true;
        setLoading(true);
        Promise.all([
            api.get<ApiResponse<Schedule[]>>('/schedules'),
            api.get<ApiResponse<Doctor[]>>('/doctors'),
            api.get<ApiResponse<Polyclinic[]>>('/polyclinics'),
            api.get<ApiResponse<Room[]>>('/rooms'),
        ]).then(([s,d,p,r]) => {
            if (!live) return;
            setRows(s.data.data); setDoctors(d.data.data); setPolyclinics(p.data.data); setRooms(r.data.data);
            setError('');
        }).catch(reason => { if (live) setError(errorMessage(reason)); })
            .finally(() => { if (live) setLoading(false); });
        return () => { live = false; };
    }, [reload]);
    function refresh() { setReload(current => current + 1); }
    function saved(message: string) { setModal(null); setNotice(message); refresh(); }
    const activeCount = rows.filter(r => r.isActive).length;
    const query = search.trim().toLowerCase();
    const shown = rows.filter(r =>
        (dayFilter === 'all' || String(r.dayOfWeek) === dayFilter)
        && (statusFilter === 'all' || r.isActive === (statusFilter === 'active'))
        && (!query || [r.doctor.fullName, r.polyclinic.name, r.room.name, r.room.code, r.notes || '']
            .some(value => value.toLowerCase().includes(query)))
    );
    const canCreate = doctors.some(d => d.isActive) && polyclinics.some(p => p.isActive)
        && rooms.some(r => r.isActive && r.roomType === 'EXAMINATION');
    return <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
            <div><h1 className="page-title">Jadwal praktik dokter</h1>
                <p className="mt-1 text-sm text-muted">Atur dokter, poli, ruang pemeriksaan, dan waktu praktik mingguan.</p></div>
            <button type="button" className="clinic-button" onClick={() => setModal({type:'create'})} disabled={!canCreate || loading}>
                <Plus size={18}/> Tambah jadwal
            </button>
        </header>
        <section className="grid gap-3 sm:grid-cols-3" aria-label="Ringkasan jadwal">
            {[
                { label:'Total jadwal', value:rows.length, hint:'Semua jadwal tersimpan', icon:CalendarDays },
                { label:'Jadwal aktif', value:activeCount, hint:'Berulang setiap minggu', icon:Clock3 },
                { label:'Jadwal nonaktif', value:rows.length-activeCount, hint:'Tetap tersimpan', icon:UserRoundX },
            ].map(stat => <div key={stat.label} className="clinic-card flex items-center gap-4 p-5">
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-app text-primary"><stat.icon size={22}/></div>
                <div><p className="text-sm text-muted">{stat.label}</p><p className="mt-1 text-2xl font-semibold text-ink">{loading ? '—' : stat.value}</p><p className="mt-1 text-xs text-muted">{stat.hint}</p></div>
            </div>)}
        </section>
        {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
            {notice} <button type="button" className="ml-2 font-semibold underline" onClick={() => setNotice('')}>Tutup</button>
        </div>}
        {!loading && !error && !canCreate && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Untuk menambahkan jadwal, sediakan minimal satu akun Dokter aktif, satu Poli aktif, dan satu Ruangan aktif berjenis Ruang pemeriksaan.
        </div>}
        <section className="clinic-card overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><CalendarDays size={20} className="text-primary"/> Daftar jadwal mingguan</h2>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <div className="relative min-w-[170px] flex-1 sm:w-56 sm:flex-none">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/>
                        <input className="clinic-input pl-10" aria-label="Cari jadwal" placeholder="Cari dokter, poli, ruangan..." value={search} onChange={e=>setSearch(e.target.value)}/>
                    </div>
                    <select className="clinic-input w-auto" aria-label="Filter hari" value={dayFilter} onChange={e=>setDayFilter(e.target.value)}>
                        <option value="all">Semua hari</option>{days.slice(1).map((day,i)=><option key={day} value={String(i+1)}>{day}</option>)}
                    </select>
                    <select className="clinic-input w-auto" aria-label="Filter status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
                        <option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option>
                    </select>
                    <button type="button" className="icon-button border border-line bg-white" title="Muat ulang" aria-label="Muat ulang" onClick={refresh} disabled={loading}><RefreshCw size={17}/></button>
                </div>
            </header>
            {error && <div role="alert" className="notice-error m-4">{error} <button type="button" className="font-semibold underline" onClick={refresh}>Coba lagi</button></div>}
            <div className="overflow-x-auto"><table className="clinic-table min-w-[800px]">
                <thead><tr><th>Hari</th><th>Jam (WIB)</th><th>Dokter</th><th>Poli</th><th>Ruangan</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                    {!loading && shown.map(item => <tr key={item.id}>
                        <td className="font-medium text-ink">{days[item.dayOfWeek]}</td>
                        <td><span className="whitespace-nowrap font-medium">{item.startTime}–{item.endTime}</span>{item.notes && <p className="mt-1 text-xs text-muted">{item.notes}</p>}</td>
                        <td><p className="font-medium text-ink">{item.doctor.fullName}</p><p className="text-xs text-muted">{item.doctor.email}</p></td>
                        <td>{item.polyclinic.name}</td>
                        <td><p>{item.room.name}</p><p className="text-xs text-muted">{item.room.code}</p></td>
                        <td><StatusLabel active={item.isActive}/></td>
                        <td><div className="flex items-center gap-1">
                            <button type="button" className="icon-button" title="Ubah jadwal" aria-label={`Ubah jadwal ${item.doctor.fullName}`} onClick={()=>setModal({type:'edit',item})}><Pencil size={17}/></button>
                            <button type="button" className={`icon-button ${item.isActive ? 'text-red-700' : 'text-emerald-700'}`}
                                title={item.isActive?'Nonaktifkan jadwal':'Aktifkan jadwal'}
                                aria-label={`${item.isActive?'Nonaktifkan':'Aktifkan'} jadwal ${item.doctor.fullName}`}
                                onClick={()=>setModal({type:'status',item})}>
                                {item.isActive ? <UserRoundX size={17}/> : <UserRoundCheck size={17}/>}
                            </button>
                        </div></td>
                    </tr>)}
                    {(loading || shown.length===0) && <tr><td colSpan={7} className="py-10 text-center text-muted">
                        {loading?'Memuat jadwal...':error?'Data gagal dimuat.':rows.length===0?'Belum ada jadwal praktik.':'Tidak ada jadwal yang sesuai filter.'}
                    </td></tr>}
                </tbody>
            </table></div>
            <footer className="border-t border-line px-5 py-3 text-xs text-muted">Menampilkan {loading?'—':`${shown.length} dari ${rows.length}`} jadwal · Zona waktu WIB</footer>
        </section>
        {modal && <ScheduleDialog key={`${modal.type}-${'item' in modal?modal.item.id:'new'}`} state={modal}
            doctors={doctors} polyclinics={polyclinics} rooms={rooms}
            onClose={()=>setModal(null)} onSaved={saved}/>}
    </div>;
}
