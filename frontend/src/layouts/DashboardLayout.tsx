import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, Menu, X, LogOut } from 'lucide-react';
import type { AuthUser } from '../features/auth/auth.types';
import { rolePages } from './navigation';
import ConfirmDialog from '../components/ConfirmDialog';

interface Props { user: AuthUser; onLogout: () => Promise<void> }

export default function DashboardLayout({ user, onLogout }: Props) {
    const location = useLocation();
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [logoutLoading, setLogoutLoading] = useState(false);
    const [logoutConfirm,setLogoutConfirm]=useState(false);
    const [error, setError] = useState('');
    const page = rolePages[user.role];
    const initials = user.fullName.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();

    async function logout() {
        setLogoutLoading(true);
        setError('');
        try { await onLogout();setLogoutConfirm(false); }
        catch { setError('Logout gagal. Silakan coba kembali.'); }
        finally { setLogoutLoading(false); }
    }

    return (
        <div className="app-shell min-h-dvh text-ink">
            <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-sidebar/95 px-4 py-3 backdrop-blur-md md:hidden">
                <button type="button" className="icon-button" aria-label="Buka menu" onClick={() => { setCollapsed(false); setMobileOpen(true); }}><Menu size={22} /></button>
                <span className="brand-wordmark text-xl font-extrabold">Medika <span className="text-primary">Utama</span></span>
            </header>
            {mobileOpen && <button className="fixed inset-0 z-30 bg-slate-900/35 md:hidden" aria-label="Tutup menu" onClick={() => setMobileOpen(false)} />}
            <aside className={`fixed inset-y-0 left-0 z-40 flex h-dvh flex-col app-sidebar border-r border-line transition-[width,transform] duration-200 ${collapsed ? 'w-[76px]' : 'w-[280px]'} ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
                <div className={`flex shrink-0 items-center gap-2 ${collapsed ? 'justify-center px-2 py-7' : 'justify-between px-5 pt-6 pb-5'}`}>
                    {!collapsed && <div className="min-w-0"><div className="brand-wordmark whitespace-nowrap text-[25px] font-extrabold leading-tight">Medika<span className="text-primary"> Utama</span></div><p className="mt-1 text-sm text-muted">Klinik</p></div>}
                    <button className="icon-button hidden shrink-0 md:flex" type="button" aria-label={collapsed ? 'Perluas sidebar' : 'Perkecil sidebar'} aria-expanded={!collapsed} onClick={() => setCollapsed(v => !v)}>{collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}</button>
                    <button className="icon-button md:hidden" aria-label="Tutup sidebar" onClick={() => setMobileOpen(false)}><X size={20} /></button>
                </div>
                <nav aria-label="Navigasi utama" className="clinic-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4">
                    {page.groups.map((group, index) => <div key={index} className="mb-5">
                        {group.label && !collapsed && <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[.065em] text-muted">{group.label}</p>}
                        {group.label && collapsed && <div className="mx-3 mb-3 border-t border-line" />}
                        <div className="space-y-1">
                            {group.items.map(item => {
                                const Icon = item.icon;
                                const classes = `flex min-h-[42px] items-center gap-3 rounded-xl ${collapsed ? 'justify-center px-2' : 'px-3'} text-sm font-medium transition-colors`;
                                if (item.pending) return <div key={item.path} title={`${item.label} — belum tersedia`} className={`${classes} text-muted/75`} aria-disabled="true"><Icon size={19} className="shrink-0" />{!collapsed && <span>{item.label}</span>}</div>;
                                return <NavLink key={item.path} to={`${page.path}${item.path ? `/${item.path}` : ''}`} end={!((user.role === 'DOCTOR' && item.path === 'medical-records') || (user.role === 'PHARMACIST' && item.path === 'prescriptions') || (user.role === 'CASHIER' && item.path === 'invoices'))} title={item.label} onClick={() => setMobileOpen(false)} className={({ isActive }) => {
                                    const pharmacyPrint = user.role === 'PHARMACIST' && item.path === 'prescriptions' && location.pathname.startsWith('/pharmacy/print/');
                                    const cashierReceipt = user.role === 'CASHIER' && item.path === 'payments' && (location.pathname.startsWith('/cashier/receipt/')||location.pathname.startsWith('/cashier/medical-document/'));
                                    const queueExamination = user.role === 'DOCTOR' && item.path === 'queue'
                                        && location.pathname.startsWith('/doctor/examinations/');
                                    return `${classes} ${isActive || queueExamination || pharmacyPrint || cashierReceipt ? 'bg-primary text-white shadow-sm' : 'text-ink hover:bg-sidebar-hover'}`;
                                }}><Icon size={19} className="shrink-0" />{!collapsed && <span>{item.label}</span>}</NavLink>;
                            })}
                        </div>
                    </div>)}
                </nav>
                <footer className="shrink-0 border-t border-line px-3 py-4">
                    {error && <p role="alert" className="mb-3 text-xs text-red-700">{error}</p>}
                    <div className={`flex ${collapsed ? 'flex-col gap-3' : 'gap-3'} items-center`}>
                        <div title={user.fullName} className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white">{initials || 'U'}</div>
                        {!collapsed && <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold" title={user.fullName}>{user.fullName}</p><p className="truncate text-xs text-muted">{page.label}</p><p className="truncate text-xs text-muted">Klinik Medika Utama</p></div>}
                        <button type="button" className="icon-button shrink-0" title="Keluar" aria-label="Keluar" disabled={logoutLoading} onClick={()=>setLogoutConfirm(true)}><LogOut size={19} /></button>
                    </div>
                </footer>
            </aside>
            <main className={`min-h-dvh transition-[margin] duration-200 ${collapsed ? 'md:ml-[76px]' : 'md:ml-[280px]'}`}>
                <div className="app-main mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><Outlet /></div>
            </main>
            <ConfirmDialog open={logoutConfirm} title="Keluar dari akun?" description="Apakah Anda yakin ingin keluar dari Sistem Informasi Klinik Medika Utama?" cancelLabel="Batal" confirmLabel="Ya, Logout" loading={logoutLoading} onCancel={()=>setLogoutConfirm(false)} onConfirm={()=>void logout()}/>
        </div>
    );
}
