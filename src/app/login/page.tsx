'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Mail, Lock, ArrowRight, AlertCircle, Eye, EyeOff, CheckCircle2, UserCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { User } from '@/types';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [existingUser, setExistingUser] = useState<User | null>(null);

  useEffect(() => {
    // Periksa apakah sudah ada data login tersimpan sebelumnya tanpa force redirect loop
    const user = api.getCurrentUser();
    if (user && api.isAuthenticated()) {
      setExistingUser(user);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await api.login({ email, password });
      setSuccess(`Selamat datang, ${res.user.name}! Mengalihkan ke dashboard...`);
      setTimeout(() => {
        router.push('/dashboard');
      }, 600);
    } catch (err: any) {
      setError(err.message || 'Verifikasi login gagal. Periksa email dan kata sandi Anda.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-100 p-3 sm:p-5 lg:min-h-[100svh]">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 animate-pulse rounded-full bg-emerald-300/25 blur-3xl motion-reduce:animate-none" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 h-[28rem] w-[28rem] animate-pulse rounded-full bg-teal-300/20 blur-3xl [animation-delay:1s] motion-reduce:animate-none" />

      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-2xl shadow-slate-300/50 ring-1 ring-slate-900/5 lg:min-h-[min(560px,calc(100svh-2.5rem))] lg:grid-cols-2">
        <section className="order-last flex items-center px-6 py-7 sm:px-10 sm:py-8 lg:order-none lg:px-12 lg:py-8">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-6 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
              <span>Sistem AMI</span>
            </div>

            {existingUser && (
              <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <div className="flex min-w-0 items-center gap-2">
                  <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="truncate">Masuk sebagai: <strong>{existingUser.name}</strong></span>
                </div>
                <Link href="/dashboard" className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white transition-colors hover:bg-emerald-700">
                  Ke Dashboard
                </Link>
              </div>
            )}

            <div className="mb-6">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Selamat datang</h1>
              <p className="mt-1 text-sm text-slate-500">Masuk ke akun AMI UNUGHA.</p>
            </div>

            {error && <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><div className="font-medium leading-relaxed">{error}</div></div>}
            {success && <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /><span className="font-semibold">{success}</span></div>}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-slate-700">Alamat Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input id="login-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="username" placeholder="nama@unugha.ac.id" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-700">Kata Sandi</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input id="login-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" placeholder="Masukkan kata sandi" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-11 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="absolute right-3.5 top-3 text-slate-400 transition-colors hover:text-slate-700">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="h-4 w-4 cursor-pointer rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
                  Ingat Saya
                </label>
                <span className="text-[11px] text-slate-400">Akun terverifikasi</span>
              </div>

              <button type="submit" disabled={loading} className="group mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-700/20 transition-all duration-200 hover:-translate-y-0.5 hover:from-emerald-700 hover:to-teal-700 hover:shadow-xl active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60">
                {loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /><span>Memverifikasi akun...</span></> : <><span>Masuk ke Sistem</span><ArrowRight className="h-4 w-4" /></>}
              </button>
            </form>

            <p className="mt-5 text-center text-[11px] text-slate-400">Lembaga Penjaminan Mutu | UNUGHA</p>
          </div>
        </section>

        <aside className="group relative order-first flex min-h-56 flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-800 px-6 py-8 text-center text-white sm:min-h-64 lg:order-none lg:min-h-full lg:px-10 lg:py-8">
          <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full border border-white/10" />
          <div className="relative z-10 flex h-28 w-28 items-center justify-center rounded-[1.75rem] border border-white/60 bg-white p-3 shadow-2xl shadow-emerald-950/20 transition-transform duration-500 group-hover:rotate-2 group-hover:scale-105 sm:h-36 sm:w-36 sm:p-4">
            <img src="/assets/img/togaa.png" alt="Logo Universitas Nahdlatul Ulama Al-Ghazali Cilacap" className="h-full w-full object-contain" />
          </div>
          <div className="relative z-10 mt-5 max-w-md">
            <p className="hidden text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-100 lg:block">Universitas Nahdlatul Ulama Al-Ghazali Cilacap</p>
            <h2 className="mt-1 hidden text-3xl font-black tracking-[0.16em] lg:block sm:text-4xl">UNUGHA</h2>
            <div className="mx-auto my-4 hidden h-px w-14 bg-white/40 lg:block" />
            <p className="text-xs font-bold uppercase leading-relaxed tracking-[0.12em] sm:text-sm">AMI | Audit Mutu Internal</p><p className="mt-1 hidden text-xs font-medium text-emerald-100 sm:text-sm lg:block">Lembaga Penjaminan Mutu</p>
          </div>
        </aside>
      </div>
    </main>
  );
}


