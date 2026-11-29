import { useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import { Mail, LockKeyhole, Eye, EyeOff, ArrowRight } from 'lucide-react';
import api from '../../lib/api';
import type { AuthUser, LoginResponse } from './auth.types';

export default function LoginPage({ onLogin }: { onLogin: (user: AuthUser) => void }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setLoading(true); setError('');
        try {
            const response = await api.post<LoginResponse>('/auth/login', { email, password });
            const { token, user } = response.data.data;
            sessionStorage.setItem('access_token', token); onLogin(user);
        } catch (e) { setError(axios.isAxiosError<{ message?: string }>(e) ? e.response?.data?.message || 'Tidak dapat terhubung ke server.' : 'Terjadi kesalahan.'); }
        finally { setLoading(false); }
    }
    return <main className="grid min-h-dvh bg-white md:grid-cols-[.95fr_1.05fr]">
        <section className="login-brand-panel flex min-h-[240px] flex-col justify-center p-8 md:min-h-dvh md:p-14 lg:p-20">
            <p className="text-xs font-semibold uppercase tracking-[.22em] text-primary">Sistem informasi klinik</p>
            <h1 className="mt-5 max-w-xl text-4xl font-bold leading-tight tracking-tight text-ink lg:text-6xl">Medika <span className="text-primary">Utama</span></h1>
            <p className="mt-2 text-xl text-muted">Klinik</p>
            <p className="mt-6 max-w-sm text-base leading-7 text-muted">Kelola pelayanan pasien secara terintegrasi, dari pendaftaran hingga penyelesaian kunjungan.</p>
        </section>
        <section className="flex items-center justify-center px-6 py-12"><div className="w-full max-w-[390px]">
            <h2 className="text-3xl font-bold tracking-tight text-ink">Selamat datang</h2><p className="mt-2 text-sm leading-6 text-muted">Masuk menggunakan akun petugas klinik Anda.</p>
            {error && <div role="alert" className="notice-error mt-5">{error}</div>}
            <form className="mt-8 space-y-5" onSubmit={submit}>
                <label className="block"><span className="field-label">Email</span><div className="relative"><Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="clinic-input min-h-12 pl-10" autoComplete="email" type="email" required placeholder="Masukkan email" value={email} onChange={e => setEmail(e.target.value)} /></div></label>
                <label className="block"><span className="field-label">Password</span><div className="relative"><LockKeyhole size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="clinic-input min-h-12 pr-11 pl-10" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required placeholder="Masukkan password" value={password} onChange={e => setPassword(e.target.value)} /><button type="button" className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted" aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
                <button className="clinic-button min-h-12 w-full" disabled={loading} type="submit">{loading ? 'Sedang masuk...' : 'Masuk'}{!loading && <ArrowRight size={17} />}</button>
            </form>
            <p className="mt-7 text-center text-xs leading-5 text-muted">Hubungi Administrator Sistem apabila mengalami kendala akses.</p>
        </div></section>
    </main>;
}
