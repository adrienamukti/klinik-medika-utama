import prisma from '../../config/database.ts';
import { AppError } from '../../utils/app-error.ts';
import { clinicToday, parseDate } from '../registration/registration.utils.ts';

type Metric = { label: string; value: number; format: 'number' | 'money'; detail?: string };
type Point = { label: string; value: number };
type Chart = { title: string; subtitle: string; type: 'line' | 'bar' | 'donut'; format: 'number' | 'money'; points: Point[] };
type Column = { key: string; label: string; format?: 'number' | 'money' | 'percent' };
type Row = Record<string, string | number>;
type Report = { key: string; title: string; description: string; from: string; to: string; metrics: Metric[]; charts: Chart[]; table: { title: string; columns: Column[]; rows: Row[] }; notes: string[] };

type Window = { from: string; to: string; start: Date; end: Date; paymentStart: Date; paymentEnd: Date; days: number };
const dayMs = 86400000;
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const idDate = (instant: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
const sum = (items: number[]) => items.reduce((a, b) => a + b, 0);
const sorted = (map: Map<string, number>): Point[] => [...map].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, 'id'));
const add = (map: Map<string, number>, key: string, count = 1) => map.set(key, (map.get(key) ?? 0) + count);
const tr = (key: string) => ({ SICK: 'Kunjungan Sakit', EMERGENCY: 'Gawat Darurat', MCU: 'Medical Check Up', HEALTH_CERTIFICATE: 'Surat Keterangan Sehat' } as Record<string, string>)[key] ?? key;
const cat = (key: string) => ({ ADMINISTRATION: 'Administrasi', CONSULTATION: 'Pemeriksaan', PROCEDURE: 'Tindakan Medis', MEDICINE: 'Obat', CERTIFICATE: 'Surat Keterangan Sehat', MCU: 'Medical Check Up' } as Record<string, string>)[key] ?? key;

function createWindow(inputFrom: unknown, inputTo: unknown): Window {
  const today = clinicToday();
  const startDate = parseDate(typeof inputFrom === 'string' && inputFrom ? inputFrom : isoDate(new Date(parseDate(today).getTime() - 29 * dayMs)));
  const endDate = parseDate(typeof inputTo === 'string' && inputTo ? inputTo : today);
  const days = Math.round((endDate.getTime() - startDate.getTime()) / dayMs) + 1;
  if (days < 1) throw new AppError('Tanggal awal tidak boleh melebihi tanggal akhir.', 400);
  if (days > 366) throw new AppError('Periode laporan maksimal 366 hari. Pilih rentang tanggal lebih pendek.', 400);
  const from = isoDate(startDate);
  const to = isoDate(endDate);
  // @db.Date (Visit.visitDate) memakai tanggal UTC; waktu pembayaran memakai WIB (+07:00).
  return { from, to, start: startDate, end: new Date(endDate.getTime() + dayMs),
    paymentStart: new Date(`${from}T00:00:00+07:00`),
    paymentEnd: new Date(new Date(`${to}T00:00:00+07:00`).getTime() + dayMs), days };
}
function bucket(date: string, w: Window): string {
  if (w.days <= 31) return date;
  if (w.days <= 91) {
    const d = parseDate(date);
    const daysFromMonday = (d.getUTCDay() + 6) % 7;
    return isoDate(new Date(d.getTime() - daysFromMonday * dayMs));
  }
  return `${date.slice(0, 7)}-01`;
}
function timeline(map: Map<string, number>, w: Window): Point[] {
  const keys = new Set<string>(map.keys());
  for (let t = w.start.getTime(); t < w.end.getTime(); t += dayMs) keys.add(bucket(isoDate(new Date(t)), w));
  return [...keys].sort().map(label => ({ label, value: map.get(label) ?? 0 }));
}
function metric(label: string, value: number, format: 'number' | 'money' = 'number', detail?: string): Metric { return { label, value, format, detail }; }
function chart(title: string, subtitle: string, type: Chart['type'], points: Point[], format: Chart['format'] = 'number'): Chart { return { title, subtitle, type, format, points }; }

