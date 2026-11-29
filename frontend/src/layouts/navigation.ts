import { House, Users, Stethoscope, Building2, DoorOpen, CalendarDays, ClipboardList, Banknote, ListOrdered, Pill, Package, ReceiptText, Wallet, PackageSearch, type LucideIcon } from 'lucide-react';

export type MenuItem = { label: string; path: string; icon: LucideIcon; pending?: boolean };
export type MenuGroup = { label?: string; items: MenuItem[] };
export type RolePage = { path: string; label: string; groups: MenuGroup[] };

const home: MenuGroup = { items: [{ label: 'Beranda', path: '', icon: House }] };
export const rolePages: Record<string, RolePage> = {
    SYSTEM_ADMIN: {
        path: '/system-admin', label: 'Administrator Sistem',
        groups: [home,
            { label: 'Pengguna', items: [
                { label: 'Manajemen pengguna', path: 'users', icon: Users },
            ] },
            { label: 'Master data', items: [
                { label: 'Data dokter', path: 'doctors', icon: Stethoscope },
                { label: 'Data poli', path: 'polyclinics', icon: Building2 },
                { label: 'Data ruangan', path: 'rooms', icon: DoorOpen },
                { label: 'Jadwal praktik', path: 'schedules', icon: CalendarDays },
                { label: 'Tindakan medis', path: 'services', icon: ClipboardList },
                { label: 'Master tarif', path: 'tariffs', icon: Banknote },
            ] },
        ],
    },
    CLINIC_HEAD: { path: '/clinic-head', label: 'Kepala Klinik', groups: [home,
        { label: 'Laporan', items: [
            { label: 'Kunjungan', path: 'reports/visits', icon: ClipboardList },
            { label: 'Pendapatan', path: 'reports/revenue', icon: Banknote },
            { label: 'Pelayanan Dokter', path: 'reports/doctors', icon: Stethoscope },
            { label: 'Farmasi & Stok', path: 'reports/pharmacy', icon: PackageSearch },
            { label: 'Pembayaran', path: 'reports/payments', icon: Wallet },
        ] },
    ] },
    REGISTRATION_ADMIN: { path: '/registration', label: 'Admin Pendaftaran', groups: [home, { label: 'Pendaftaran', items: [
        { label: 'Pendaftaran & antrean', path: 'visits', icon: ListOrdered },
        { label: 'Pasien', path: 'patients', icon: Users },
        { label: 'Jadwal', path: 'schedules', icon: CalendarDays },
    ] }] },
    DOCTOR: { path: '/doctor', label: 'Dokter', groups: [home, { label: 'Pelayanan', items: [
        { label: 'Antrean pemeriksaan', path: 'queue', icon: ListOrdered },
        { label: 'Rekam medis', path: 'medical-records', icon: Stethoscope },
    ] }] },
    PHARMACIST: { path: '/pharmacy', label: 'Apoteker', groups: [home, { label: 'Farmasi', items: [
        { label: 'Resep & penyerahan', path: 'prescriptions', icon: Pill },
        { label: 'Persediaan obat', path: 'inventory', icon: Package },
    ] }] },
    CASHIER: { path: '/cashier', label: 'Kasir', groups: [home, { label: 'Pembayaran', items: [
        { label: 'Kasir POS', path: 'invoices', icon: ReceiptText },
        { label: 'Riwayat pembayaran', path: 'payments', icon: Banknote },
    ] }] },
};
