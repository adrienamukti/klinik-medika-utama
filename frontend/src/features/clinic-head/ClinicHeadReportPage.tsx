import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarRange, Download, Printer, RefreshCw } from 'lucide-react';
import { clinicDay, clinicHeadApi, display, formatDay, thirtyDaysAgo } from './clinic-head.api';
import { errorMessage } from '../system-admin/user.api';
import type { ClinicReport, ReportKind } from './clinic-head.types';
import ReportChartCard from './ReportCharts';
import './clinic-head-print.css';

const allowed: ReportKind[] = ['visits', 'revenue', 'doctors', 'pharmacy', 'payments'];
const reportSummaries: Record<ReportKind, string> = {
  visits: 'Perkembangan kunjungan dan distribusi layanan klinik.',
  revenue: 'Tren pemasukan dan kontribusi setiap layanan.',
  doctors: 'Ringkasan pemeriksaan dan tindakan per dokter.',
  pharmacy: 'Penyerahan obat dan kondisi persediaan terkini.',
  payments: 'Ringkasan transaksi dan metode pembayaran.',
};
function csvValue(value: string | number) {
  let text = String(value ?? '');
  // Teks yang berawal dengan formula Excel tidak boleh dijalankan saat CSV dibuka.
  if (/^[\s]*[=+@\-\t\r]/.test(text) && typeof value === 'string') text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
function exportCsv(report: ClinicReport) {
  const headings = report.table.columns.map(col => col.label);
  const lines = [headings.map(csvValue).join(','), ...report.table.rows.map(row => report.table.columns.map(col => csvValue(row[col.key] ?? '')).join(','))];
  const csv = '\ufeff' + lines.join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `klinik-medika-utama-${report.key}-${report.from}-${report.to}.csv`;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}
function RenderValue({ value, format }: { value: string | number; format?: 'number' | 'money' | 'percent' }) {
  return <>{typeof value === 'number' ? display(value, format) : /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDay(value) : value}</>;
}
export default function ClinicHeadReportPage() {
  const { kind: rawKind } = useParams();
  const kind = allowed.find(key => key === rawKind);
  const [start, setStart] = useState(thirtyDaysAgo);
  const [end, setEnd] = useState(clinicDay);
  const [requested, setRequested] = useState({ from: start, to: end });
  const [data, setData] = useState<ClinicReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!kind) return;
    let active = true;
    setLoading(true); setError(''); setData(null);
    clinicHeadApi.report(kind, requested.from, requested.to).then(response => { if (active) setData(response); })
      .catch(err => { if (active) setError(errorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, requested]);
  if (!kind) return <section className="clinic-card p-6"><h1 className="page-title">Laporan tidak ditemukan</h1><Link className="mt-4 inline-flex text-primary" to="/clinic-head">Kembali ke dashboard</Link></section>;
  function applyFilter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (start > end) { setError('Tanggal awal tidak boleh melebihi tanggal akhir.'); return; }
    const days = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000) + 1;
    if (days > 366) { setError('Rentang maksimal 366 hari.'); return; }
    setRequested({ from: start, to: end });
  }
  return <div className="clinic-report-page space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><Link to="/clinic-head" className="report-no-print mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"><ArrowLeft size={16} /> Kembali ke Dashboard</Link>
        <p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">Klinik Medika Utama · Kepala Klinik</p>
        <h1 className="page-title mt-1">{data?.title ?? 'Laporan Klinik'}</h1>
        <p className="mt-1 max-w-[800px] text-sm leading-6 text-muted">{reportSummaries[kind]}</p>
        {data && <p className="mt-1 text-xs font-medium text-muted">Periode: {formatDay(data.from)} – {formatDay(data.to)}</p>}
      </div>
      {data && <div className="report-no-print flex flex-wrap items-center gap-2">
        <button className="clinic-button-secondary" type="button" onClick={() => exportCsv(data)}><Download size={17} /> Ekspor CSV</button>
        <button className="clinic-button-secondary" type="button" onClick={() => window.print()}><Printer size={17} /> Cetak / Simpan PDF</button>
      </div>}
    </header>
    <form onSubmit={applyFilter} className="report-no-print clinic-card flex flex-wrap items-end gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-2 self-center text-sm font-semibold text-ink"><CalendarRange size={18} className="text-primary" /> Filter Periode</div>
      <label className="min-w-[145px] flex-1 text-xs font-semibold text-muted">Dari tanggal<input type="date" required className="clinic-input mt-1.5" value={start} max={end} onChange={e => setStart(e.target.value)} /></label>
      <label className="min-w-[145px] flex-1 text-xs font-semibold text-muted">Sampai tanggal<input type="date" required className="clinic-input mt-1.5" value={end} min={start} onChange={e => setEnd(e.target.value)} /></label>
      <button type="submit" disabled={loading} className="clinic-button"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Tampilkan</button>
    </form>
    {error && <p role="alert" className="notice-error">{error}</p>}
    {loading && <div role="status" className="clinic-card animate-pulse p-8 text-sm text-muted">Memuat statistik dan grafik laporan...</div>}
    {data && <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{data.metrics.map(m => <article key={m.label} className="clinic-card p-5"><p className="text-xs font-semibold text-muted">{m.label}</p><p className="mt-3 break-words text-2xl font-bold tabular-nums text-primary">{display(m.value, m.format)}{m.detail?.startsWith('Persen') ? '%' : ''}</p>{m.detail && <p className="mt-1 text-xs text-muted">{m.detail}</p>}</article>)}</section>
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">{data.charts.map((c, i) => <ReportChartCard key={`${c.title}-${i}`} chart={c} />)}</div>
      <section className="clinic-card overflow-hidden"><div className="border-b border-line px-5 py-4 sm:px-6"><h2 className="text-base font-bold">{data.table.title}</h2><p className="mt-0.5 text-xs text-muted">{data.table.rows.length} data</p></div>
        <div className="w-full overflow-x-auto"><table className="clinic-table"><thead><tr>{data.table.columns.map(c => <th key={c.key} scope="col" className={c.format ? 'text-right' : ''}>{c.label}</th>)}</tr></thead>
          <tbody>{data.table.rows.length ? data.table.rows.map((r, i) => <tr key={i}>{data.table.columns.map(col => <td key={col.key} className={col.format ? 'text-right font-medium tabular-nums' : ''}><RenderValue value={r[col.key] ?? '—'} format={col.format} /></td>)}</tr>) : <tr><td colSpan={data.table.columns.length} className="py-12 text-center text-muted">Belum ada data pada periode ini.</td></tr>}</tbody>
        </table></div>
      </section>
    </>}
  </div>;
}
