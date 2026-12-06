'use client';

import React, { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Pagination from '@/components/Pagination';
import LoadingProgress from '@/components/LoadingProgress';
import { AlertCircle, BarChart3, Download, Loader2, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { Pengisian, PengukuranGrouped, Perencanaan, Standar } from '@/types';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';

type StandardModuleRow = {
  key: string;
  auditeeId: number;
  moduleCategoryId: number;
  standardId: number;
  standardCode: string;
  standardName: string;
  auditeeName: string;
  moduleName: string;
  indicatorCode: string;
  instrument: string;
  measurements: string[];
  fillStatus: 'Sudah Diisi' | 'Belum Diisi';
  achievementStatus: 'Tercapai' | 'Tidak Tercapai';
};

const readKategoriIds = (plan: Perencanaan): number[] => {
  const raw = plan.kategori_id;
  if (Array.isArray(raw)) return raw.map(Number).filter(Number.isFinite);
  if (typeof raw === 'string') {
    try { const parsed = JSON.parse(raw); return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : []; }
    catch { return []; }
  }
  return [];
};

export default function RekapStandarPage() {
  const [standards, setStandards] = useState<Standar[]>([]);
  const [plans, setPlans] = useState<Perencanaan[]>([]);
  const [modules, setModules] = useState<PengukuranGrouped[]>([]);
  const [entries, setEntries] = useState<Pengisian[]>([]);
  const defaultSiklusId = useDefaultSiklus();
  const [selectedAuditee, setSelectedAuditee] = useState('semua');
  const [selectedModule, setSelectedModule] = useState('semua');
  const [selectedStandard, setSelectedStandard] = useState('semua');
  const [search, setSearch] = useState('');
  const [fillFilter, setFillFilter] = useState<'semua' | 'sudah' | 'belum'>('semua');
  const [achievementFilter, setAchievementFilter] = useState<'semua' | 'tercapai' | 'belum'>('semua');
  const [sortBy, setSortBy] = useState<'filled_desc' | 'filled_asc' | 'achieved_desc' | 'achieved_asc'>('filled_desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    let loaded = 0;
    const cachedStandards = api.getCached<Standar[]>('standar');
    const cachedPlans = api.getCached<Perencanaan[]>('perencanaan');
    const cachedModules = api.getCached<PengukuranGrouped[]>('pengukuran_grouped');
    const cachedEntries = api.getCached<Pengisian[]>('pengisian');
    if (cachedStandards) setStandards(cachedStandards);
    if (cachedPlans) setPlans(cachedPlans);
    if (cachedModules) setModules(cachedModules);
    if (cachedEntries) setEntries(cachedEntries);

    const track = <T,>(request: Promise<T>) => request.finally(() => {
      loaded += 1;
      if (mounted) setLoadProgress(Math.round(loaded / 4 * 100));
    });
    Promise.all([track(api.getStandar()), track(api.getPerencanaan()), track(api.getPengukuranGrouped()), track(api.getPengisian())])
      .then(([standardData, planData, moduleData, entryData]) => {
        if (!mounted) return;
        setStandards(standardData);
        setPlans(planData);
        setModules(moduleData);
        setEntries(entryData);
      })
      .catch(() => { if (mounted) setError('Gagal memuat data rekap standar. Silakan muat ulang halaman.'); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const cyclePlans = useMemo(() => plans.filter((plan) => String(plan.siklus_id) === defaultSiklusId && (selectedAuditee === 'semua' || String(plan.audity_id) === selectedAuditee)), [plans, defaultSiklusId, selectedAuditee]);
  const auditeeOptions = useMemo(() => {
    const unique = new Map<number, string>();
    plans.filter((plan) => String(plan.siklus_id) === defaultSiklusId).forEach((plan) => {
      if (!unique.has(plan.audity_id)) unique.set(plan.audity_id, plan.audity?.name || `Auditee #${plan.audity_id}`);
    });
    return Array.from(unique, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [plans, defaultSiklusId]);

  useEffect(() => {
    setSelectedAuditee('semua');
    setSelectedModule('semua');
    setSelectedStandard('semua');
    setCurrentPage(1);
  }, [defaultSiklusId]);

  const allRows = useMemo<StandardModuleRow[]>(() => {
    const standardById = new Map(standards.map((standard) => [standard.id, standard]));
    const rows: StandardModuleRow[] = [];
    cyclePlans.forEach((plan) => {
      const categories = readKategoriIds(plan);
      modules
        .filter((module) => categories.includes(module.kategori_id) && module.active !== 'Tidak')
        .forEach((module) => {
          const standardId = Number(module.indikator?.standard_id || module.indikator?.standar_id || module.indikator?.standar?.id || 0);
          const standard = standardById.get(standardId);
          if (!standard) return;
          const entry = entries.find((item) => item.perencanaan_id === plan.id && (item.modul_id === module.modul_id || item.modul?.id === module.modul_id));
          const filled = entry?.status !== null && entry?.status !== undefined;
          rows.push({
            key: `${plan.id}-${module.modul_id}`,
            moduleCategoryId: module.kategori_id,
            standardId,
            standardCode: standard.kode,
            standardName: standard.name,
            auditeeId: plan.audity_id,
            auditeeName: plan.audity?.name || `Auditee #${plan.audity_id}`,
            moduleName: module.kategori?.name || `Modul #${module.kategori_id}`,
            indicatorCode: module.indikator?.kode || `IND-${module.indikator_id}`,
            instrument: module.indikator?.indikator || module.indikator?.nama || '-',
            measurements: (module.pengukurans || []).map((measurement) => measurement.pengukuran).filter(Boolean),
            fillStatus: filled ? 'Sudah Diisi' : 'Belum Diisi',
            achievementStatus: entry?.status === 'Tercapai' ? 'Tercapai' : 'Tidak Tercapai',
          });
        });
    });
    return rows.sort((a, b) => a.standardCode.localeCompare(b.standardCode, 'id') || a.indicatorCode.localeCompare(b.indicatorCode, 'id') || a.auditeeName.localeCompare(b.auditeeName, 'id'));
  }, [standards, cyclePlans, modules, entries]);

  const moduleOptions = useMemo(() => {
    const unique = new Map<number, string>();
    allRows.forEach((row) => unique.set(row.moduleCategoryId, row.moduleName));
    return Array.from(unique, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [allRows]);
  useEffect(() => {
    if (selectedModule !== 'semua' && !moduleOptions.some((module) => String(module.id) === selectedModule)) {
      setSelectedModule('semua');
      setSelectedStandard('semua');
    }
  }, [moduleOptions, selectedModule]);
  const relevantStandards = useMemo(() => {
    const ids = new Set(allRows
      .filter((row) => selectedModule === 'semua' || String(row.moduleCategoryId) === selectedModule)
      .map((row) => row.standardId));
    return standards.filter((standard) => ids.has(standard.id));
  }, [allRows, selectedModule, standards]);

  useEffect(() => {
    if (selectedStandard !== 'semua' && !relevantStandards.some((standard) => String(standard.id) === selectedStandard)) {
      setSelectedStandard('semua');
    }
  }, [selectedStandard, relevantStandards]);

  const filteredRows = useMemo(() => allRows.filter((row) => {
    if (selectedModule !== 'semua' && String(row.moduleCategoryId) !== selectedModule) return false;
    if (selectedStandard !== 'semua' && String(row.standardId) !== selectedStandard) return false;
    if (fillFilter === 'sudah' && row.fillStatus !== 'Sudah Diisi') return false;
    if (fillFilter === 'belum' && row.fillStatus !== 'Belum Diisi') return false;
    if (achievementFilter === 'tercapai' && row.achievementStatus !== 'Tercapai') return false;
    if (achievementFilter === 'belum' && row.achievementStatus !== 'Tidak Tercapai') return false;
    const query = search.trim().toLocaleLowerCase('id');
    if (query && !`${row.standardCode} ${row.standardName} ${row.auditeeName} ${row.moduleName} ${row.indicatorCode} ${row.instrument}`.toLocaleLowerCase('id').includes(query)) return false;
    return true;
  }), [allRows, selectedModule, selectedStandard, fillFilter, achievementFilter, search]);
  const coverage = useMemo(() => {
    const rows = allRows.filter((row) =>
      (selectedModule === 'semua' || String(row.moduleCategoryId) === selectedModule) &&
      (selectedStandard === 'semua' || String(row.standardId) === selectedStandard)
    );
    const filled = rows.filter((row) => row.fillStatus === 'Sudah Diisi').length;
    const achieved = rows.filter((row) => row.achievementStatus === 'Tercapai').length;
    return {
      total: rows.length,
      filled,
      achieved,
      fillPercent: rows.length ? Math.round(filled / rows.length * 100) : 0,
      achievementPercent: rows.length ? Math.round(achieved / rows.length * 100) : 0,
    };
  }, [allRows, selectedModule, selectedStandard]);
  const auditeeStandardCoverage = useMemo(() => {
    const result = new Map<string, { total: number; filled: number; achieved: number }>();
    allRows
      .filter((row) => (selectedModule === 'semua' || String(row.moduleCategoryId) === selectedModule) &&
        (selectedStandard === 'semua' || String(row.standardId) === selectedStandard))
      .forEach((row) => {
        const key = `${row.auditeeId}-${row.standardId}`;
        const summary = result.get(key) || { total: 0, filled: 0, achieved: 0 };
        summary.total += 1;
        if (row.fillStatus === 'Sudah Diisi') summary.filled += 1;
        if (row.achievementStatus === 'Tercapai') summary.achieved += 1;
        result.set(key, summary);
      });
    return result;
  }, [allRows, selectedModule, selectedStandard]);
  const sortedRows = useMemo(() => [...filteredRows].sort((a, b) => {
    const aSummary = auditeeStandardCoverage.get(`${a.auditeeId}-${a.standardId}`) || { total: 0, filled: 0, achieved: 0 };
    const bSummary = auditeeStandardCoverage.get(`${b.auditeeId}-${b.standardId}`) || { total: 0, filled: 0, achieved: 0 };
    const aRate = sortBy.startsWith('filled') ? aSummary.filled / (aSummary.total || 1) : aSummary.achieved / (aSummary.total || 1);
    const bRate = sortBy.startsWith('filled') ? bSummary.filled / (bSummary.total || 1) : bSummary.achieved / (bSummary.total || 1);
    const rateOrder = sortBy.endsWith('desc') ? bRate - aRate : aRate - bRate;
    return rateOrder || a.standardCode.localeCompare(b.standardCode, 'id') || a.auditeeName.localeCompare(b.auditeeName, 'id');
  }), [filteredRows, auditeeStandardCoverage, sortBy]);
  const paginatedRows = useMemo(() => sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize), [sortedRows, currentPage, pageSize]);

  const exportCsv = () => {
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const report = [
      ['Standar', 'Kode Standar', 'Auditee', 'Modul AMI', 'Kode Instrumen', 'Instrumen', 'Pengukuran', 'Pengisian Standar (%)', 'Capaian Standar (%)'],
      ...sortedRows.map((row) => {
        const summary = auditeeStandardCoverage.get(`${row.auditeeId}-${row.standardId}`) || { total: 0, filled: 0, achieved: 0 };
        return [row.standardName, row.standardCode, row.auditeeName, row.moduleName, row.indicatorCode, row.instrument, row.measurements.join(' | '), summary.total ? `${Math.round(summary.filled / summary.total * 100)}%` : '0%', summary.total ? `${Math.round(summary.achieved / summary.total * 100)}%` : '0%'];
      }),
    ];
    const blob = new Blob([`\uFEFF${report.map((row) => row.map(escape).join(',')).join('\r\n')}`], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `Rekap-Modul-per-Standar-Siklus-${defaultSiklusId}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <DashboardLayout>
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div><div className="flex items-center gap-2"><span className="rounded-xl bg-emerald-50 p-2 text-emerald-700"><BarChart3 className="h-5 w-5" /></span><h2 className="text-xl font-bold text-slate-800">Rekap Modul per Standar</h2></div><p className="mt-1 text-xs text-slate-500">Daftar seluruh modul dan instrumen yang direncanakan pada siklus terpilih.</p>{loading && <div className="mt-2"><LoadingProgress progress={loadProgress} /></div>}</div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">Auditee<select value={selectedAuditee} onChange={(event) => { setSelectedAuditee(event.target.value); setSelectedModule('semua'); setSelectedStandard('semua'); setCurrentPage(1); }} className="min-w-44 px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl"><option value="semua">Semua auditee</option>{auditeeOptions.map((auditee) => <option key={auditee.id} value={auditee.id}>{auditee.name}</option>)}</select></label>
          <button type="button" onClick={exportCsv} disabled={!filteredRows.length} className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold disabled:opacity-50"><Download className="w-4 h-4" />Unduh Excel</button>
        </div>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Summary label="Modul dalam Cakupan" value={String(coverage.total)} />
        <Summary label="Persentase Pengisian" value={`${coverage.fillPercent}%`} detail={`${coverage.filled} dari ${coverage.total} modul`} />
        <Summary label="Persentase Tercapai" value={`${coverage.achievementPercent}%`} detail={`${coverage.achieved} dari ${coverage.total} modul`} />
        <Summary label="Belum Diisi" value={String(coverage.total - coverage.filled)} detail="Pada auditee dan standar terpilih" />
      </div>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 space-y-3">
          <div><h3 className="font-bold text-slate-800 text-sm">Seluruh Modul per Standar</h3><p className="text-[11px] text-slate-500 mt-1">Isian kosong tetap tampil sebagai Belum Diisi dan Tidak Tercapai.</p></div>
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              <label className="relative block min-w-0"><span className="mb-1 block text-[11px] font-medium text-slate-600">Pencarian</span><Search className="absolute left-2.5 top-[2.15rem] h-3.5 w-3.5 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Cari standar, modul, instrumen, auditee" className="w-full min-w-0 rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-emerald-500 focus:outline-none" /></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Modul AMI<select value={selectedModule} onChange={(event) => { setSelectedModule(event.target.value); setSelectedStandard('semua'); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua Modul</option>{moduleOptions.map((module) => <option key={module.id} value={module.id}>{module.name}</option>)}</select></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Standar<select value={selectedStandard} onChange={(event) => { setSelectedStandard(event.target.value); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua standar relevan</option>{relevantStandards.map((standard) => <option key={standard.id} value={standard.id}>{standard.kode} · {standard.name}</option>)}</select></label>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Pengisian<select value={fillFilter} onChange={(event) => { setFillFilter(event.target.value as typeof fillFilter); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua</option><option value="sudah">Sudah Diisi</option><option value="belum">Belum Diisi</option></select></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Capaian<select value={achievementFilter} onChange={(event) => { setAchievementFilter(event.target.value as typeof achievementFilter); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="semua">Semua</option><option value="tercapai">Tercapai</option><option value="belum">Tidak Tercapai</option></select></label>
              <label className="flex min-w-0 flex-col gap-1 text-[11px] font-medium text-slate-600">Urutkan<select value={sortBy} onChange={(event) => { setSortBy(event.target.value as typeof sortBy); setCurrentPage(1); }} className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"><option value="filled_desc">Pengisian terbanyak</option><option value="filled_asc">Pengisian paling sedikit</option><option value="achieved_desc">Capaian terbanyak</option><option value="achieved_asc">Capaian paling sedikit</option></select></label>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200"><tr><th className="py-3 px-4 text-center w-12">No</th><th className="py-3 px-4">Standar</th><th className="py-3 px-4">Auditee</th><th className="py-3 px-4">Modul AMI</th><th className="py-3 px-4">Kode</th><th className="py-3 px-4 min-w-56">Instrumen</th><th className="py-3 px-4 min-w-64">Pengukuran</th><th className="py-3 px-4 text-center min-w-32">Pengisian Standar</th><th className="py-3 px-4 text-center min-w-32">Capaian Standar</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading && modules.length === 0 ? <tr><td colSpan={9} className="py-12 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />Memuat modul...</td></tr>
                : paginatedRows.length === 0 ? <tr><td colSpan={9} className="py-12 text-center text-slate-500">Tidak ada modul yang sesuai dengan filter pada siklus ini.</td></tr>
                : paginatedRows.map((row, index) => <tr key={row.key} className="hover:bg-slate-50/60 align-top">
                  <td className="py-3.5 px-4 text-center text-slate-500">{(currentPage - 1) * pageSize + index + 1}</td>
                  <td className="py-3.5 px-4"><div className="font-mono font-bold text-emerald-700">{row.standardCode}</div><div className="mt-1 max-w-48 text-[10px] text-slate-600">{row.standardName}</div></td>
                  <td className="py-3.5 px-4 font-medium text-slate-700">{row.auditeeName}</td>
                  <td className="py-3.5 px-4 text-slate-600">{row.moduleName}</td>
                  <td className="py-3.5 px-4 font-semibold text-slate-600">{row.indicatorCode}</td>
                  <td className="py-3.5 px-4 text-slate-700">{row.instrument}</td>
                  <td className="py-3.5 px-4 text-slate-600"><ol className="list-decimal pl-4 space-y-1">{row.measurements.map((measurement, measurementIndex) => <li key={`${row.key}-${measurementIndex}`}>{measurement}</li>)}</ol>{row.measurements.length === 0 && '-'}</td>
                  {(() => {
                    const summary = auditeeStandardCoverage.get(`${row.auditeeId}-${row.standardId}`) || { total: 0, filled: 0, achieved: 0 };
                    const fillPercent = summary.total ? Math.round(summary.filled / summary.total * 100) : 0;
                    const achievedPercent = summary.total ? Math.round(summary.achieved / summary.total * 100) : 0;
                    return <>
                      <td className="py-3.5 px-4 text-center"><span className="font-bold text-blue-700">{fillPercent}%</span><div className="mt-1 text-[10px] text-slate-500">{summary.filled}/{summary.total} modul terisi</div></td>
                      <td className="py-3.5 px-4 text-center"><span className="font-bold text-emerald-700">{achievedPercent}%</span><div className="mt-1 text-[10px] text-slate-500">{summary.achieved}/{summary.total} modul tercapai</div></td>
                    </>;
                  })()}
                </tr>)}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalItems={filteredRows.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }} />
      </section>
    </div>
  </DashboardLayout>;
}

function Summary({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-800">{value}</p>{detail && <p className="mt-1 truncate text-[10px] text-slate-500">{detail}</p>}</div>;
}
