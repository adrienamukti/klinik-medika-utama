import type { ReportChart } from './clinic-head.types';
import { display, formatDay } from './clinic-head.api';

const palette = ['#1e7183', '#2ba3b1', '#78b5c2', '#8eafbe', '#427489', '#a0cbd1', '#b5d8df', '#37616b', '#8dd4da', '#6d99a7'];
const formatAxis = (n: number, money: boolean) => money && n >= 1000000 ? `${(n / 1000000).toFixed(n % 1000000 ? 1 : 0)} jt` : money && n >= 1000 ? `${Math.round(n / 1000)} rb` : display(n);
const label = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) ? formatDay(s) : s;

function Empty() {
  return <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-line bg-app px-5 text-center text-sm text-muted">Belum ada data pada periode ini. Coba pilih tanggal lain.</div>;
}
function LineGraph({ chart }: { chart: ReportChart }) {
  const points = chart.points;
  if (!points.length || points.every(p => p.value === 0)) return <Empty />;
  const width = 760, height = 260, left = 64, right = 22, top = 18, bottom = 53;
  const usableWidth = width - left - right, usableHeight = height - top - bottom;
  const max = Math.max(1, ...points.map(p => p.value));
  const x = (i: number) => left + (points.length === 1 ? usableWidth / 2 : i * usableWidth / (points.length - 1));
  const y = (v: number) => top + usableHeight - v / max * usableHeight;
  const coords = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  const area = `${left},${top + usableHeight} ${coords} ${x(points.length - 1)},${top + usableHeight}`;
  const ticks = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  return <div className="w-full overflow-x-auto" role="img" aria-label={`${chart.title}. ${points.map(p => `${label(p.label)}: ${display(p.value, chart.format)}`).join('; ')}`}>
    <svg viewBox={`0 0 ${width} ${height}`} className="h-[220px] min-w-[490px] w-full" aria-hidden="true">
      {[0, 0.25, 0.5, 0.75, 1].map((f, i) => <g key={i}>
        <line x1={left} x2={width - right} y1={top + usableHeight * (1 - f)} y2={top + usableHeight * (1 - f)} stroke="#e1eaed" strokeDasharray={i ? '4 5' : undefined} />
        <text x={left - 11} y={top + usableHeight * (1 - f) + 4} textAnchor="end" fill="#607680" fontSize="11">{formatAxis(Math.round(f * max), chart.format === 'money')}</text>
      </g>)}
      <polygon points={area} fill="#deeff3" opacity="0.7" />
      <polyline points={coords} fill="none" stroke="#1e7183" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
      {points.length <= 31 && points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r="3" fill="#1e7183" stroke="white" strokeWidth="1.5" />)}
      {ticks.map(i => <text key={i} x={x(i)} y={height - 20} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} fill="#536b74" fontSize="12">{label(points[i].label)}</text>)}
    </svg>
  </div>;
}
function BarGraph({ chart }: { chart: ReportChart }) {
  const points = chart.points.slice(0, 12);
  if (!points.length || points.every(p => p.value === 0)) return <Empty />;
  const max = Math.max(1, ...points.map(p => p.value));
  return <div role="img" aria-label={`${chart.title}. ${points.map(p => `${p.label}: ${display(p.value, chart.format)}`).join('; ')}`} className="space-y-4">
    {points.map((p, i) => <div key={`${p.label}-${i}`}>
      <div className="mb-1.5 flex items-start justify-between gap-3 text-xs sm:text-sm"><span className="min-w-0 break-words text-ink">{p.label}</span><strong className="shrink-0 tabular-nums">{display(p.value, chart.format)}</strong></div>
      <div className="h-3.5 overflow-hidden rounded-full bg-app"><div className="h-full rounded-full" style={{ width: `${Math.max(0, p.value / max * 100)}%`, background: palette[i % palette.length] }} /></div>
    </div>)}
  </div>;
}
function DonutGraph({ chart }: { chart: ReportChart }) {
  const points = chart.points.filter(p => p.value > 0);
  if (!points.length) return <Empty />;
  const total = points.reduce((a, b) => a + b.value, 0), circumference = 2 * Math.PI * 75;
  let offset = 0;
  const slices = points.map((p, i) => { const length = (p.value / total) * circumference; const result = { ...p, length, offset, color: palette[i % palette.length] }; offset += length; return result; });
  return <div className="grid items-center gap-6 sm:grid-cols-[210px_1fr]" role="img" aria-label={`${chart.title}. ${points.map(p => `${p.label}: ${display(p.value, chart.format)}`).join('; ')}`}>
    <svg viewBox="0 0 220 220" className="mx-auto w-[200px] max-w-full" aria-hidden="true">
      <circle cx="110" cy="110" r="75" fill="none" stroke="#edf4f5" strokeWidth="30" />
      {slices.map((s, i) => <circle key={i} cx="110" cy="110" r="75" fill="none" stroke={s.color} strokeWidth="30" transform="rotate(-90 110 110)" strokeDasharray={`${Math.max(0,s.length - 1)} ${circumference}`} strokeDashoffset={-s.offset} />)}
      <text x="110" y="103" textAnchor="middle" fontSize="27" fontWeight="700" fill="#172d35">{display(total, chart.format)}</text>
      <text x="110" y="124" textAnchor="middle" fontSize="11" fill="#536b74">Total</text>
    </svg>
    <div className="space-y-2.5">{slices.map((s, i) => <div key={i} className="flex items-start justify-between gap-3 text-sm">
      <span className="flex items-start gap-2"><span className="mt-[6px] size-2.5 shrink-0 rounded-full" style={{ background: s.color }} /><span className="text-ink">{s.label}</span></span>
      <span className="shrink-0 text-right font-semibold tabular-nums">{display(s.value, chart.format)} <span className="text-xs font-normal text-muted">({Math.round(s.value / total * 100)}%)</span></span>
    </div>)}</div>
  </div>;
}
export default function ReportChartCard({ chart }: { chart: ReportChart }) {
  return <section className="clinic-card min-w-0 p-5 sm:p-6">
    <div className="mb-5"><h2 className="text-base font-bold text-ink">{chart.title}</h2><p className="mt-1 text-xs text-muted">{chart.subtitle}</p></div>
    {chart.type === 'line' ? <LineGraph chart={chart} /> : chart.type === 'bar' ? <BarGraph chart={chart} /> : <DonutGraph chart={chart} />}
  </section>;
}