async function visitsReport(w: Window): Promise<Report> {
  const visits = await prisma.visit.findMany({ where: { visitDate: { gte: w.start, lt: w.end } },
    select: { visitDate: true, visitType: true, visitStatus: true, polyclinic: { select: { name: true } }, medicalRecord: { select: { status: true } } } });
  const byDate = new Map<string, number>(), byType = new Map<string, number>();
  const byPoli = new Map<string, { total: number; completed: number; canceled: number }>();
  let completed = 0, canceled = 0;
  for (const v of visits) {
    const isCancel = v.visitStatus === 'CANCELLED';
    if (isCancel) { canceled++; continue; }
    if (v.medicalRecord?.status === 'COMPLETED') completed++;
    add(byDate, bucket(isoDate(v.visitDate), w));
    add(byType, tr(v.visitType));
    const p = byPoli.get(v.polyclinic.name) ?? { total: 0, completed: 0, canceled: 0 };
    p.total++; if (v.medicalRecord?.status === 'COMPLETED') p.completed++;
    byPoli.set(v.polyclinic.name, p);
  }
  const n = visits.length - canceled;
  const rows = [...byPoli].map(([polyclinic, x]) => ({ polyclinic, visits: x.total, examined: x.completed, percent: x.total ? Math.round(x.completed / x.total * 100) : 0 })).sort((a, b) => b.visits - a.visits);
  return { key: 'visits', title: 'Laporan Kunjungan', description: 'Pergerakan kunjungan dan distribusi layanan. Pendaftaran yang dibatalkan dihitung terpisah.', from: w.from, to: w.to,
    metrics: [metric('Kunjungan aktif/tercatat', n), metric('Selesai diperiksa', completed), metric('Dibatalkan', canceled), metric('Tingkat pemeriksaan', n ? Math.round(completed / n * 100) : 0, 'number', 'Persen dari kunjungan tidak dibatalkan')],
    charts: [chart('Tren kunjungan', 'Jumlah kunjungan berdasarkan tanggal pendaftaran', 'line', timeline(byDate, w)), chart('Jenis kunjungan', 'Komposisi layanan pada periode terpilih', 'donut', sorted(byType))],
    table: { title: 'Kunjungan menurut poliklinik', columns: [{ key: 'polyclinic', label: 'Poliklinik' }, { key: 'visits', label: 'Kunjungan', format: 'number' }, { key: 'examined', label: 'Diperiksa', format: 'number' }, { key: 'percent', label: 'Selesai diperiksa', format: 'percent' }], rows },
    notes: ['Kunjungan dibatalkan tidak masuk grafik kunjungan aktif.', 'Selesai diperiksa berarti Medical Record berstatus COMPLETED, bukan semata-mata pembayaran lunas.'] };
}
async function paidData(w: Window) {
  return prisma.cashierPayment.findMany({ where: { paidAt: { gte: w.paymentStart, lt: w.paymentEnd } },
    select: { paidAt: true, method: true, amount: true, invoice: { select: { items: { select: { category: true, description: true, quantity: true, lineTotal: true } }, visit: { select: { visitType: true } } } } } });
}
async function revenueReport(w: Window): Promise<Report> {
  const payments = await paidData(w);
  const daily = new Map<string, number>(), categories = new Map<string, number>();
  const details = new Map<string, { category: string; description: string; count: number; amount: number }>();
  for (const p of payments) {
    add(daily, bucket(idDate(p.paidAt), w), p.amount);
    for (const i of p.invoice.items) {
      add(categories, cat(i.category), i.lineTotal);
      const key = `${i.category}|${i.description}`;
      const d = details.get(key) ?? { category: cat(i.category), description: i.description, count: 0, amount: 0 };
      d.count += i.quantity; d.amount += i.lineTotal; details.set(key, d);
    }
  }
  const total = sum(payments.map(p => p.amount));
  const breakdownSum = sum([...categories.values()]);
  return { key: 'revenue', title: 'Laporan Pendapatan', description: 'Pemasukan dari pembayaran lunas, berdasarkan tanggal pembayaran WIB dan snapshot kuitansi.', from: w.from, to: w.to,
    metrics: [metric('Pendapatan lunas', total, 'money'), metric('Transaksi lunas', payments.length), metric('Rata-rata transaksi', payments.length ? Math.round(total / payments.length) : 0, 'money'), metric('Komponen tertagih', breakdownSum, 'money')],
    charts: [chart('Tren pendapatan', 'Nominal pembayaran lunas per periode', 'line', timeline(daily, w), 'money'), chart('Kontribusi kategori', 'Berdasarkan item kuitansi, bukan tarif terbaru', 'bar', sorted(categories), 'money')],
    table: { title: 'Pendapatan menurut item layanan', columns: [{ key: 'category', label: 'Kategori' }, { key: 'description', label: 'Layanan / Obat' }, { key: 'count', label: 'Jumlah', format: 'number' }, { key: 'amount', label: 'Pendapatan', format: 'money' }], rows: [...details.values()].sort((a, b) => b.amount - a.amount) },
    notes: ['Pendapatan dihitung dari CashierPayment yang telah tercatat, bukan dari tagihan menunggu bayar.', 'Pengelompokan kategori menggunakan CashierInvoiceItem (snapshot saat pembayaran). Tidak ada data pengembalian dana pada skema saat ini.'] };
}
async function doctorsReport(w: Window): Promise<Report> {
  const visits = await prisma.visit.findMany({ where: { visitDate: { gte: w.start, lt: w.end }, visitStatus: { not: 'CANCELLED' } },
    select: { doctor: { select: { id: true, fullName: true } }, polyclinic: { select: { name: true } },
      medicalRecord: { select: { status: true, procedures: { select: { quantity: true } } } } } });
  const doctors = new Map<string, { doctor: string; polyclinic: string; assigned: number; completed: number; procedures: number }>();
  for (const v of visits) {
    const key = v.doctor.id.toString();
    const d = doctors.get(key) ?? { doctor: v.doctor.fullName, polyclinic: v.polyclinic.name, assigned: 0, completed: 0, procedures: 0 };
    d.assigned++;
    if (v.medicalRecord?.status === 'COMPLETED') d.completed++;
    if (v.medicalRecord?.status === 'COMPLETED') d.procedures += sum((v.medicalRecord.procedures ?? []).map(p => p.quantity));
    doctors.set(key, d);
  }
  const rows = [...doctors.values()].map(d => ({ ...d, percent: d.assigned ? Math.round(d.completed / d.assigned * 100) : 0 })).sort((a, b) => b.completed - a.completed);
  return { key: 'doctors', title: 'Laporan Pelayanan Dokter', description: 'Jumlah pasien terdaftar dan pemeriksaan selesai menurut dokter, tanpa menampilkan identitas pasien.', from: w.from, to: w.to,
    metrics: [metric('Dokter yang menangani', rows.length), metric('Kunjungan terdaftar', sum(rows.map(x => x.assigned))), metric('Pemeriksaan selesai', sum(rows.map(x => x.completed))), metric('Jumlah tindakan', sum(rows.map(x => x.procedures)))],
    charts: [chart('Pemeriksaan selesai per dokter', 'Rekam medis yang diselesaikan selama periode kunjungan', 'bar', rows.map(r => ({ label: r.doctor, value: r.completed }))),
      chart('Tindakan medis per dokter', 'Jumlah unit tindakan dari pemeriksaan dalam periode', 'bar', rows.map(r => ({ label: r.doctor, value: r.procedures })))],
    table: { title: 'Produktivitas pelayanan', columns: [{ key: 'doctor', label: 'Dokter' }, { key: 'polyclinic', label: 'Poliklinik*' }, { key: 'assigned', label: 'Terdaftar', format: 'number' }, { key: 'completed', label: 'Selesai', format: 'number' }, { key: 'procedures', label: 'Tindakan', format: 'number' }, { key: 'percent', label: 'Pemeriksaan selesai', format: 'percent' }], rows },
    notes: ['*Kolom poliklinik menunjukkan poliklinik kunjungan pertama pada periode; satu dokter dapat menangani lebih dari satu poliklinik.', 'Jumlah tindakan adalah kuantitas tindakan, bukan jumlah jenis tindakan.'] };
}
async function pharmacyReport(w: Window): Promise<Report> {
  const [orders, deliveries, medicines] = await Promise.all([
    prisma.pharmacyOrder.findMany({ where: { createdAt: { gte: w.paymentStart, lt: w.paymentEnd } },
      select: { status: true, items: { select: { outsideQuantity: true } } } }),
    prisma.pharmacyOrder.findMany({ where: { status: 'DISPENSED', dispensedAt: { gte: w.paymentStart, lt: w.paymentEnd } },
      select: { dispensedAt: true, items: { select: { dispenseQuantity: true, medicine: { select: { name: true, strength: true, unit: true } } } } } }),
    prisma.medicine.findMany({ where: { isActive: true }, select: { name: true, strength: true, stockQty: true, reservedQty: true, unit: true }, orderBy: [{ stockQty: 'asc' }, { name: 'asc' }] }),
  ]);
  const statuses = new Map<string, number>(), dispensed = new Map<string, number>(), daily = new Map<string, number>();
  let outsideItems = 0, dispensedOrders = 0, dispensedPacks = 0;
  for (const o of orders) {
    add(statuses, ({ PENDING: 'Menunggu', VERIFIED: 'Terverifikasi', READY: 'Siap', DISPENSED: 'Diserahkan' } as Record<string, string>)[o.status] ?? o.status);
    for (const i of o.items) if (i.outsideQuantity.toNumber() > 0) outsideItems++;
  }
  for (const o of deliveries) {
    if (!o.dispensedAt) continue;
    dispensedOrders++;
    add(daily, bucket(idDate(o.dispensedAt), w));
    for (const i of o.items) if (i.medicine && i.dispenseQuantity > 0) {
      dispensedPacks += i.dispenseQuantity;
      add(dispensed, `${i.medicine.name}${i.medicine.strength ? ' ' + i.medicine.strength : ''} (${i.medicine.unit})`, i.dispenseQuantity);
    }
  }
  const low = medicines.filter(m => m.stockQty - m.reservedQty <= 5);
  const rows = medicines.map(m => ({ medicine: [m.name, m.strength].filter(Boolean).join(' '), unit: m.unit, stock: m.stockQty, reserved: m.reservedQty, available: m.stockQty - m.reservedQty,
    status: m.stockQty - m.reservedQty <= 0 ? 'Habis' : m.stockQty - m.reservedQty <= 5 ? 'Menipis' : 'Cukup' }));
  return { key: 'pharmacy', title: 'Laporan Farmasi & Stok', description: 'Penyerahan obat yang sudah dilakukan serta stok tersedia saat ini. Keduanya tidak boleh tertukar dengan stok dicadangkan.', from: w.from, to: w.to,
    metrics: [metric('Resep masuk pada periode', orders.length), metric('Resep diserahkan', dispensedOrders), metric('Kemasan diserahkan', dispensedPacks), metric('Obat menipis/habis sekarang', low.length)],
    charts: [chart('Penyerahan resep', 'Jumlah resep yang diserahkan berdasarkan tanggal', 'line', timeline(daily, w)), chart('Obat diserahkan terbanyak', 'Jumlah kemasan yang sudah diserahkan', 'bar', sorted(dispensed).slice(0, 10)), chart('Status resep masuk', 'Status terkini resep yang dibuat pada periode', 'donut', sorted(statuses))],
    table: { title: 'Posisi stok saat ini (semua obat aktif)', columns: [{ key: 'medicine', label: 'Nama obat' }, { key: 'unit', label: 'Satuan' }, { key: 'stock', label: 'Stok fisik', format: 'number' }, { key: 'reserved', label: 'Dicadangkan', format: 'number' }, { key: 'available', label: 'Tersedia', format: 'number' }, { key: 'status', label: 'Kondisi' }], rows },
    notes: ['Grafik penyerahan memakai tanggal penyerahan obat, meskipun resep masuk sebelum periode yang dipilih. Total resep masuk berdasarkan tanggal order dibuat.', `Jumlah baris obat yang masih memerlukan resep luar pada order periode: ${outsideItems}. Setiap item dapat memiliki satuan kemasan berbeda.`, 'Batas stok menipis sementara: maksimal 5 kemasan tersedia. Nilai stok adalah kondisi saat ini, bukan kondisi historis periode.'] };
}
async function paymentsReport(w: Window): Promise<Report> {
  const pays = await paidData(w);
  const dates = new Map<string, { date: string; count: number; total: number; average: number }>(), methods = new Map<string, number>(), volumes = new Map<string, number>();
  for (const p of pays) {
    const date = idDate(p.paidAt);
    const row = dates.get(date) ?? { date, count: 0, total: 0, average: 0 };
    row.count++; row.total += p.amount; dates.set(date, row);
    add(methods, p.method === 'CASH' ? 'Tunai' : p.method === 'NO_CHARGE' ? 'Tanpa biaya' : p.method);
    add(volumes, bucket(date, w));
  }
  const rows = [...dates.values()].sort((a, b) => b.date.localeCompare(a.date)).map(r => ({ ...r, average: r.count ? Math.round(r.total / r.count) : 0 }));
  const total = sum(pays.map(p => p.amount));
  return { key: 'payments', title: 'Laporan Pembayaran', description: 'Jumlah dan metode transaksi lunas sesuai tanggal pembayaran WIB.', from: w.from, to: w.to,
    metrics: [metric('Transaksi lunas', pays.length), metric('Total pembayaran', total, 'money'), metric('Rata-rata transaksi', pays.length ? Math.round(total / pays.length) : 0, 'money'), metric('Pembayaran tunai', pays.filter(p => p.method === 'CASH').length)],
    charts: [chart('Jumlah transaksi lunas', 'Frekuensi pembayaran pada periode terpilih', 'line', timeline(volumes, w)), chart('Metode pembayaran', 'QRIS belum diaktifkan dalam aplikasi', 'donut', sorted(methods))],
    table: { title: 'Rekap pembayaran harian', columns: [{ key: 'date', label: 'Tanggal' }, { key: 'count', label: 'Transaksi', format: 'number' }, { key: 'total', label: 'Nominal lunas', format: 'money' }, { key: 'average', label: 'Rata-rata', format: 'money' }], rows },
    notes: ['Metode QRIS masih nonaktif di Kasir POS.', 'Jumlah laporan berdasarkan CashierPayment, bukan kunjungan yang belum membayar.'] };
}
export const reports = ['visits', 'revenue', 'doctors', 'pharmacy', 'payments'] as const;
export type ReportKind = typeof reports[number];
export async function getClinicReport(kind: string, from: unknown, to: unknown): Promise<Report> {
  const w = createWindow(from, to);
  switch (kind) {
    case 'visits': return visitsReport(w);
    case 'revenue': return revenueReport(w);
    case 'doctors': return doctorsReport(w);
    case 'pharmacy': return pharmacyReport(w);
    case 'payments': return paymentsReport(w);
    default: throw new AppError('Jenis laporan tidak ditemukan.', 404);
  }
}
export async function getClinicDashboard() {
  const today = clinicToday();
  const last29 = isoDate(new Date(parseDate(today).getTime() - 29 * dayMs));
  const w = createWindow(last29, today);
  const todayStart = parseDate(today), tomorrow = new Date(todayStart.getTime() + dayMs);
  const [visits, payments, awaiting, activePrescriptions, medicineAlert] = await Promise.all([
    prisma.visit.count({ where: { visitDate: { gte: todayStart, lt: tomorrow }, visitStatus: { not: 'CANCELLED' } } }),
    paidData(w),
    prisma.visit.count({ where: { visitStatus: 'AWAITING_PAYMENT' } }),
    prisma.visit.count({ where: { visitStatus: 'AWAITING_PHARMACY' } }),
    prisma.medicine.findMany({ where: { isActive: true }, select: { stockQty: true, reservedQty: true } }),
  ]);
  const dailyRevenue = new Map<string, number>();
  for (const p of payments) add(dailyRevenue, bucket(idDate(p.paidAt), w), p.amount);
  const todayRevenue = sum(payments.filter(p => idDate(p.paidAt) === today).map(p => p.amount));
  return { asOf: new Date().toISOString(), period: { from: w.from, to: w.to },
    metrics: [metric('Kunjungan hari ini', visits), metric('Pendapatan hari ini', todayRevenue, 'money'), metric('Menunggu pembayaran', awaiting), metric('Menunggu Farmasi', activePrescriptions), metric('Stok menipis / habis', medicineAlert.filter(m => m.stockQty - m.reservedQty <= 5).length)],
    revenueChart: chart('Pendapatan 30 hari', 'Pembayaran yang berhasil dicatat', 'line', timeline(dailyRevenue, w), 'money'),
    recentRevenue: sum(payments.map(p => p.amount)) };
}
