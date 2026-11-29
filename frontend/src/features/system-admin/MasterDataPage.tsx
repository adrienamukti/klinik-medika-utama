import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Building2, DoorOpen, Pencil, Plus, RefreshCw, Search, UserRoundCheck, UserRoundX, X } from 'lucide-react';
import api from '../../lib/api';
import type { ApiResponse } from '../auth/auth.types';
import { errorMessage } from './user.api';
import { StatusLabel } from './AdminHome';

type Kind = 'polyclinics' | 'rooms';
type RoomType = 'EXAMINATION' | 'REGISTRATION' | 'PHARMACY' | 'CASHIER' | 'OTHER';
type MasterRecord = {
    id: string;
    code: string;
    name: string;
    description: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    roomType?: RoomType;
    location?: string | null;
};
type MasterForm = { code: string; name: string; description: string; roomType: RoomType; location: string };
type DialogState =
    | { type: 'create' }
    | { type: 'edit'; item: MasterRecord }
    | { type: 'status'; item: MasterRecord };

const roomLabels: Record<RoomType, string> = {
    EXAMINATION: 'Ruang pemeriksaan',
    REGISTRATION: 'Loket pendaftaran',
    PHARMACY: 'Ruang farmasi',
    CASHIER: 'Loket kasir',
    OTHER: 'Ruangan lainnya',
};
const roomTypeKeys = Object.keys(roomLabels) as RoomType[];
const blankForm = (): MasterForm => ({ code: '', name: '', description: '', roomType: 'EXAMINATION', location: '' });
function initialForm(item?: MasterRecord): MasterForm {
    return item ? {
        code: item.code, name: item.name,
        description: item.description || '',
        roomType: item.roomType || 'EXAMINATION', location: item.location || '',
    } : blankForm();
}

function ItemDialog({ kind, state, onClose, onSaved }: {
    kind: Kind; state: DialogState; onClose: () => void;
    onSaved: (message: string) => void;
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [form, setForm] = useState<MasterForm>(() => initialForm('item' in state ? state.item : undefined));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const isRoom = kind === 'rooms';
    const singular = isRoom ? 'ruangan' : 'poli';
    const selected = 'item' in state ? state.item : null;
    useEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        return () => dialog?.close();
    }, []);
    function setField<K extends keyof MasterForm>(key: K, value: MasterForm[K]) {
        setForm(prev => ({ ...prev, [key]: value }));
    }
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            if (state.type === 'status' && selected) {
                await api.patch(`/` + kind + `/${selected.id}/status`, { isActive: !selected.isActive });
                onSaved(`Status ${singular} berhasil diperbarui.`);
                return;
            }
            const payload = {
                code: form.code.trim().toUpperCase(),
                name: form.name.trim(),
                description: form.description.trim() || null,
                ...(isRoom ? {
                    roomType: form.roomType,
                    location: form.location.trim() || null,
                } : {}),
            };
            if (state.type === 'edit' && selected) {
                await api.put(`/${kind}/${selected.id}`, payload);
                onSaved(`Data ${singular} berhasil diperbarui.`);
            } else {
                await api.post(`/${kind}`, payload);
                onSaved(`Data ${singular} berhasil ditambahkan.`);
            }
        } catch (reason) {
            setError(errorMessage(reason));
        } finally { setBusy(false); }
    }
    const title = state.type === 'create' ? `Tambah ${singular}` : state.type === 'edit' ? `Ubah ${singular}` : `${selected?.isActive ? 'Nonaktifkan' : 'Aktifkan'} ${singular}`;
    return <dialog ref={dialogRef} className="clinic-dialog" aria-labelledby="master-dialog-title"
        onCancel={event => { if (busy) event.preventDefault(); else { event.preventDefault(); onClose(); } }}>
        <form onSubmit={submit}>
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div><h2 id="master-dialog-title" className="text-lg font-semibold text-ink">{title}</h2>
                    <p className="mt-1 text-xs text-muted">{isRoom ? 'Master data ruangan dan loket klinik' : 'Master data poli pelayanan klinik'}</p></div>
                <button type="button" className="icon-button" aria-label="Tutup" onClick={onClose} disabled={busy}><X size={20}/></button>
            </header>
            <div className="space-y-4 p-5 sm:p-6">
                {error && <div role="alert" className="notice-error">{error}</div>}
                {state.type === 'status' ? <div className="text-sm leading-6 text-ink">
                    Apakah Anda yakin ingin <strong>{selected?.isActive ? 'menonaktifkan' : 'mengaktifkan'}</strong> {singular} <strong>{selected?.name}</strong> ({selected?.code})?
                    {selected?.isActive && <p className="mt-2 text-muted">Data yang sudah tercatat tidak dihapus. {isRoom ? 'Ruangan' : 'Poli'} nonaktif nantinya tidak dapat dipilih untuk jadwal baru.</p>}
                </div> : <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block"><span className="field-label">Kode {singular} *</span>
                            <input className="clinic-input" required maxLength={20} minLength={2} pattern="[A-Za-z0-9][A-Za-z0-9_-]*"
                                title="Hanya huruf, angka, tanda hubung, dan garis bawah" placeholder={isRoom ? 'R-001' : 'POLI-UMUM'} value={form.code}
                                onChange={event => setField('code', event.target.value)} autoFocus/></label>
                        <label className="block"><span className="field-label">Nama {singular} *</span>
                            <input className="clinic-input" required minLength={3} maxLength={100} placeholder={isRoom ? 'Ruang Periksa 1' : 'Poli Umum'}
                                value={form.name} onChange={event => setField('name', event.target.value)}/></label>
                    </div>
                    {isRoom && <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block"><span className="field-label">Jenis ruangan *</span>
                            <select className="clinic-input" required value={form.roomType} onChange={event => setField('roomType', event.target.value as RoomType)}>
                                {roomTypeKeys.map(type => <option key={type} value={type}>{roomLabels[type]}</option>)}
                            </select></label>
                        <label className="block"><span className="field-label">Lokasi (opsional)</span>
                            <input className="clinic-input" maxLength={150} placeholder="Contoh: Lantai 1, sisi timur"
                                value={form.location} onChange={event => setField('location', event.target.value)}/></label>
                    </div>}
                    <label className="block"><span className="field-label">Deskripsi (opsional)</span>
                        <textarea rows={3} className="clinic-input min-h-24" maxLength={500}
                            placeholder={isRoom ? 'Keterangan ruangan...' : 'Keterangan layanan poli...'} value={form.description}
                            onChange={event => setField('description', event.target.value)}/></label>
                    <p className="rounded-xl border border-line bg-app p-3 text-xs leading-5 text-muted">
                        {isRoom ? 'Ruangan dapat digunakan lintas poli melalui jadwal praktik. Jangan mengubah jenis ruangan menjadi loket jika ruangan masih digunakan untuk pemeriksaan.' : 'Hanya poli aktif yang dapat dipilih untuk jadwal baru.'}
                    </p>
                </>}
                <footer className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                    <button type="button" className="clinic-button-secondary" onClick={onClose} disabled={busy}>Batal</button>
                    <button type="submit" disabled={busy} className={state.type === 'status' && selected?.isActive ? 'clinic-button-danger' : 'clinic-button'}>
                        {busy ? 'Memproses...' : state.type === 'status' ? `Ya, ${selected?.isActive ? 'nonaktifkan' : 'aktifkan'}` : state.type === 'create' ? `Simpan ${singular}` : 'Simpan perubahan'}
                    </button>
                </footer>
            </div>
        </form>
    </dialog>;
}

