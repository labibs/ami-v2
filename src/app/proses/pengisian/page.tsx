'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { AlertCircle, Check, Eye, Loader2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';
import { Capaian, Perencanaan, Pengisian, PengukuranGrouped, Standar, Target } from '@/types';
import Pagination from '@/components/Pagination';

type BorangRow = {
  modul: PengukuranGrouped;
  pengisian?: Pengisian;
  target?: Target;
  capaians: Capaian[];
};

const selectedKategoriIds = (plan?: Perencanaan): number[] => {
  const raw = plan?.kategori_id;
  if (Array.isArray(raw)) return raw.map(Number).filter(Number.isFinite);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : [];
    } catch { return []; }
  }
  return [];
};

const formatPercent = (value: number) => `${Math.round(value)}%`;

export default function PengisianPage() {
  const [plans, setPlans] = useState<Perencanaan[]>([]);
  const [pengisian, setPengisian] = useState<Pengisian[]>([]);
  const [modules, setModules] = useState<PengukuranGrouped[]>([]);
  const [standards, setStandards] = useState<Standar[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);
  const defaultSiklusId = useDefaultSiklus();
  const [selectedAuditee, setSelectedAuditee] = useState('');
  const [selectedKategori, setSelectedKategori] = useState('semua');
  const [selectedStandar, setSelectedStandar] = useState('semua');
  const [fillFilter, setFillFilter] = useState<'semua' | 'sudah' | 'belum'>('semua');
  const [achievementFilter, setAchievementFilter] = useState<'semua' | 'tercapai' | 'belum'>('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [detailRow, setDetailRow] = useState<BorangRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadProgress(0);
    setError('');
    const cachedPlans = api.getCached<Perencanaan[]>('perencanaan');
    const cachedPengisian = api.getCached<Pengisian[]>('pengisian');
    const cachedModules = api.getCached<PengukuranGrouped[]>('pengukuran_grouped');
    const cachedStandards = api.getCached<Standar[]>('standar');
    const cachedTargets = api.getCached<Target[]>('target');
    if (cachedPlans) {
      setPlans(cachedPlans);
      const cyclePlans = cachedPlans.filter((item) => String(item.siklus_id) === defaultSiklusId);
      const cachedPlan = cyclePlans.find((item) => item.active === 'Ya') || cyclePlans[0];
      if (cachedPlan) {
        setSelectedAuditee(String(cachedPlan.audity_id));
      }
    }
    if (cachedPengisian) setPengisian(cachedPengisian);
    if (cachedModules) setModules(cachedModules);
    if (cachedStandards) setStandards(cachedStandards);
    if (cachedTargets) setTargets(cachedTargets);
    try {
      let settled = 0;
      const track = <T,>(request: Promise<T>) => request.finally(() => {
        settled += 1;
        setLoadProgress(Math.round((settled / 5) * 100));
      });
      const [planData, pengisianData, moduleData, standardData, targetData] = await Promise.all([
        track(api.getPerencanaan()), track(api.getPengisian()), track(api.getPengukuranGrouped()), track(api.getStandar()), track(api.getTarget()),
      ]);
      setPlans(planData);
      setPengisian(pengisianData);
      setModules(moduleData);
      setStandards(standardData);
      setTargets(targetData);
      const cyclePlans = planData.filter((item) => String(item.siklus_id) === defaultSiklusId);
      const firstPlan = cyclePlans.find((item) => item.active === 'Ya') || cyclePlans[0];
      if (firstPlan) {
        setSelectedAuditee(String(firstPlan.audity_id));
      }
    } catch {
      setError('Gagal memuat data borang audit. Silakan coba muat ulang.');
    } finally {
      setLoading(false);
    }
  }, [defaultSiklusId]);

  useEffect(() => { void loadData(); }, [loadData]);

  const auditeeOptions = useMemo(() => {
    const unique = new Map<number, Perencanaan>();
    plans.filter((item) => String(item.siklus_id) === defaultSiklusId).forEach((item) => { if (!unique.has(item.audity_id)) unique.set(item.audity_id, item); });
    return Array.from(unique.values());
  }, [plans, defaultSiklusId]);

  const plansForAuditee = useMemo(
    () => plans.filter((item) => String(item.audity_id) === selectedAuditee && String(item.siklus_id) === defaultSiklusId),
    [plans, selectedAuditee, defaultSiklusId],
  );
  const selectedPlan = useMemo(
    () => plansForAuditee.find((item) => item.active === 'Ya') || plansForAuditee[0],
    [plansForAuditee],
  );

  useEffect(() => {
    if (!auditeeOptions.some((item) => String(item.audity_id) === selectedAuditee)) {
      setSelectedAuditee(auditeeOptions[0] ? String(auditeeOptions[0].audity_id) : '');
    }
  }, [auditeeOptions, selectedAuditee]);

  useEffect(() => {
    setSelectedKategori('semua');
    setSelectedStandar('semua');
    setCurrentPage(1);
  }, [defaultSiklusId]);
  const allowedKategoriIds = useMemo(() => selectedKategoriIds(selectedPlan), [selectedPlan]);

  const kategoriOptions = useMemo(() => {
    const categories = new Map<number, string>();
    modules.filter((item) => allowedKategoriIds.includes(item.kategori_id)).forEach((item) => {
      if (item.kategori) categories.set(item.kategori_id, item.kategori.name);
    });
    return Array.from(categories, ([id, name]) => ({ id, name }));
  }, [modules, allowedKategoriIds]);

  const standardOptions = useMemo(() => {
    const standardIds = new Set(
      modules
        .filter((item) => allowedKategoriIds.includes(item.kategori_id))
        .filter((item) => selectedKategori === 'semua' || String(item.kategori_id) === selectedKategori)
        .map((item) => item.indikator?.standard_id || item.indikator?.standar_id)
        .filter((id): id is number => typeof id === 'number'),
    );
    return standards.filter((item) => standardIds.has(item.id));
  }, [modules, allowedKategoriIds, selectedKategori, standards]);

  useEffect(() => {
    if (selectedStandar !== 'semua' && !standardOptions.some((item) => String(item.id) === selectedStandar)) {
      setSelectedStandar('semua');
      setCurrentPage(1);
    }
  }, [selectedStandar, standardOptions]);

  const rows = useMemo<BorangRow[]>(() => {
    if (!selectedPlan || allowedKategoriIds.length === 0) return [];
    const year = String(selectedPlan.siklus?.tahun || selectedPlan.tahun || '');
    return modules
      .filter((item) => allowedKategoriIds.includes(item.kategori_id))
      .filter((item) => selectedKategori === 'semua' || String(item.kategori_id) === selectedKategori)
      .filter((item) => selectedStandar === 'semua' || String(item.indikator?.standard_id || item.indikator?.standar_id || '') === selectedStandar)
      .filter((item) => item.active !== 'Tidak')
      .map((modul) => {
        const pengisianRow = pengisian.find((entry) => entry.perencanaan_id === selectedPlan.id && (entry.modul_id === modul.modul_id || entry.modul?.id === modul.modul_id));
        const target = pengisianRow?.target || targets.find((entry) => entry.indikator_id === modul.indikator_id && String(entry.tahun) === year);
        return { modul, pengisian: pengisianRow, target, capaians: modul.capaians || [] };
      })
      .filter((row) => {
        const hasStatus = row.pengisian?.status !== null && row.pengisian?.status !== undefined;
        if (fillFilter === 'sudah' && !hasStatus) return false;
        if (fillFilter === 'belum' && hasStatus) return false;
        if (achievementFilter === 'tercapai' && row.pengisian?.status !== 'Tercapai') return false;
        if (achievementFilter === 'belum' && row.pengisian?.status === 'Tercapai') return false;
        return true;
      })
      .sort((a, b) => (a.modul.indikator?.no_urut || 0) - (b.modul.indikator?.no_urut || 0));
  }, [modules, pengisian, targets, selectedPlan, allowedKategoriIds, selectedKategori, selectedStandar, fillFilter, achievementFilter]);

  const paginatedRows = useMemo(
    () => rows.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [rows, currentPage, pageSize],
  );

  const completedCount = rows.filter((row) => row.pengisian?.status === 'Tercapai').length;
  // Ikuti perhitungan monitoring lama: isian dihitung jika status tidak null.
  const filledCount = rows.filter((row) => row.pengisian?.status !== null && row.pengisian?.status !== undefined).length;
  const completion = rows.length ? (filledCount / rows.length) * 100 : 0;
  const achieved = rows.length ? (completedCount / rows.length) * 100 : 0;

  const getAuditeeName = (item: Perencanaan) => item.audity?.name || `Auditee #${item.audity_id}`;
  const getCycleName = (item: Perencanaan) => item.siklus?.name || item.siklus?.nama || `Siklus ${item.siklus_id}`;
  const targetLabel = (target?: Target) => target ? `${target.value ?? target.target ?? '-'}${target.satuan ? ` ${target.satuan}` : ''}` : '-';

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Desk Evaluasi / Borang</h2>
            <p className="text-xs text-slate-500 mt-1">{selectedPlan ? `${getCycleName(selectedPlan)} · ${selectedPlan.siklus?.tahun || selectedPlan.tahun || ''}` : 'Pilih auditee dan siklus perencanaan audit'}</p>
          </div>
          {selectedPlan && <span className="text-xs font-semibold text-slate-600">{selectedPlan.status || 'Belum Selesai Dikoreksi'}</span>}
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1.35fr_1fr_1.3fr] items-center gap-3">
          <select aria-label="Auditee" value={selectedAuditee} onChange={(event) => {
            const nextAuditee = event.target.value;
            setSelectedAuditee(nextAuditee);
            setSelectedKategori('semua');
            setCurrentPage(1);
          }} className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 focus:border-emerald-500 focus:outline-none">
            <option value="">Pilih auditee</option>
            {auditeeOptions.map((item) => <option key={item.audity_id} value={item.audity_id}>{getAuditeeName(item)}</option>)}
          </select>
          <select aria-label="Modul AMI" value={selectedKategori} onChange={(event) => { setSelectedKategori(event.target.value); setCurrentPage(1); }} className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 focus:border-emerald-500 focus:outline-none">
            <option value="semua">Semua Modul</option>
            {kategoriOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <select aria-label="Standar" value={selectedStandar} onChange={(event) => { setSelectedStandar(event.target.value); setCurrentPage(1); }} className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 focus:border-emerald-500 focus:outline-none">
            <option value="semua">Semua Standar</option>
            {standardOptions.map((item) => <option key={item.id} value={item.id}>{item.kode} · {item.name}</option>)}
          </select>
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</div>}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-semibold text-slate-700">Sheet</h3>
              {loading ? <div className="flex items-center gap-2 text-[11px] text-slate-500" role="status" aria-live="polite">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                <span>Memuat data {loadProgress}%</span>
                <span className="w-20 h-1.5 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full rounded-full bg-blue-600 transition-all" style={{ width: `${loadProgress}%` }} /></span>
              </div> : error ? <span className="text-[11px] text-amber-600">Data belum berhasil diperbarui</span> : null}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 text-[11px] text-slate-600">
              <div className="min-w-32">Pengisian: <strong>{formatPercent(completion)}</strong><div className="h-1.5 mt-1 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${completion}%` }} /></div></div>
              <div className="min-w-32">Tercapai: <strong>{formatPercent(achieved)}</strong><div className="h-1.5 mt-1 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${achieved}%` }} /></div></div>
              <span className="whitespace-nowrap">Jumlah isian: <strong className="text-slate-800">{rows.length}</strong></span>
              <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 text-[11px] font-medium text-slate-600">Pengisian
                <select value={fillFilter} onChange={(event) => { setFillFilter(event.target.value as typeof fillFilter); setCurrentPage(1); }} className="px-2 py-1 rounded-lg bg-white text-xs text-slate-700 focus:outline-none">
                  <option value="semua">Semua</option><option value="sudah">Sudah Diisi</option><option value="belum">Belum Diisi</option>
                </select>
              </label>
              <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 text-[11px] font-medium text-slate-600">Capaian
                <select value={achievementFilter} onChange={(event) => { setAchievementFilter(event.target.value as typeof achievementFilter); setCurrentPage(1); }} className="px-2 py-1 rounded-lg bg-white text-xs text-slate-700 focus:outline-none">
                  <option value="semua">Semua</option><option value="tercapai">Tercapai</option><option value="belum">Belum Tercapai</option>
                </select>
              </label>
              <select aria-label="Status koreksi" value={selectedPlan?.status || ''} disabled className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-600 bg-white"><option>{selectedPlan?.status || 'Belum Selesai Dikoreksi'}</option></select>
            </div>
          </div>
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full min-w-[1050px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">No</th><th className="py-3 px-3 w-32">Kode</th><th className="py-3 px-3 min-w-56">Instrumen</th><th className="py-3 px-3 min-w-72">Pengukuran</th><th className="py-3 px-3 min-w-24">Target</th><th className="py-3 px-3 min-w-24">Capaian</th><th className="py-3 px-3 text-center">Bukti</th><th className="py-3 px-3 text-center">Tercapai</th><th className="py-3 px-3 text-center">Status</th><th className="py-3 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td colSpan={10} className="py-14 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />Memuat sheet borang...</td></tr>
                  : !selectedPlan ? <tr><td colSpan={10} className="py-14 text-center text-slate-500">Belum ada perencanaan untuk auditee ini.</td></tr>
                  : allowedKategoriIds.length === 0 ? <tr><td colSpan={10} className="py-14 text-center text-slate-500">Modul AMI belum ditentukan pada Perencanaan audit ini.</td></tr>
                  : rows.length === 0 ? <tr><td colSpan={10} className="py-14 text-center text-slate-500">Tidak ada instrumen untuk filter yang dipilih.</td></tr>
                  : paginatedRows.map((row, index) => {
                    const item = row.modul;
                    const record = row.pengisian;
                    const achievedState = record?.status === 'Tercapai';
                    const hasProof = Boolean(record?.dokumen || record?.bukti);
                    return <tr key={item.modul_id} className="hover:bg-slate-50/60 align-top">
                      <td className="py-4 px-3 text-center text-slate-500">{(currentPage - 1) * pageSize + index + 1}</td>
                      <td className="py-4 px-3 text-slate-600"><div className="font-semibold">{item.kategori?.name || `Modul #${item.kategori_id}`}</div><div className="text-[11px]">{item.indikator?.kode || `IND-${item.indikator_id}`}</div></td>
                      <td className="py-4 px-3 text-slate-700">{item.indikator?.indikator || item.indikator?.nama || '-'}</td>
                      <td className="py-4 px-3 text-slate-600"><ol className="list-decimal pl-4 space-y-1">{item.pengukurans.map((measure) => <li key={measure.id}>{measure.pengukuran}</li>)}</ol></td>
                      <td className="py-4 px-3 text-slate-600">{targetLabel(row.target)}</td>
                      <td className="py-4 px-3 text-slate-600">{record?.capaian?.kinerja || record?.kinerja || record?.capaian?.ukuran || record?.ukuran || '-'}</td>
                      <td className="py-4 px-3 text-center">{hasProof ? <a href={record?.dokumen || '#'} target="_blank" rel="noreferrer" title="Buka bukti" className="inline-flex text-emerald-500"><Check className="w-4 h-4" /></a> : <X className="w-4 h-4 text-rose-500 mx-auto" />}</td>
                      <td className="py-4 px-3 text-center">{achievedState ? <Check className="w-4 h-4 text-emerald-500 mx-auto" /> : <X className="w-4 h-4 text-rose-500 mx-auto" />}</td>
                      <td className="py-4 px-3 text-center"><span className={`inline-flex px-2 py-1 rounded-full text-[10px] font-semibold ${achievedState ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{record?.status || 'Belum Diisi'}</span></td>
                      <td className="py-4 px-3 text-center"><button type="button" title="Lihat detail borang" onClick={() => setDetailRow(row)} className="p-1.5 rounded-lg text-cyan-600 hover:bg-cyan-50"><Eye className="w-4 h-4" /></button></td>
                    </tr>;
                  })}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={currentPage} totalItems={rows.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }} />
        </div>

        {detailRow && <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailRow(null); }}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-5 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-start gap-3 mb-4"><div><h3 className="font-bold text-slate-800">Detail Borang</h3><p className="text-xs text-slate-500 mt-1">{detailRow.modul.indikator?.kode} · {detailRow.modul.indikator?.indikator}</p></div><button type="button" onClick={() => setDetailRow(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" aria-label="Tutup"><X className="w-4 h-4" /></button></div>
            <div className="space-y-4 text-xs"><div><p className="font-semibold text-slate-600 mb-1">Pengukuran</p><ol className="list-decimal pl-5 space-y-1 text-slate-700">{detailRow.modul.pengukurans.map((measure) => <li key={measure.id}>{measure.pengukuran}</li>)}</ol></div><div><p className="font-semibold text-slate-600 mb-1">Target</p><p className="text-slate-700">{targetLabel(detailRow.target)}</p></div><div><p className="font-semibold text-slate-600 mb-1">Capaian dan Catatan</p><p className="text-slate-700">{detailRow.pengisian?.capaian?.kinerja || detailRow.pengisian?.kinerja || detailRow.pengisian?.capaian?.ukuran || detailRow.pengisian?.ukuran || 'Belum ada capaian'}</p><p className="text-slate-500 mt-1">{detailRow.pengisian?.catatan_auditee || detailRow.pengisian?.catatan_auditor || '-'}</p></div><div><p className="font-semibold text-slate-600 mb-1">Bukti</p>{detailRow.pengisian?.dokumen ? <a href={detailRow.pengisian.dokumen} target="_blank" rel="noreferrer" className="text-emerald-700 underline break-all">{detailRow.pengisian.dokumen}</a> : <p className="text-slate-500">Belum ada bukti.</p>}</div></div>
          </div>
        </div>}
      </div>
    </DashboardLayout>
  );
}
