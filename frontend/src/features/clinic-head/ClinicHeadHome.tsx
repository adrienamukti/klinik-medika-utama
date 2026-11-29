import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, CalendarDays, ClipboardList, Clock3, PackageSearch, RefreshCw, Stethoscope, Wallet } from 'lucide-react';
import type { AuthUser } from '../auth/auth.types';
import { errorMessage } from '../system-admin/user.api';
import { clinicHeadApi, display, formatDay } from './clinic-head.api';
import type { ClinicDashboard, ReportKind } from './clinic-head.types';
import ReportChartCard from './ReportCharts';

const reportMenu: { kind: ReportKind; title: string; subtitle: string; icon: typeof CalendarDays }[] = [
  { kind: 'visits', title: 'Kunjungan', subtitle: 'Tren pasien, jenis kunjungan, dan poli', icon: CalendarDays },
  { kind: 'revenue', title: 'Pendapatan', subtitle: 'Pemasukan dan rincian kategori layanan', icon: Banknote },
  { kind: 'doctors', title: 'Pelayanan Dokter', subtitle: 'Pemeriksaan dan tindakan per dokter', icon: Stethoscope },
  { kind: 'pharmacy', title: 'Farmasi & Stok', subtitle: 'Penyerahan obat serta persediaan terkini', icon: PackageSearch },
  { kind: 'payments', title: 'Pembayaran', subtitle: 'Jumlah pembayaran, metode, dan nominal', icon: Wallet },
];
export default function ClinicHeadHome({ user }: { user: AuthUser }) {
  const [data, setData] = useState<ClinicDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  async function load() {
    setLoading(true);
    try { const result = await clinicHeadApi.dashboard(); setData(result); setError(''); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const symbols = [CalendarDays, Banknote, Clock3, ClipboardList, PackageSearch];
  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">Ringkasan Operasional</p><h1 className="page-title mt-1">Dashboard Kepala Klinik</h1>
        <p className="mt-1 text-sm text-muted">Selamat datang, {user.fullName}. Pantau pelayanan dan keuangan Klinik Medika Utama.</p>
        {data && <p className="mt-1 text-xs text-muted">Periode grafik: {formatDay(data.period.from)} – {formatDay(data.period.to)}</p>}</div>
      <button type="button" onClick={() => void load()} disabled={loading} className="clinic-button-secondary"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Muat ulang</button>
    </header>
    {error && <p role="alert" className="notice-error">{error}</p>}
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {(data?.metrics ?? Array.from({ length: 5 }, (_, i) => ({ label: ['Kunjungan hari ini', 'Pendapatan hari ini', 'Menunggu pembayaran', 'Menunggu Farmasi', 'Stok menipis / habis'][i], value: 0, format: i === 1 ? 'money' : 'number' } as const))).map((m, i) => {
        const Icon = symbols[i] ?? CalendarDays;
        return <article key={m.label} className="clinic-card p-5"><div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold text-muted">{m.label}</p><Icon size={18} className="shrink-0 text-primary" /></div>
          <p className="mt-4 break-words text-2xl font-bold tabular-nums tracking-tight text-primary">{loading ? '…' : display(m.value, m.format)}</p></article>;
      })}
    </section>
    {data && <ReportChartCard chart={data.revenueChart} />}
    <section className="space-y-3"><div className="flex items-center gap-2"><ClipboardList className="text-primary" size={19} /><h2 className="text-lg font-bold">Laporan dan grafik</h2></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{reportMenu.map(item => { const Icon = item.icon; return <Link key={item.kind} to={`/clinic-head/reports/${item.kind}`} className="clinic-card group flex items-start gap-3 p-5 transition-colors hover:border-primary hover:bg-white">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e6f2f4] text-primary"><Icon size={21} /></div><div className="min-w-0 flex-1"><h3 className="font-semibold text-ink">{item.title}</h3><p className="mt-1 text-xs leading-5 text-muted">{item.subtitle}</p></div><ArrowRight size={17} className="mt-2 shrink-0 text-primary" /></Link>; })}</div>
    </section>
  </div>;
}