export default function MasterDataPage({ kind }: { kind: Kind }) {
    const isRoom = kind === 'rooms';
    const singular = isRoom ? 'ruangan' : 'poli';
    const title = isRoom ? 'Data ruangan' : 'Data poli';
    const [items, setItems] = useState<MasterRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [typeFilter, setTypeFilter] = useState('all');
    const [modal, setModal] = useState<DialogState | null>(null);
    const [reload, setReload] = useState(0);
    useEffect(() => {
        let live = true;
        setLoading(true);
        setItems([]);
        api.get<ApiResponse<MasterRecord[]>>(`/${kind}`).then(response => {
            if (live) { setItems(response.data.data); setError(''); }
        }).catch(reason => { if (live) setError(errorMessage(reason)); })
            .finally(() => { if (live) setLoading(false); });
        return () => { live = false; };
    }, [kind, reload]);
    useEffect(() => { setSearch(''); setStatus('all'); setTypeFilter('all'); setModal(null); }, [kind]);
    function refresh() { setLoading(true); setReload(value => value + 1); }
    function saved(message: string) { setModal(null); setNotice(message); refresh(); }
    const activeCount = items.filter(item => item.isActive).length;
    const query = search.trim().toLowerCase();
    const filtered = items.filter(item =>
        (status === 'all' || item.isActive === (status === 'active')) &&
        (!isRoom || typeFilter === 'all' || item.roomType === typeFilter) &&
        (!query || [item.code, item.name, item.description || '', item.location || '']
            .some(field => field.toLowerCase().includes(query)))
    );
    return <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
            <div><h1 className="page-title">{title}</h1><p className="mt-1 text-sm text-muted">{isRoom ? 'Kelola ruang pemeriksaan, pendaftaran, farmasi, dan kasir.' : 'Kelola poli yang tersedia untuk pelayanan pasien.'}</p></div>
            <button type="button" className="clinic-button" onClick={() => setModal({ type: 'create' })}>
                <Plus size={18}/> Tambah {singular}
            </button>
        </header>
        {notice && <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}<button type="button" aria-label="Tutup pemberitahuan" onClick={() => setNotice('')}><X size={16}/></button>
        </div>}
        <section className="grid gap-3 sm:grid-cols-3" aria-label={`Ringkasan ${singular}`}>
            {[
                { label: `Total ${singular}`, value: items.length, hint: `Semua data ${singular}` },
                { label: `${isRoom ? 'Ruangan' : 'Poli'} aktif`, value: activeCount, hint: 'Dapat digunakan untuk pelayanan' },
                { label: `${isRoom ? 'Ruangan' : 'Poli'} nonaktif`, value: items.length - activeCount, hint: 'Tidak tersedia untuk jadwal baru' },
            ].map((stat, index) => <div key={stat.label} className="clinic-card flex items-center gap-4 p-5">
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-app text-primary">
                    {index === 0 ? (isRoom ? <DoorOpen size={22}/> : <Building2 size={22}/>) : index === 1 ? <UserRoundCheck size={22}/> : <UserRoundX size={22}/>}
                </div>
                <div><p className="text-sm text-muted">{stat.label}</p><p className="mt-1 text-2xl font-semibold text-ink">{loading ? '—' : stat.value}</p>
                    <p className="mt-1 text-xs text-muted">{stat.hint}</p></div>
            </div>)}
        </section>
        <section className="clinic-card overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
                <h2 className="text-lg font-semibold text-ink">Daftar {singular}</h2>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <div className="relative min-w-[175px] flex-1 sm:w-64 sm:flex-none">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/>
                        <input aria-label={`Cari ${singular}`} className="clinic-input pl-10" placeholder={`Cari kode atau nama ${singular}...`}
                            value={search} onChange={event => setSearch(event.target.value)}/>
                    </div>
                    {isRoom && <select className="clinic-input w-auto" aria-label="Filter jenis ruangan" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
                        <option value="all">Semua jenis</option>{roomTypeKeys.map(type => <option key={type} value={type}>{roomLabels[type]}</option>)}
                    </select>}
                    <select className="clinic-input w-auto" aria-label={`Filter status ${singular}`} value={status} onChange={event => setStatus(event.target.value)}>
                        <option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option>
                    </select>
                    <button type="button" className="icon-button border border-line bg-white" aria-label="Muat ulang" title="Muat ulang"
                        disabled={loading} onClick={refresh}><RefreshCw size={17}/></button>
                </div>
            </header>
            {error && <div role="alert" className="notice-error m-4">{error} <button type="button" className="font-semibold underline" onClick={refresh}>Coba lagi</button></div>}
            <div className="overflow-x-auto"><table className="clinic-table min-w-[720px]">
                <thead><tr><th>Kode</th><th>Nama {singular}</th>{isRoom && <><th>Jenis ruangan</th><th>Lokasi</th></>}<th>Deskripsi</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                    {!loading && filtered.map(item => <tr key={item.id}>
                        <td><span className="rounded-lg bg-app px-2 py-1 font-mono text-xs font-semibold text-primary">{item.code}</span></td>
                        <td className="font-medium text-ink">{item.name}</td>
                        {isRoom && <><td>{roomLabels[item.roomType || 'OTHER']}</td><td>{item.location || '—'}</td></>}
                        <td className="max-w-xs text-muted">{item.description || '—'}</td>
                        <td><StatusLabel active={item.isActive}/></td>
                        <td><div className="flex items-center gap-1">
                            <button type="button" className="icon-button" title={`Ubah ${singular}`} aria-label={`Ubah ${item.name}`}
                                onClick={() => setModal({ type: 'edit', item })}><Pencil size={17}/></button>
                            <button type="button" className={`icon-button ${item.isActive ? 'text-red-700' : 'text-emerald-700'}`}
                                title={item.isActive ? 'Nonaktifkan' : 'Aktifkan'} aria-label={`${item.isActive ? 'Nonaktifkan' : 'Aktifkan'} ${item.name}`}
                                onClick={() => setModal({ type: 'status', item })}>
                                {item.isActive ? <UserRoundX size={17}/> : <UserRoundCheck size={17}/>}
                            </button>
                        </div></td>
                    </tr>)}
                    {(loading || filtered.length === 0) && <tr><td colSpan={isRoom ? 7 : 5} className="py-10 text-center text-muted">
                        {loading ? `Memuat data ${singular}...` : error ? 'Data gagal dimuat.' : items.length === 0 ? `Belum ada data ${singular}.` : `Tidak ada ${singular} yang sesuai pencarian.`}
                    </td></tr>}
                </tbody>
            </table></div>
            <footer className="border-t border-line px-5 py-3 text-xs text-muted">Menampilkan {loading ? '—' : `${filtered.length} dari ${items.length}`} {singular}</footer>
        </section>
        {modal && <ItemDialog key={`${kind}-${modal.type}-${'item' in modal ? modal.item.id : 'new'}`} kind={kind} state={modal}
            onClose={() => setModal(null)} onSaved={saved}/>}
    </div>;
}
