import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, RefreshCw, Search, Stethoscope } from 'lucide-react';
import { doctorApi } from './doctor.api';
import type { RecordListItem } from './doctor.types';
import { errorMessage } from '../system-admin/user.api';

type RecordFilter = 'all' | 'month' | 'week';

function jakartaToday(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (name: string) => parts.find(item => item.type === name)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function readableDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '-';
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}
function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase() || 'P';
}
function isWithinDays(dateString: string, days: number): boolean {
  const date = Date.parse(`${dateString}T00:00:00+07:00`);
  return Number.isFinite(date) && date >= Date.now() - days * 24 * 60 * 60 * 1000;
}

export default function DoctorRecordsPage() {
  const [records, setRecords] = useState<RecordListItem[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RecordFilter>('all');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const month = jakartaToday().slice(0, 7);

  async function load() {
    setLoading(true);
    try {
      setRecords(await doctorApi.records());
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  const stats = useMemo(() => [
    { label: 'Total rekam medis', count: records.length },
    { label: 'Pasien tercatat', count: new Set(records.map(r => r.medicalRecordNumber || r.patient)).size },
    { label: 'Bulan ini', count: records.filter(r => r.date.startsWith(month)).length },
    { label: '7 hari terakhir', count: records.filter(r => isWithinDays(r.date, 7)).length },
  ], [records, month]);
  const visible = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('id-ID');
    return records.filter(record => {
      if (filter === 'month' && !record.date.startsWith(month)) return false;
      if (filter === 'week' && !isWithinDays(record.date, 7)) return false;
      return [record.patient, record.medicalRecordNumber || '', record.visitNumber || '', record.queueNumber, record.polyclinic, record.date]
        .some(value => value.toLocaleLowerCase('id-ID').includes(normalized));
    });
  }, [records, search, filter, month]);

  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="page-title">Rekam medis</h1>
        <p className="mt-1 text-sm text-muted">Lihat riwayat pemeriksaan pasien yang sudah diselesaikan oleh akun dokter ini.</p>
      </div>
      <button type="button" className="clinic-button-secondary" disabled={loading} onClick={() => void load()}>
        <RefreshCw size={16} className={loading ? 'animate-spin' : ''}/> Muat ulang
      </button>
    </header>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, count }) => <article className="clinic-card p-5" key={label}>
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-2 text-3xl font-bold text-primary">{count}</p>
      </article>)}
    </div>

    {error && <div className="notice-error" role="alert">{error}</div>}

    <section className="clinic-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <label className="relative block min-w-[220px] flex-1 sm:max-w-lg">
          <span className="sr-only">Cari rekam medis</span>
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/>
          <input className="clinic-input pl-10" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Cari nama pasien, nomor RM, poli, atau kunjungan..."/>
        </label>
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-app p-1" aria-label="Filter rekam medis">
          {([
            ['all', 'Semua'], ['month', 'Bulan ini'], ['week', '7 hari'],
          ] as const).map(([value, label]) => <button key={value} type="button"
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${filter === value ? 'bg-white text-primary shadow-sm' : 'text-muted hover:text-ink'}`}
            aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        <span className="text-xs text-muted">{visible.length} rekam medis</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[750px] text-left text-sm">
          <thead className="border-y border-line bg-app text-xs text-muted">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Pasien</th>
              <th scope="col" className="px-4 py-3 font-semibold">Poli</th>
              <th scope="col" className="px-4 py-3 font-semibold">Antrean</th>
              <th scope="col" className="px-4 py-3 font-semibold">Nomor kunjungan</th>
              <th scope="col" className="px-4 py-3 font-semibold">Tanggal pemeriksaan</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(record => <tr className="border-b border-line last:border-b-0 hover:bg-app/60" key={record.id}>
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-white">{initials(record.patient)}</span>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{record.patient}</p>
                    <p className="mt-0.5 text-xs text-muted">RM {record.medicalRecordNumber || '-'}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3.5 text-ink">{record.polyclinic}</td>
              <td className="px-4 py-3.5 font-semibold text-ink">{record.queueNumber}</td>
              <td className="px-4 py-3.5 text-ink">{record.visitNumber || '-'}</td>
              <td className="px-4 py-3.5 text-ink">{readableDate(record.date)}</td>
              <td className="px-4 py-3.5"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Selesai</span></td>
              <td className="px-4 py-3.5 text-right">
                <Link to={`/doctor/medical-records/${record.visitId}`}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                  Detail <ArrowUpRight size={15}/>
                </Link>
              </td>
            </tr>)}
          </tbody>
        </table>
        {!loading && visible.length === 0 && <div className="flex flex-col items-center gap-2 p-10 text-center">
          <Stethoscope size={25} className="text-muted"/>
          <p className="font-medium text-ink">Belum ada rekam medis yang sesuai.</p>
          <p className="text-sm text-muted">Coba ubah kata pencarian atau filter yang dipilih.</p>
        </div>}
        {loading && <p className="p-6 text-center text-sm text-muted">Memuat rekam medis...</p>}
      </div>
    </section>
  </div>;
}
