'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Pagination from '@/components/Pagination';
import LoadingProgress from '@/components/LoadingProgress';
import { Activity, AlertCircle, Award, CheckCircle2, Download, Loader2, Printer, RefreshCw, Search, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { MonitoringProgress } from '@/types';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';

const rekapCacheKey = (cycleId: string) => `rekap_hasil_borang_v2_${cycleId}`;

export default function RekapHasilPage() {
  const defaultSiklusId = useDefaultSiklus();
  const [rekap, setRekap] = useState<MonitoringProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState<'pengisian' | 'capaian'>('capaian');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [fillFilter, setFillFilter] = useState('semua');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadRekap = useCallback(async (cycleId: string) => {
    if (!cycleId) return;
    setLoading(true);
    setLoadProgress(0);
    const cached = api.getCached<MonitoringProgress[]>(rekapCacheKey(cycleId));
    if (cached) {
      setRekap(cached);
    }
    setError('');
    try {
      const result = await api.getMonitoring(cycleId);
      if (result.error) throw new Error(result.error);
      setRekap(result.data);
      api.setCache(rekapCacheKey(cycleId), result.data);
      setLoadProgress(100);
    } catch {
      setError('Gagal memuat rekap borang. Silakan coba muat ulang.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (defaultSiklusId) { setCurrentPage(1); void loadRekap(defaultSiklusId); } }, [defaultSiklusId, loadRekap]);

  const sortedRekap = useMemo(() => rekap.filter((item) => {
    if (statusFilter !== 'semua' && item.status !== statusFilter) return false;
    if (fillFilter === 'selesai' && item.belum_diisi > 0) return false;
    if (fillFilter === 'belum' && item.belum_diisi === 0) return false;
    const query = search.trim().toLocaleLowerCase('id');
    if (query && !`${item.audity_name} ${item.fakultas}`.toLocaleLowerCase('id').includes(query)) return false;
    return true;
  }).sort((a, b) => {
    if (sortBy === 'pengisian') return b.progress - a.progress || b.sudah_diisi - a.sudah_diisi;
    const aRate = a.total_instrumen ? a.tercapai / a.total_instrumen : 0;
    const bRate = b.total_instrumen ? b.tercapai / b.total_instrumen : 0;
    return bRate - aRate || b.tercapai - a.tercapai;
  }), [rekap, statusFilter, fillFilter, search, sortBy]);
  const paginated = useMemo(() => sortedRekap.slice((currentPage - 1) * pageSize, currentPage * pageSize), [sortedRekap, currentPage, pageSize]);
  const totals = useMemo(() => rekap.reduce((sum, item) => ({
    modules: sum.modules + item.total_instrumen,
    filled: sum.filled + item.sudah_diisi,
    achieved: sum.achieved + item.tercapai,
    notAchieved: sum.notAchieved + item.tidak_tercapai,
    notFilled: sum.notFilled + item.belum_diisi,
  }), { modules: 0, filled: 0, achieved: 0, notAchieved: 0, notFilled: 0 }), [rekap]);

  const exportExcel = () => {
    const escapeCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Rank', 'Program Studi / Unit', 'Fakultas', 'Siklus', 'Tahun', 'Jumlah Modul', 'Sudah Diisi', 'Belum Diisi', 'Tercapai', 'Persentase Tercapai (%)', 'Tidak Tercapai', 'Pengisian (%)', 'Status Koreksi'],
      ...sortedRekap.map((item, index) => [index + 1, item.audity_name, item.fakultas, item.siklus, item.tahun, item.total_instrumen, item.sudah_diisi, item.belum_diisi, item.tercapai, item.total_instrumen ? Math.round(item.tercapai / item.total_instrumen * 100) : 0, item.tidak_tercapai, item.progress, item.status]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')}`;
    const blob = new Blob([csv], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Rekap-Hasil-Audit-Siklus-${defaultSiklusId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return <DashboardLayout>
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2"><span className="rounded-xl bg-emerald-50 p-2 text-emerald-700"><Award className="h-5 w-5" /></span><h2 className="text-xl font-bold text-slate-800">Rekapitulasi Hasil Audit Mutu</h2></div>
          <p className="mt-1 text-xs text-slate-500">Rekap pengisian, capaian, dan status koreksi berdasarkan data Desk Evaluasi / Borang.</p>
          {loading && <div className="mt-2"><LoadingProgress progress={loadProgress} /></div>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void loadRekap(defaultSiklusId)} title="Muat ulang" className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button>
          <button type="button" onClick={() => window.print()} className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs border border-slate-200"><Printer className="w-4 h-4" />Cetak</button>
          <button type="button" onClick={exportExcel} disabled={!rekap.length} className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs border border-emerald-200 disabled:opacity-50"><Download className="w-4 h-4" />Unduh Excel</button>
        </div>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <SummaryCard icon={<Users className="w-4 h-4" />} label="Auditee" value={String(rekap.length)} detail="Dengan perencanaan pada siklus ini" color="blue" />
        <SummaryCard icon={<Activity className="w-4 h-4" />} label="Jumlah Modul" value={String(totals.modules)} detail={`${totals.filled} sudah diisi · ${totals.notFilled} belum diisi`} color="violet" />
        <SummaryCard icon={<CheckCircle2 className="w-4 h-4" />} label="Tercapai" value={String(totals.achieved)} detail="Modul berstatus Tercapai" color="emerald" />
        <SummaryCard icon={<Activity className="w-4 h-4" />} label="Pengisian Modul" value={`${totals.modules ? Math.round(totals.filled / totals.modules * 100) : 0}%`} detail={`${totals.filled} terisi · ${totals.notFilled} belum diisi`} color="amber" />
      </div>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div><h3 className="font-bold text-slate-800 text-sm">Peringkat Hasil Audit</h3><p className="text-[11px] text-slate-500 mt-1">Peringkat berdasarkan persentase tercapai atau persentase pengisian.</p></div>
            {loading && <span className="flex items-center gap-2 text-[11px] text-slate-500"><Loader2 className="w-4 h-4 animate-spin text-emerald-600" />Memuat data</span>}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <label className="relative block min-w-0"><span className="mb-1 block text-[11px] font-medium text-slate-600">Pencarian</span><Search className="absolute left-2.5 top-[2.15rem] h-3.5 w-3.5 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Cari auditee atau fakultas" className="w-full min-w-0 rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-emerald-500 focus:outline-none" /></label>
            <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Urutkan<select value={sortBy} onChange={(event) => { setSortBy(event.target.value as typeof sortBy); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="capaian">Persentase tercapai</option><option value="pengisian">Persentase pengisian</option></select></label>
            <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Pengisian<select value={fillFilter} onChange={(event) => { setFillFilter(event.target.value); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua</option><option value="selesai">Sudah lengkap</option><option value="belum">Masih ada yang kosong</option></select></label>
            <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Status koreksi<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua status</option>{Array.from(new Set(rekap.map((item) => item.status))).map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200"><tr><th className="py-3 px-4 text-center w-14">Rank</th><th className="py-3 px-4">Program Studi / Unit</th><th className="py-3 px-4">Fakultas</th><th className="py-3 px-4 min-w-44">Pengisian</th><th className="py-3 px-4 text-center">Tercapai</th><th className="py-3 px-4 text-center">% Tercapai</th><th className="py-3 px-4 text-center">Tidak Tercapai</th><th className="py-3 px-4 text-center">Belum Diisi</th><th className="py-3 px-4 text-center">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading && rekap.length === 0 ? <tr><td colSpan={9} className="py-12 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />Memuat rekap borang...</td></tr>
                : paginated.length === 0 ? <tr><td colSpan={9} className="py-12 text-center text-slate-500">Tidak ada data yang sesuai filter.</td></tr>
                : paginated.map((item, index) => <tr key={item.id} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-4 text-center"><span className={`inline-flex items-center justify-center w-8 h-8 rounded-full font-bold ${(currentPage - 1) * pageSize + index < 3 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{(currentPage - 1) * pageSize + index + 1}</span></td>
                  <td className="py-3.5 px-4 font-semibold text-slate-800">{item.audity_name}<div className="text-[10px] font-normal text-slate-500">{item.siklus} · {item.tahun}</div></td><td className="py-3.5 px-4 text-slate-600">{item.fakultas}</td>
                  <td className="py-3.5 px-4"><div className="flex justify-between gap-3 mb-1"><span className="font-bold text-slate-700">{item.progress}%</span><span className="text-slate-500">{item.sudah_diisi} / {item.total_instrumen} modul</span></div><div className="w-full bg-slate-100 rounded-full h-1.5"><div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${item.progress}%` }} /></div></td>
                  <td className="py-3.5 px-4 text-center font-semibold text-emerald-700">{item.tercapai}</td><td className="py-3.5 px-4 text-center font-semibold text-emerald-700">{item.total_instrumen ? Math.round(item.tercapai / item.total_instrumen * 100) : 0}%</td><td className="py-3.5 px-4 text-center font-semibold text-rose-600">{item.tidak_tercapai}</td><td className="py-3.5 px-4 text-center font-semibold text-slate-600">{item.belum_diisi}</td>
                  <td className="py-3.5 px-4 text-center"><span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border ${item.status === 'Sudah Dikoreksi' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>{item.status}</span></td>
                </tr>)}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalItems={sortedRekap.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }} />
      </section>
    </div>
  </DashboardLayout>;
}

function SummaryCard({ icon, label, value, detail, color }: { icon: React.ReactNode; label: string; value: string; detail: string; color: 'blue' | 'emerald' | 'amber' | 'violet' }) {
  const colors = { blue: 'bg-blue-50 text-blue-700', emerald: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', violet: 'bg-violet-50 text-violet-700' };
  return <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm"><div className="flex items-center gap-2"><span className={`p-2 rounded-lg ${colors[color]}`}>{icon}</span><span className="text-xs font-medium text-slate-500">{label}</span></div><h3 className="text-2xl font-bold text-slate-800 mt-3">{value}</h3><p className="text-[11px] text-slate-500 mt-1">{detail}</p></div>;
}
