import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, AlertTriangle, CheckCircle2, ClipboardCheck,
  Clock3, FileText, PackageCheck, Printer, RefreshCw, Search, Truck, ArrowRight, Check,
} from 'lucide-react';
import ConfirmDialog from '../../components/ConfirmDialog';
import { errorMessage } from '../system-admin/user.api';
import { pharmacyApi, rupiah, amountText, statusName } from './pharmacy.api';
import type { AllocationInput, Medicine, PharmacyOrder, Prescription } from './pharmacy.types';

type Confirm = {
  title: string;
  description: string;
  label: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
};
type Choice = 'UNDECIDED' | 'CLINIC' | 'OUTSIDE';
type ItemState = {
  choice: Choice;
  medicineId: string;
  dispenseQuantity: number;
  matchConfirmed: boolean;
  outsideConfirmed: boolean;
};
const empty: ItemState = {
  choice: 'UNDECIDED', medicineId: '', dispenseQuantity: 0,
  matchConfirmed: false, outsideConfirmed: false,
};
const normalize = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
const equal = (a: string | null | undefined, b: string | null | undefined) => normalize(a) === normalize(b);
const unitMatch = (med: Medicine, rx: Prescription) => equal(med.unit, rx.unit);
const strengthMismatch = (med: Medicine, rx: Prescription) => !!rx.strength && !equal(med.strength, rx.strength);
const formMismatch = (med: Medicine, rx: Prescription) => !!rx.dosageForm && !equal(med.dosageForm, rx.dosageForm);
const needsClarification = (med: Medicine, rx: Prescription) =>
  !equal(med.name, rx.medicineName) || !rx.strength || !rx.dosageForm;
const visitStatusLabel: Record<string, string> = {
  AWAITING_PHARMACY: 'Menunggu Farmasi', AWAITING_PAYMENT: 'Menunggu Pembayaran',
  PAID: 'Pembayaran Lunas', COMPLETED: 'Kunjungan Selesai',
};

