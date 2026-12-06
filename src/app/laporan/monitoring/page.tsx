'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Pagination from '@/components/Pagination';
import LoadingProgress from '@/components/LoadingProgress';
import { Activity, AlertCircle, CheckCircle2, Loader2, LogIn, RefreshCw, Search, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { LoginActivity, MonitoringProgress } from '@/types';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';

type MonitoringPayload = { data: MonitoringProgress[]; loginActivities: LoginActivity[] };

const cacheKeyFor = (cycleId: string) => `monitoring_v6_${cycleId}`;

export default function MonitoringPage() {
  const [monitoring, setMonitoring] = useState<MonitoringProgress[]>([]);
  const [loginActivities, setLoginActivities] = useState<LoginActivity[]>([]);
  const defaultSiklusId = useDefaultSiklus();
  const [fillFilter, setFillFilter] = useState<'semua' | 'selesai' | 'belum'>('semua');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [sortBy, setSortBy] = useState<'nilai' | 'pengisian' | 'capaian'>('nilai');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loginSearch, setLoginSearch] = useState('');
  const [loginSortBy, setLoginSortBy] = useState<'count' | 'recent' | 'name'>('count');
  const [loginRoleFilter, setLoginRoleFilter] = useState('semua');
  const [loginPage, setLoginPage] = useState(1);
  const [loginPageSize, setLoginPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState('');

  const loadMonitoring = useCallback(async (cycleId: string) => {
    setLoading(true);
    setLoadProgress(0);
    const cached = api.getCached<MonitoringPayload>(cacheKeyFor(cycleId));
    if (cached) {
      setMonitoring(cached.data);
      setLoginActivities(cached.loginActivities);
    }
    setError('');
    try {
      const result = await api.getMonitoring(cycleId);
      setMonitoring(result.data);
      setLoginActivities(result.loginActivities);
      setError(result.error || '');
      setLoadProgress(100);
    } catch {
      setError('Data monitoring tidak dapat dimuat. Coba muat ulang halaman.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (defaultSiklusId) {
      setCurrentPage(1);
      void loadMonitoring(defaultSiklusId);
    } else setLoading(true);
  }, [defaultSiklusId, loadMonitoring]);

  const filteredMonitoring = useMemo(() => monitoring.filter((item) => {
    if (statusFilter !== 'semua' && item.status !== statusFilter) return false;
    if (fillFilter === 'selesai' && item.belum_diisi > 0) return false;
    if (fillFilter === 'belum' && item.belum_diisi === 0) return false;
    const query = search.trim().toLocaleLowerCase('id');
    if (query && !`${item.audity_name} ${item.fakultas}`.toLocaleLowerCase('id').includes(query)) return false;
    return true;
  }).sort((a, b) => {
    if (sortBy === 'pengisian') return b.progress - a.progress || (b.nilai_capaian ?? -1) - (a.nilai_capaian ?? -1);
    if (sortBy === 'capaian') {
      const aRate = a.total_instrumen ? a.tercapai / a.total_instrumen : 0;
      const bRate = b.total_instrumen ? b.tercapai / b.total_instrumen : 0;
      return bRate - aRate || b.progress - a.progress;
    }
    return (b.nilai_capaian ?? -1) - (a.nilai_capaian ?? -1) || b.progress - a.progress;
  }), [monitoring, fillFilter, statusFilter, search, sortBy]);
  const paginatedMonitoring = useMemo(() => filteredMonitoring.slice((currentPage - 1) * pageSize, currentPage * pageSize), [filteredMonitoring, currentPage, pageSize]);

  const totalPlanned = filteredMonitoring.length;
  const averageProgress = totalPlanned
    ? Math.round(filteredMonitoring.reduce((sum, item) => sum + item.progress, 0) / totalPlanned)
    : 0;
  const completedCount = filteredMonitoring.filter((item) => item.total_instrumen > 0 && item.sudah_diisi >= item.total_instrumen).length;
  const loginTotal = loginActivities.reduce((sum, item) => sum + item.count, 0);
  const filteredLogins = useMemo(() => loginActivities.filter((item) => {
    if (loginRoleFilter !== 'semua' && item.hak_akses !== loginRoleFilter) return false;
    const query = loginSearch.trim().toLocaleLowerCase('id');
    if (query && !`${item.name} ${item.email || ''} ${item.auditee || ''}`.toLocaleLowerCase('id').includes(query)) return false;
    return true;
  }).sort((a, b) => {
    if (loginSortBy === 'recent') return (b.last_login ? new Date(b.last_login).getTime() : 0) - (a.last_login ? new Date(a.last_login).getTime() : 0);
    if (loginSortBy === 'name') return a.name.localeCompare(b.name, 'id');
    return b.count - a.count || a.name.localeCompare(b.name, 'id');
  }), [loginActivities, loginRoleFilter, loginSearch, loginSortBy]);
  const paginatedLogins = useMemo(() => filteredLogins.slice((loginPage - 1) * loginPageSize, loginPage * loginPageSize), [filteredLogins, loginPage, loginPageSize]);

  const formattedLogin = useMemo(() => (value?: string | null) => {
    if (!value) return 'Belum pernah login';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date);
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2"><span className="p-2 rounded-xl bg-emerald-50 text-emerald-700"><Activity className="w-5 h-5" /></span><h2 className="text-xl font-bold text-slate-800">Monitoring</h2></div>
            <p className="text-xs text-slate-500 mt-1">Progres pengisian borang per auditee dan jumlah login setiap akun.</p>
            {loading && <div className="mt-2"><LoadingProgress progress={loadProgress} /></div>}
          </div>
          <button type="button" title="Muat ulang" aria-label="Muat ulang monitoring" onClick={() => void loadMonitoring(defaultSiklusId)} className="self-start shrink-0 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 sm:self-auto"><RefreshCw className="w-4 h-4" /></button>
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <SummaryCard icon={<Users className="w-4 h-4" />} label="Perencanaan Audit" value={String(totalPlanned)} detail="Auditee pada filter siklus" color="blue" />
          <SummaryCard icon={<Activity className="w-4 h-4" />} label="Rata-rata Pengisian Borang" value={`${averageProgress}%`} detail="Status isian sudah ditetapkan dibanding jumlah modul" color="emerald" />
          <SummaryCard icon={<CheckCircle2 className="w-4 h-4" />} label="Borang Selesai" value={`${completedCount} / ${totalPlanned}`} detail="Semua modul memiliki status isian" color="amber" />
          <SummaryCard icon={<LogIn className="w-4 h-4" />} label="Total Login Akun" value={String(loginTotal)} detail={`${loginActivities.length} akun terdaftar`} color="violet" />
        </div>

        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-3"><div><h3 className="font-bold text-slate-800 text-sm">Monitoring Pengisian Borang</h3><p className="text-[11px] text-slate-500 mt-1">Nilai, capaian, dan progres pengisian per auditee.</p></div>{loading && <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />}</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <label className="relative block min-w-0"><span className="mb-1 block text-[11px] font-medium text-slate-600">Pencarian</span><Search className="absolute left-2.5 top-[2.15rem] h-3.5 w-3.5 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Cari auditee atau fakultas" className="w-full min-w-0 rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-emerald-500 focus:outline-none" /></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Urutkan<select value={sortBy} onChange={(event) => { setSortBy(event.target.value as typeof sortBy); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="nilai">Nilai tertinggi</option><option value="capaian">Persentase tercapai</option><option value="pengisian">Persentase pengisian</option></select></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Pengisian<select value={fillFilter} onChange={(event) => { setFillFilter(event.target.value as typeof fillFilter); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua</option><option value="selesai">Sudah lengkap</option><option value="belum">Masih ada yang kosong</option></select></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Status koreksi<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua status</option>{Array.from(new Set(monitoring.map((item) => item.status))).map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200"><tr><th className="py-3 px-4 text-center w-14">Rank</th><th className="py-3 px-4">Program Studi / Unit</th><th className="py-3 px-4">Fakultas</th><th className="py-3 px-4 text-center">Nilai Auditor</th><th className="py-3 px-4 text-center">Cakupan Nilai</th><th className="py-3 px-4 min-w-44">Pengisian Borang</th><th className="py-3 px-4 text-center">Tercapai</th><th className="py-3 px-4 text-center">% Tercapai</th><th className="py-3 px-4 text-center">Tidak Tercapai</th><th className="py-3 px-4 text-center">Belum Diisi</th><th className="py-3 px-4 text-center">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {loading && monitoring.length === 0 ? <tr><td colSpan={11} className="py-12 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />Memuat monitoring borang...</td></tr>
                  : filteredMonitoring.length === 0 ? <tr><td colSpan={11} className="py-12 text-center text-slate-500">Tidak ada perencanaan yang sesuai dengan filter.</td></tr>
                  : paginatedMonitoring.map((item, index) => <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4 text-center"><span className={`inline-flex items-center justify-center w-8 h-8 rounded-full font-bold ${(currentPage - 1) * pageSize + index < 3 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{(currentPage - 1) * pageSize + index + 1}</span></td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{item.audity_name}<div className="text-[10px] font-normal text-slate-500">{item.siklus} / {item.tahun}</div></td>
                    <td className="py-3.5 px-4 text-slate-600">{item.fakultas}</td>
                    <td className="py-3.5 px-4 text-center">{item.nilai_capaian == null ? <span className="text-slate-400">Belum dinilai</span> : <span className="text-lg font-bold text-indigo-700">{item.nilai_capaian.toFixed(2)}</span>}</td>
                    <td className="py-3.5 px-4 text-center text-slate-600">{item.cakupan_nilai ?? 0}%<span className="block text-[10px]">{item.jumlah_nilai ?? 0} modul</span></td>
                    <td className="py-3.5 px-4"><div className="flex justify-between gap-3 mb-1"><span className="font-bold text-slate-700">{item.progress}%</span><span className="text-slate-500">{item.sudah_diisi} / {item.total_instrumen} modul</span></div><div className="w-full bg-slate-100 rounded-full h-1.5"><div className="bg-emerald-500 h-1.5 rounded-full transition-all" style={{ width: `${item.progress}%` }} /></div></td>
                    <td className="py-3.5 px-4 text-center font-semibold text-emerald-700">{item.tercapai}</td>
                    <td className="py-3.5 px-4 text-center font-semibold text-emerald-700">{item.total_instrumen ? Math.round(item.tercapai / item.total_instrumen * 100) : 0}%</td>
                    <td className="py-3.5 px-4 text-center font-semibold text-rose-600">{item.tidak_tercapai}</td>
                    <td className="py-3.5 px-4 text-center font-semibold text-slate-600">{item.belum_diisi}</td>
                    <td className="py-3.5 px-4 text-center"><span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border ${item.status === 'Sudah Dikoreksi' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>{item.status}</span></td>
                  </tr>)}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={currentPage} totalItems={filteredMonitoring.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }} />
        </section>

        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-3"><div><h3 className="font-bold text-slate-800 text-sm">Jumlah Login per Akun</h3><p className="text-[11px] text-slate-500 mt-1">Jumlah riwayat login yang tercatat pada sistem.</p></div><span className="text-xs text-slate-500">{filteredLogins.length} akun</span></div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              <label className="relative block min-w-0"><span className="mb-1 block text-[11px] font-medium text-slate-600">Pencarian</span><Search className="absolute left-2.5 top-[2.15rem] h-3.5 w-3.5 text-slate-400" /><input value={loginSearch} onChange={(event) => { setLoginSearch(event.target.value); setLoginPage(1); }} placeholder="Cari nama, email, atau auditee" className="w-full min-w-0 rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-emerald-500 focus:outline-none" /></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Urutkan<select value={loginSortBy} onChange={(event) => { setLoginSortBy(event.target.value as typeof loginSortBy); setLoginPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="count">Login terbanyak</option><option value="recent">Login terbaru</option><option value="name">Nama akun</option></select></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Hak akses<select value={loginRoleFilter} onChange={(event) => { setLoginRoleFilter(event.target.value); setLoginPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua hak akses</option>{Array.from(new Set(loginActivities.map((item) => item.hak_akses).filter((role): role is string => Boolean(role)))).sort((a, b) => a.localeCompare(b, 'id')).map((role) => <option key={role} value={role}>{role}</option>)}</select></label>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200"><tr><th className="py-3 px-4 text-center w-12">No</th><th className="py-3 px-4">Nama Akun</th><th className="py-3 px-4">Hak Akses</th><th className="py-3 px-4">Auditee</th><th className="py-3 px-4 text-center">Jumlah Login</th><th className="py-3 px-4">Login Terakhir</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogins.length === 0 ? <tr><td colSpan={6} className="py-12 text-center text-slate-500">Tidak ada akun yang sesuai dengan filter.</td></tr>
                  : paginatedLogins.map((item, index) => <tr key={item.user_id} className="hover:bg-slate-50/60"><td className="py-3.5 px-4 text-center text-slate-400">{(loginPage - 1) * loginPageSize + index + 1}</td><td className="py-3.5 px-4"><div className="font-semibold text-slate-800">{item.name}</div><div className="text-[11px] text-slate-500 mt-0.5">{item.email || '-'}</div></td><td className="py-3.5 px-4 text-slate-600">{item.hak_akses || '-'}</td><td className="py-3.5 px-4 text-slate-600">{item.auditee || '-'}</td><td className="py-3.5 px-4 text-center"><span className="inline-flex min-w-10 justify-center px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold">{item.count}</span></td><td className="py-3.5 px-4 text-slate-600">{formattedLogin(item.last_login)}</td></tr>)}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={loginPage} totalItems={filteredLogins.length} pageSize={loginPageSize} onPageChange={setLoginPage} onPageSizeChange={(size) => { setLoginPageSize(size); setLoginPage(1); }} />
        </section>
      </div>
    </DashboardLayout>
  );
}

function SummaryCard({ icon, label, value, detail, color }: { icon: React.ReactNode; label: string; value: string; detail: string; color: 'blue' | 'emerald' | 'amber' | 'violet' }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    violet: 'bg-violet-50 text-violet-700',
  };
  return <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm"><div className="flex items-center gap-2"><span className={`p-2 rounded-lg ${colors[color]}`}>{icon}</span><span className="text-xs font-medium text-slate-500">{label}</span></div><h3 className="text-2xl font-bold text-slate-800 mt-3">{value}</h3><p className="text-[11px] text-slate-500 mt-1">{detail}</p></div>;
}