export default function PharmacyOrdersPage() {
  const { visitId } = useParams();
  const navigate = useNavigate();
  // Persetujuan penyiapan berlaku untuk sesi browser kunjungan ini.
  const ackKey=(kind:'labels'|'outside')=>`klinik-pharmacy-${kind}-prepared-${visitId}`;
  const [labelsPrepared,setLabelsPrepared]=useState(()=>!!visitId&&sessionStorage.getItem(`klinik-pharmacy-labels-prepared-${visitId}`)==='true');
  const [outsidePrepared,setOutsidePrepared]=useState(()=>!!visitId&&sessionStorage.getItem(`klinik-pharmacy-outside-prepared-${visitId}`)==='true');
  function setPrepared(kind:'labels'|'outside',checked:boolean){
    if(kind==='labels')setLabelsPrepared(checked);else setOutsidePrepared(checked);
    if(visitId)sessionStorage.setItem(ackKey(kind),String(checked));
  }
  useEffect(()=>{
    // Saat berpindah detail resep, persetujuan tidak boleh terbawa dari pasien lain.
    setLabelsPrepared(!!visitId&&sessionStorage.getItem(`klinik-pharmacy-labels-prepared-${visitId}`)==='true');
    setOutsidePrepared(!!visitId&&sessionStorage.getItem(`klinik-pharmacy-outside-prepared-${visitId}`)==='true');
  },[visitId]);

  const [orders, setOrders] = useState<PharmacyOrder[]>([]);
  const [detail, setDetail] = useState<PharmacyOrder | null>(null);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [items, setItems] = useState<Record<string, ItemState>>({});
  const [queries, setQueries] = useState<Record<string, string>>({});
  const [listSearch, setListSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  async function load() {
    try {
      if (visitId) {
        const [allMeds, row] = await Promise.all([pharmacyApi.medicines('', true), pharmacyApi.order(visitId)]);
        setMedicines(allMeds);
        setDetail(row);
        setQueries(old => {
          const next = { ...old };
          for (const rx of row.prescriptions) if (next[rx.id] === undefined) next[rx.id] = rx.medicineName;
          return next;
        });
        setItems(old => {
          const next = { ...old };
          for (const rx of row.prescriptions) {
            if (row.status === 'PENDING') {
              next[rx.id] ??= { ...empty };
            } else {
              next[rx.id] = {
                choice: (rx.allocation?.dispenseQuantity ?? 0) > 0 ? 'CLINIC' : 'OUTSIDE',
                medicineId: rx.allocation?.medicineId ?? '',
                dispenseQuantity: rx.allocation?.dispenseQuantity ?? 0,
                matchConfirmed: true, outsideConfirmed: true,
              };
            }
          }
          return next;
        });
      } else {
        setOrders(await pharmacyApi.orders());
      }
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
  }, [visitId]);

  const byId = useMemo(() => new Map(medicines.map(m => [m.id, m])), [medicines]);
  const patchItem = (id: string, value: Partial<ItemState>) =>
    setItems(old => ({ ...old, [id]: { ...(old[id] ?? empty), ...value } }));

  function selectMedicine(rx: Prescription, med: Medicine) {
    if (!unitMatch(med, rx) || strengthMismatch(med, rx) || formMismatch(med, rx)) return;
    patchItem(rx.id, {
      choice: 'CLINIC', medicineId: med.id,
      dispenseQuantity: Math.min(Math.trunc(rx.quantity), Math.max(0, med.availableQty)),
      matchConfirmed: false,
      outsideConfirmed: false,
    });
    setError('');
  }

  function markOutside(rx: Prescription) {
    setConfirm({
      title: `Tandai ${rx.medicineName} sebagai resep luar?`,
      description: 'Pastikan Apoteker telah mencari obat di Master Obat dan memeriksa ketersediaannya. Obat ini tidak dicadangkan atau ditagihkan oleh klinik.',
      label: 'Ya, Resep Luar',
      onConfirm: async () => {
        patchItem(rx.id, { choice: 'OUTSIDE', medicineId: '', dispenseQuantity: 0, outsideConfirmed: true, matchConfirmed: false });
        setNotice(`${rx.medicineName} ditandai sebagai resep luar (belum disimpan sampai Verifikasi Resep).`);
      },
    });
  }

  const formRows: AllocationInput[] = (detail?.prescriptions ?? []).map(rx => {
    const row = items[rx.id] ?? empty;
    return {
      prescriptionItemId: rx.id,
      medicineId: row.choice === 'CLINIC' && row.dispenseQuantity > 0 ? row.medicineId : null,
      dispenseQuantity: row.choice === 'CLINIC' ? row.dispenseQuantity : 0,
      matchConfirmed: row.matchConfirmed,
      outsideConfirmed: row.choice === 'OUTSIDE' || row.outsideConfirmed,
    };
  });
  const printAvailable = detail?.prescriptions.some(r => (r.allocation?.dispenseQuantity ?? 0) > 0) ?? false;
  const outsideAvailable = detail?.prescriptions.some(r => (r.allocation?.outsideQuantity ?? 0) > 0) ?? false;
  const allOutside = detail?.status !== 'PENDING' && detail?.prescriptions.every(r => (r.allocation?.dispenseQuantity ?? 0) === 0);

  function askVerify() {
    if (!detail) return;
    for (const rx of detail.prescriptions) {
      const row = items[rx.id] ?? empty;
      if (row.choice === 'UNDECIDED') {
        setError(`Resep ${rx.medicineName} belum dicocokkan. Cari obat atau tentukan resep luar terlebih dahulu.`);
        return;
      }
      if (row.choice === 'OUTSIDE') continue;
      const med = byId.get(row.medicineId);
      if (!med || row.dispenseQuantity <= 0 || row.dispenseQuantity > rx.quantity || !Number.isInteger(row.dispenseQuantity)) {
        setError(`Periksa pilihan obat dan jumlah kemasan ${rx.medicineName}.`);
        return;
      }
      if (!unitMatch(med, rx) || formMismatch(med, rx) || strengthMismatch(med, rx)) {
        setError(`${rx.medicineName}: satuan, kekuatan, atau bentuk stok tidak sesuai. Perlu klarifikasi Dokter.`);
        return;
      }
      if (needsClarification(med, rx) && !row.matchConfirmed) {
        setError(`${rx.medicineName}: nyatakan konfirmasi pencocokan/klarifikasi sebelum verifikasi.`);
        return;
      }
      if (row.dispenseQuantity < rx.quantity && !row.outsideConfirmed) {
        setError(`${rx.medicineName}: konfirmasi jumlah yang belum terpenuhi menjadi resep luar.`);
        return;
      }
    }
    setConfirm({
      title: 'Verifikasi seluruh item resep?',
      description: 'Periksa kembali nama, kekuatan, kemasan, stok, dosis, alergi, dan hasil klarifikasi. Obat akan dicadangkan sesuai jumlah yang dipilih; resep luar tidak ditagihkan.',
      label: 'Ya, Verifikasi',
      onConfirm: async () => {
        const verified=await pharmacyApi.verify(detail.visitId, formRows);
        // Resep berhasil diverifikasi: langsung buka halaman etiket yang
        // memanggil print preview saat data siap, supaya tidak terlewat.
        const hasClinic=verified.prescriptions.some(r=>(r.allocation?.dispenseQuantity??0)>0);
        const hasOutside=verified.prescriptions.some(r=>(r.allocation?.outsideQuantity??0)>0);
        if(hasClinic||hasOutside){
          navigate(`/pharmacy/print/${verified.visitId}?kind=${hasClinic?'labels':'outside'}&auto=1`);
        }else{
          setNotice('Resep diverifikasi. Periksa penyiapan sebelum memanggil pasien.');
        }
      },
    });
  }

  function askReady() {
    if (!detail) return;
    if(printAvailable&&!labelsPrepared){
      setError('Cetak dan tempel etiket obat, lalu centang konfirmasi penyiapan sebelum memanggil pasien.');return;
    }
    if(outsideAvailable&&!outsidePrepared){
      setError('Cetak, periksa, dan siapkan dokumen resep luar terlebih dahulu.');return;
    }
    setConfirm({
      title: allOutside ? 'Dokumen resep luar siap dan panggil pasien?' : 'Obat sudah siap dan panggil pasien?',
      description: 'Pastikan seluruh etiket tercetak dan sudah ditempel, dokumen resep luar telah diperiksa jika ada. Sistem memanggil pasien maksimal tiga kali ke LOKET FARMASI & KASIR. Kasir tidak memanggil ulang. Obat baru diserahkan setelah pembayaran lunas.',
      label: 'Ya, Siap & Panggil',
      onConfirm: async () => { await pharmacyApi.ready(detail.visitId,{labelsPrepared:!printAvailable||labelsPrepared,outsidePrepared:!outsideAvailable||outsidePrepared}); setNotice('Obat/dokumen siap. Pasien dipanggil melalui Smart TV menuju Loket Farmasi & Kasir.'); },
    });
  }
  function askDispense() {
    if (!detail) return;
    setConfirm({
      title: 'Konfirmasi penyerahan obat?',
      description: 'Pastikan pembayaran sah serta obat dan dokumen telah diserahkan. Stok yang dicadangkan akan dikurangi.',
      label: 'Ya, Serahkan',
      onConfirm: async () => { await pharmacyApi.dispense(detail.visitId); setNotice('Penyerahan dicatat dan stok diperbarui.'); },
    });
  }
  async function runConfirm() {
    if (!confirm) return;
    setBusy(true); setError('');
    try { await confirm.onConfirm(); setConfirm(null); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }

  if (!visitId) {
    const list = orders.filter(o => `${o.patient.fullName} ${o.queueNumber} ${o.visitNumber ?? ''}`.toLowerCase().includes(listSearch.toLowerCase()));
    return <div className="space-y-5">
      <header className="flex flex-wrap justify-between gap-3">
        <div><h1 className="page-title">Verifikasi Resep & Penyerahan</h1><p className="mt-1 text-sm text-muted">Resep Dokter diverifikasi Apoteker, kemudian disiapkan dan diserahkan setelah pembayaran.</p></div>
        <button className="icon-button" title="Muat ulang" onClick={() => void load()}><RefreshCw size={18}/></button>
      </header>
      {error && <p className="notice-error" role="alert">{error}</p>}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([['Menunggu verifikasi','PENDING',Clock3],['Terverifikasi','VERIFIED',ClipboardCheck],['Siap diserahkan','READY',PackageCheck],['Sudah diserahkan','DISPENSED',CheckCircle2]] as const).map(([name, status, Icon]) =>
          <div key={status} className="clinic-card p-4"><p className="flex items-center gap-2 text-xs text-muted"><Icon size={16}/>{name}</p><p className="mt-2 text-2xl font-bold text-primary">{orders.filter(o => o.status === status).length}</p></div>
        )}
      </section>
      <section className="clinic-card p-4">
        <label className="flex items-center gap-2 rounded-xl border border-line p-2"><Search size={18} className="text-muted"/><input className="w-full bg-transparent text-sm outline-none" value={listSearch} onChange={e => setListSearch(e.target.value)} placeholder="Cari nama pasien, kunjungan atau antrean"/></label>
        <div className="mt-4 space-y-2">{list.map(o => <Link key={o.visitId} to={`/pharmacy/prescriptions/${o.visitId}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4 hover:bg-app">
          <div><p className="font-semibold">{o.queueNumber} · {o.patient.fullName}</p><p className="text-xs text-muted">Kunjungan {o.visitNumber} · dr. {o.doctor.fullName} · {o.prescriptions.length} item</p></div>
          <span className="rounded-lg bg-app px-3 py-2 text-xs text-primary">{statusName(o.status)} · Detail →</span>
        </Link>)}{!list.length && <p className="p-6 text-center text-sm text-muted">{loading ? 'Memuat resep...' : 'Tidak ada resep sesuai pencarian.'}</p>}</div>
      </section>
    </div>;
  }

  return <div className="space-y-5">
    <div>
      <Link to="/pharmacy/prescriptions" className="inline-flex items-center gap-2 text-sm text-primary"><ArrowLeft size={17}/> Kembali ke Resep</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="page-title">Verifikasi Resep</h1><p className="mt-1 text-sm text-muted">Kunjungan {detail?.visitNumber ?? '-'} · Antrean {detail?.queueNumber ?? '-'}</p></div>
        <span className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-primary">{statusName(detail?.status ?? 'PENDING')}</span>
      </div>
    </div>
    {error && <p className="notice-error" role="alert">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
    {!detail ? <p className="clinic-card p-5">{loading ? 'Memuat detail resep...' : 'Data resep tidak ditemukan.'}</p> : <>
      <section className="clinic-card grid gap-3 p-5 sm:grid-cols-3">
        <div><p className="text-xs text-muted">Pasien</p><p className="font-semibold">{detail.patient.fullName}</p><p className="text-xs text-muted">RM {detail.patient.medicalRecordNumber}</p></div>
        <div><p className="text-xs text-muted">Dokter</p><p className="font-semibold">{detail.doctor.fullName}</p></div>
        <div><p className="text-xs text-muted">Status kunjungan</p><p className="font-semibold">{visitStatusLabel[detail.visitStatus] ?? detail.visitStatus}</p></div>
      </section>
      <section className="clinic-card space-y-2 p-5">
        <h2 className="font-semibold">Informasi Keselamatan Obat</h2>
        <p className="text-sm"><strong>Status alergi:</strong> {detail.allergyStatus === 'KNOWN' ? 'Alergi diketahui' : detail.allergyStatus === 'NONE_KNOWN' ? 'Tidak ada alergi yang diketahui' : 'Belum diketahui'}</p>
        {detail.allergyDetails && <p className="text-sm font-medium text-red-700"><strong>Rincian alergi:</strong> {detail.allergyDetails}</p>}
        {detail.currentMedications && <p className="text-sm"><strong>Obat rutin pasien:</strong> {detail.currentMedications}</p>}
        <p className="text-xs text-muted">Apoteker memeriksa kesesuaian resep, potensi alergi, dan kebutuhan klarifikasi sebelum melakukan pencocokan.</p>
      </section>
      <div className="space-y-4">{detail.prescriptions.map((rx, index) => {
        const row = items[rx.id] ?? empty;
        const med = byId.get(row.medicineId);
        const query = queries[rx.id] ?? rx.medicineName;
        const filtered = medicines.filter(m => `${m.name} ${m.strength ?? ''} ${m.code ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 12);
        const left = Math.max(0, rx.quantity - (row.choice === 'CLINIC' ? row.dispenseQuantity : 0));
        const reviewNeeded = !!med && needsClarification(med, rx);
        return <section key={rx.id} className="clinic-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase text-muted">ITEM RESEP {index + 1} · DARI DOKTER</p><h2 className="mt-1 text-lg font-bold">{rx.medicineName} {rx.strength ?? ''}</h2><p className="text-sm text-muted">{rx.dosageForm ?? 'Bentuk belum dicantumkan'} · <strong>{amountText(rx.quantity)} {rx.unit}</strong> diresepkan</p></div>
            <span className={`rounded-lg px-3 py-1 text-xs font-semibold ${row.choice === 'OUTSIDE' ? 'bg-amber-50 text-amber-800' : row.choice === 'CLINIC' ? 'bg-sky-50 text-primary' : 'bg-slate-100 text-slate-600'}`}>{detail.status !== 'PENDING' ? (rx.allocation?.outsideQuantity ? 'Ada resep luar' : 'Terverifikasi') : row.choice === 'OUTSIDE' ? 'Resep luar dipilih' : row.choice === 'CLINIC' ? 'Obat dipilih' : 'Belum dicocokkan'}</span>
          </div>
          <dl className="grid gap-3 rounded-xl bg-app p-3 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-muted">Dosis / cara pakai</dt><dd className="font-medium">{rx.dosage}</dd></div>
            <div><dt className="text-xs text-muted">Frekuensi</dt><dd className="font-medium">{rx.frequency}</dd></div>
            <div><dt className="text-xs text-muted">Rute · Durasi</dt><dd>{rx.route} · {rx.durationDays ?? '-'} hari</dd></div>
            {rx.instructions && <div className="sm:col-span-3"><dt className="text-xs text-muted">Petunjuk tambahan</dt><dd>{rx.instructions}</dd></div>}
          </dl>
          {detail.status === 'PENDING' ? <>
            <div className="space-y-2 border-t border-line pt-4">
              <div><h3 className="font-semibold">Cari dan Cocokkan dengan Master Obat</h3><p className="text-xs text-muted">Resep tulisan manual tetap dapat dicari. Hasil pencarian tidak otomatis dinyatakan sesuai atau tidak tersedia.</p></div>
              <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2"><Search size={17} className="text-muted"/><input className="w-full bg-transparent text-sm outline-none" value={query} onChange={e => setQueries(old => ({ ...old, [rx.id]: e.target.value }))} placeholder="Ketik nama obat / kekuatan / kode obat" aria-label={`Cari obat untuk ${rx.medicineName}`}/></label>
              <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-line p-2">
                {!filtered.length && <p className="p-3 text-sm text-muted">Tidak ditemukan. Coba nama lain, lalu periksa stok sebelum memutuskan resep luar.</p>}
                {filtered.map(m => {
                  const unitBad = !unitMatch(m, rx);
                  const strengthBad = strengthMismatch(m, rx);
                  const formBad = formMismatch(m, rx);
                  const blocked = unitBad || strengthBad || formBad || m.availableQty <= 0;
                  return <div key={m.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${m.id === row.medicineId ? 'border-sky-400 bg-sky-50' : 'border-line'}`}>
                    <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{m.name} {m.strength ?? ''}</p><p className="mt-1 text-xs text-muted">{m.dosageForm} · {m.packageDescription ?? m.unit} · <strong>{m.availableQty} {m.unit} tersedia</strong> · {rupiah(m.unitPrice)} / {m.unit}</p>
                      {unitBad && <p className="mt-1 text-xs font-medium text-amber-800">Satuan resep berbeda. Jangan konversi otomatis ke strip.</p>}
                      {strengthBad && <p className="mt-1 text-xs font-medium text-red-700">Kekuatan berbeda — klarifikasi ke dokter.</p>}
                      {formBad && <p className="mt-1 text-xs font-medium text-red-700">Bentuk sediaan berbeda — klarifikasi ke dokter.</p>}
                      {m.availableQty <= 0 && <p className="mt-1 text-xs text-amber-800">Stok kosong.</p>}
                    </div>
                    <button type="button" disabled={blocked || busy} onClick={() => selectMedicine(rx, m)} className="clinic-button-secondary shrink-0 disabled:cursor-not-allowed disabled:opacity-40">{m.id === row.medicineId ? 'Dipilih' : 'Pilih'}</button>
                  </div>;
                })}
              </div>
            </div>
            {row.choice === 'CLINIC' && med && <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
              <p className="font-semibold text-primary">Obat stok yang dicocokkan</p>
              <p className="mt-1 text-sm">{med.name} {med.strength ?? ''} · {med.dosageForm} · {med.packageDescription ?? med.unit}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm">Jumlah disiapkan di klinik ({med.unit})<input className="clinic-input mt-1 w-full" type="number" min="1" step="1" max={Math.min(Math.trunc(rx.quantity), med.availableQty)} value={row.dispenseQuantity} onChange={e => patchItem(rx.id, { dispenseQuantity: Number(e.target.value) || 0, outsideConfirmed: false })}/></label>
                <div className="rounded-lg bg-white p-3 text-sm"><p>Stok tersedia: <strong>{med.availableQty} {med.unit}</strong></p><p>Harga: <strong>{rupiah(med.unitPrice)} / {med.unit}</strong></p><p>Sisa belum dipenuhi: <strong>{amountText(left)} {rx.unit}</strong></p></div>
              </div>
              {reviewNeeded && <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={row.matchConfirmed} onChange={e => patchItem(rx.id, { matchConfirmed: e.target.checked })}/><span>Nama obat atau data resep tidak sepenuhnya sama/lengkap. Saya telah memeriksa dan mengklarifikasi kesesuaian pilihan obat dengan dokter bila diperlukan.</span></label>}
              {left > 0 && <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={row.outsideConfirmed} onChange={e => patchItem(rx.id, { outsideConfirmed: e.target.checked })}/><span>Sisa <strong>{amountText(left)} {rx.unit}</strong> sudah diperiksa dan akan dicatat sebagai resep luar.</span></label>}
            </div>}
            {row.choice === 'OUTSIDE' && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Seluruh <strong>{amountText(rx.quantity)} {rx.unit}</strong> ditetapkan sebagai resep luar. Belum ada stok klinik yang dicadangkan.</p>}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <p className="text-xs text-muted">Keputusan dibuat setelah Apoteker memeriksa stok, kesesuaian resep, dan kebutuhan klarifikasi.</p>
              <button type="button" className="clinic-button-secondary" disabled={busy} onClick={() => markOutside(rx)}>Tidak tersedia · Resep luar</button>
            </div>
          </> : <div className="rounded-xl border border-line bg-white p-3 text-sm">
            <p><strong>Disiapkan di klinik:</strong> {rx.allocation?.dispenseQuantity ?? 0} {rx.unit}{rx.allocation?.medicine ? ` — ${rx.allocation.medicine.name}` : ''}</p>
            <p className="mt-1"><strong>Resep luar:</strong> {amountText(rx.allocation?.outsideQuantity ?? 0)} {rx.unit}</p>
            <p className="mt-1"><strong>Biaya obat klinik:</strong> {rupiah((rx.allocation?.dispenseQuantity ?? 0) * (rx.allocation?.unitPrice ?? 0))}</p>
          </div>}
        </section>;
      })}</div>
      <section className="clinic-card space-y-3 p-5">
        <div className="flex items-center gap-2"><AlertTriangle size={19} className="text-amber-700"/><h2 className="font-semibold">Penyiapan dan Penyerahan</h2></div>
        <p className="text-sm text-muted">Dosis dan aturan pakai tetap berasal dari Dokter. Apoteker mencocokkan dengan stok dan kemasan; perbedaan kekuatan/bentuk harus diklarifikasi. Stok dicadangkan saat verifikasi dan baru dikurangi saat penyerahan setelah pembayaran.</p>
        {detail.status === 'VERIFIED' && <div className="space-y-3 rounded-2xl border border-teal-300 bg-gradient-to-r from-teal-50 to-cyan-50 p-4">
          <div className="flex items-center gap-2 text-teal-900"><PackageCheck size={20}/><h3 className="font-bold">Cetak etiket dan panggil pasien</h3></div>
          <p className="text-sm text-teal-900">Cetak etiket akan langsung membuka preview dan pilihan printer. Setelah etiket ditempel pada kemasan, konfirmasikan di bawah ini. Cetak resep luar juga perlu disiapkan jika ada.</p>
          <div className="flex flex-wrap gap-2">
            {printAvailable && <Link to={`/pharmacy/print/${detail.visitId}?kind=labels&auto=1`} className="inline-flex items-center gap-2 rounded-xl border border-teal-500 bg-white px-4 py-2.5 text-sm font-bold text-teal-800 hover:bg-teal-50"><Printer size={18}/> Cetak Etiket · Preview Printer</Link>}
            {outsideAvailable && <Link to={`/pharmacy/print/${detail.visitId}?kind=outside&auto=1`} className="inline-flex items-center gap-2 rounded-xl border border-teal-500 bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-50"><FileText size={18}/> Cetak Resep Luar</Link>}
          </div>
          {printAvailable && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-teal-200 bg-white p-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4" checked={labelsPrepared} onChange={e=>setPrepared('labels',e.target.checked)}/><span><strong>Saya sudah mencetak, memeriksa dan menempel etiket</strong> pada seluruh obat yang disiapkan.</span></label>}
          {outsideAvailable && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-teal-200 bg-white p-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4" checked={outsidePrepared} onChange={e=>setPrepared('outside',e.target.checked)}/><span><strong>Dokumen resep luar sudah dicetak dan diperiksa</strong> sesuai prosedur.</span></label>}
          <button type="button" disabled={busy||(printAvailable&&!labelsPrepared)||(outsideAvailable&&!outsidePrepared)} onClick={askReady} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-teal-700 px-6 py-4 text-base font-extrabold text-white shadow-lg shadow-teal-900/15 transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none sm:text-lg"><PackageCheck size={22}/>{allOutside?'DOKUMEN SIAP · PANGGIL PASIEN':'OBAT SIAP DISERAHKAN · PANGGIL PASIEN'}<ArrowRight size={20}/></button>
          <p className="text-center text-xs text-teal-900">Pemanggilan ke Loket Farmasi & Kasir otomatis melalui TV, maksimal 3 kali setiap ±9 detik. Kasir tidak memanggil ulang.</p>
        </div>}
        <div className="flex flex-wrap gap-2">
          {detail.status === 'PENDING' && <button disabled={busy} onClick={askVerify} className="clinic-button flex items-center gap-2"><ClipboardCheck size={18}/> Verifikasi Resep</button>}
          {detail.status !== 'PENDING' && detail.status !== 'VERIFIED' && (printAvailable||outsideAvailable) && <>
            {printAvailable && <Link to={`/pharmacy/print/${detail.visitId}?kind=labels&auto=1`} className="clinic-button-secondary flex items-center gap-2"><Printer size={17}/> Cetak Ulang Etiket</Link>}
            {outsideAvailable && <Link to={`/pharmacy/print/${detail.visitId}?kind=outside&auto=1`} className="clinic-button-secondary flex items-center gap-2"><FileText size={17}/> Cetak Ulang Resep Luar</Link>}
          </>}
          {detail.status === 'READY' && <button disabled={detail.visitStatus !== 'PAID' || busy} onClick={askDispense} className="clinic-button flex items-center gap-2"><Truck size={18}/> Konfirmasi Penyerahan</button>}
        </div>
        {detail.status === 'READY' && <p className="rounded-xl bg-teal-50 p-3 text-sm text-teal-900"><Check size={17} className="mr-1 inline"/> Pasien sudah dipanggil ke Loket Farmasi & Kasir melalui Smart TV. Kasir tidak perlu memanggil ulang.</p>}
        {detail.status === 'READY' && detail.visitStatus !== 'PAID' && <p className="text-xs text-amber-800">Menunggu pembayaran Kasir. Penyerahan terkunci sampai pembayaran dikonfirmasi.</p>}
        {detail.status === 'DISPENSED' && <p className="text-sm font-semibold text-emerald-700">Penyerahan selesai dan stok telah dikurangi.</p>}
      </section>
    </>}
    <ConfirmDialog open={!!confirm} title={confirm?.title ?? ''} description={confirm?.description ?? ''} confirmLabel={confirm?.label ?? 'Ya'} danger={confirm?.danger} loading={busy} onCancel={() => setConfirm(null)} onConfirm={() => void runConfirm()}/>
  </div>;
}
