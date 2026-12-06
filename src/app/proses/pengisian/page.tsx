'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { AlertCircle, Check, ClipboardCheck, Eye, Loader2, Pencil, RefreshCw, X } from 'lucide-react';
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
  const [editingRow, setEditingRow] = useState<BorangRow | null>(null);
  const [editDraft, setEditDraft] = useState({ capaian_id: '', kinerja: '', ukuran: '', satuan: '', dokumen: '', catatan_auditee: '' });
  const [editingAuditor, setEditingAuditor] = useState(false);
  const [auditorNote, setAuditorNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [userRole, setUserRole] = useState('');
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [currentUserName, setCurrentUserName] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingPengisian, setLoadingPengisian] = useState(false);
  const pengisianRequestId = useRef(0);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState('');

  const fetchPengisianForPlan = useCallback(async (planId: number) => {
    const requestId = ++pengisianRequestId.current;
    const cached = api.getCached<Pengisian[]>('pengisian');
    setPengisian(cached?.filter((item) => item.perencanaan_id === planId) || []);
    setLoadingPengisian(true);
    try {
      const data = await api.getPengisian(planId);
      if (requestId === pengisianRequestId.current) setPengisian(data);
      return data;
    } finally {
      if (requestId === pengisianRequestId.current) setLoadingPengisian(false);
    }
  }, []);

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
      const standardsRequest = track(api.getStandar()).then(setStandards, () => undefined);
      const plansRequest = track(api.getPerencanaan());
      const modulesRequest = track(api.getPengukuranGrouped());
      const planData = await plansRequest;
      setPlans(planData);
      const cyclePlans = planData.filter((item) => String(item.siklus_id) === defaultSiklusId);
      const firstPlan = cyclePlans.find((item) => item.active === 'Ya') || cyclePlans[0];
      if (firstPlan) {
        setSelectedAuditee(String(firstPlan.audity_id));
      }
      const pengisianRequest = firstPlan ? track(fetchPengisianForPlan(firstPlan.id)) : Promise.resolve([] as Pengisian[]);
      const targetYear = firstPlan?.siklus?.tahun || firstPlan?.tahun;
      const targetsRequest = track(api.getTarget(undefined, targetYear));
      const [moduleData, targetData] = await Promise.all([modulesRequest, targetsRequest]);
      setModules(moduleData);
      setTargets(targetData);
      await pengisianRequest;
      // Data tabel (termasuk halaman pertama) siap tanpa menunggu daftar standar untuk filter.
      setLoading(false);
      void standardsRequest;
    } catch {
      setError('Gagal memuat data borang audit. Silakan coba muat ulang.');
    } finally {
      setLoading(false);
    }
  }, [defaultSiklusId, fetchPengisianForPlan]);

  useEffect(() => { void loadData(); }, [loadData]);
  useEffect(() => {
    const currentUser = api.getCurrentUser();
    setUserRole(currentUser?.hak_akses?.toLowerCase() || '');
    setCurrentUserId(currentUser?.id ?? null);
    setCurrentUserName(currentUser?.name || '');
  }, []);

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
    const pengisianByModul = new Map<number, Pengisian>();
    pengisian.forEach((entry) => {
      if (entry.perencanaan_id !== selectedPlan.id) return;
      const modulId = entry.modul_id || entry.modul?.id;
      if (modulId && !pengisianByModul.has(modulId)) pengisianByModul.set(modulId, entry);
    });
    const targetByIndikator = new Map<number, Target>();
    targets.forEach((entry) => {
      if (String(entry.tahun) === year && !targetByIndikator.has(entry.indikator_id)) targetByIndikator.set(entry.indikator_id, entry);
    });
    return modules
      .filter((item) => allowedKategoriIds.includes(item.kategori_id))
      .filter((item) => selectedKategori === 'semua' || String(item.kategori_id) === selectedKategori)
      .filter((item) => selectedStandar === 'semua' || String(item.indikator?.standard_id || item.indikator?.standar_id || '') === selectedStandar)
      .filter((item) => item.active !== 'Tidak')
      .map((modul) => {
        const pengisianRow = pengisianByModul.get(modul.modul_id);
        const target = pengisianRow?.target || targetByIndikator.get(modul.indikator_id);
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
  const formatDate = (value?: string | null) => {
    if (!value) return '-';
    const [year, month, day] = value.slice(0, 10).split('-');
    return year && month && day ? `${day}/${month}/${year}` : value;
  };
  const targetLabel = (target?: Target) => target ? `${target.value ?? target.target ?? '-'}${target.satuan ? ` ${target.satuan}` : ''}` : '-';
  const isAuditee = userRole === 'auditee';
  const isAuditor = userRole === 'auditor';
  const ownAuditorNote = selectedPlan?.auditor1 === currentUserId
    ? detailRow?.pengisian?.catatan_auditor1
    : selectedPlan?.auditor2 === currentUserId ? detailRow?.pengisian?.catatan_auditor2 : '';
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const inWindow = (start?: string | null, end?: string | null) => {
    if (!start) return false;
    const first = start.slice(0, 10);
    const last = (end || start).slice(0, 10);
    return todayKey >= first && todayKey <= last;
  };
  const phase = isAuditee
    ? inWindow(selectedPlan?.pengisian_borang, selectedPlan?.pengisian_borang1) ? 'fill'
      : inWindow(selectedPlan?.desk_evaluasi, selectedPlan?.desk_evaluasi1) || inWindow(selectedPlan?.pelaksanaan, selectedPlan?.pelaksanaan1) ? 'view'
        : inWindow(selectedPlan?.remidial, selectedPlan?.remidial1) ? 'remedial' : 'view'
    : isAuditor
      ? inWindow(selectedPlan?.pengisian_borang, selectedPlan?.pengisian_borang1) ? 'fill'
        : inWindow(selectedPlan?.desk_evaluasi, selectedPlan?.desk_evaluasi1) ? 'auditor-edit' : 'view'
      : userRole === 'admin' && inWindow(selectedPlan?.pengisian_borang, selectedPlan?.pengisian_borang1) ? 'admin-edit' : 'view';
  const canEditRow = (row: BorangRow) => {
    const assignedRole = (row.modul.hak_akses || 'Auditee').toLowerCase();
    if (isAuditee) return (phase === 'fill' && assignedRole === 'auditee') || phase === 'remedial';
    if (isAuditor) return (phase === 'fill' && assignedRole === 'auditor')
      || (phase === 'auditor-edit' && (selectedPlan?.auditor1 === currentUserId || selectedPlan?.auditor2 === currentUserId));
    return userRole === 'admin' && assignedRole === 'admin' && phase === 'admin-edit';
  };
  const canUpdateDeskStatus = isAuditor && phase === 'auditor-edit'
    && (selectedPlan?.auditor1 === currentUserId || selectedPlan?.auditor2 === currentUserId);
  const updateDeskStatus = async (status: 'Belum Dikoreksi' | 'Sudah Dikoreksi') => {
    if (!selectedPlan || !canUpdateDeskStatus) return;
    setSavingStatus(true);
    try {
      await api.updateDeskEvaluationStatus(selectedPlan.id, status);
      const nextPlans = plans.map((plan) => plan.id === selectedPlan.id ? { ...plan, status } : plan);
      setPlans(nextPlans);
      api.setCache(`perencanaan:${userRole}:${currentUserId ?? 'unknown'}`, nextPlans);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status Desk Evaluasi.');
    } finally {
      setSavingStatus(false);
    }
  };
  const openEdit = (row: BorangRow) => {
    setEditingAuditor(false);
    setEditingRow(row);
    setDetailRow(row);
    setEditDraft({
      capaian_id: row.pengisian?.capaian_id ? String(row.pengisian.capaian_id) : '',
      kinerja: row.pengisian?.capaian?.kinerja || row.pengisian?.kinerja || '',
      ukuran: String(row.pengisian?.capaian?.ukuran ?? row.pengisian?.ukuran ?? ''),
      satuan: row.pengisian?.satuan || '',
      dokumen: row.pengisian?.dokumen || '',
      catatan_auditee: row.pengisian?.catatan_auditee || '',
    });
  };
  const openAuditorEdit = (row: BorangRow) => {
    setEditingAuditor(true);
    setEditingRow(row);
    setDetailRow(row);
    setAuditorNote(row.pengisian?.catatan_auditor1 && selectedPlan?.auditor1 === currentUserId
      ? row.pengisian.catatan_auditor1
      : row.pengisian?.catatan_auditor2 && selectedPlan?.auditor2 === currentUserId
        ? row.pengisian.catatan_auditor2 : '');
  };
  const saveEdit = async () => {
    if (!selectedPlan || !editingRow) return;
    setSaving(true);
    try {
      if (editingAuditor) {
        await api.updateAuditorCatatan(selectedPlan.id, editingRow.modul.modul_id, auditorNote);
        setDetailRow(null); setEditingRow(null); setEditingAuditor(false);
        await loadData();
        return;
      }
      await api.updateAuditeePengisian(selectedPlan.id, editingRow.modul.modul_id, {
        ...editDraft, capaian_id: editDraft.capaian_id ? Number(editDraft.capaian_id) : null,
        target_id: editingRow.target?.id ?? null,
      });
      setDetailRow(null); setEditingRow(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan borang.');
    } finally { setSaving(false); }
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2 px-1 py-1 md:items-center">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><ClipboardCheck className="h-5 w-5" /></span>
            <div>
              <h2 className="text-xl font-bold text-slate-800">{isAuditee ? (phase === 'remedial' ? 'RTM' : 'Pengisian Borang') : isAuditor ? 'Desk Evaluasi' : userRole === 'admin' ? 'Set Instrumen' : 'Desk Evaluasi / Borang'}</h2>
              <p className="mt-1 text-xs text-slate-500">{selectedPlan ? isAuditee && phase === 'fill'
                ? `Masa Pengisian Borang: ${formatDate(selectedPlan.pengisian_borang)}${selectedPlan.pengisian_borang1 ? ` s.d. ${formatDate(selectedPlan.pengisian_borang1)}` : ''}`
                : isAuditee && phase === 'remedial'
                  ? `Masa RTM: ${formatDate(selectedPlan.remidial)}${selectedPlan.remidial1 ? ` s.d. ${formatDate(selectedPlan.remidial1)}` : ''}`
                  : isAuditor ? `Masa Desk Evaluasi: ${formatDate(selectedPlan.desk_evaluasi)}${selectedPlan.desk_evaluasi1 ? ` s.d. ${formatDate(selectedPlan.desk_evaluasi1)}` : ''}`
                    : `${getCycleName(selectedPlan)} | ${selectedPlan.siklus?.tahun || selectedPlan.tahun || ''}`
                : 'Pilih auditee dan siklus perencanaan audit'}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 self-start md:self-center">
            {(loading || loadingPengisian) && <div className="flex items-center gap-1.5 text-[10px] text-slate-500" role="status" aria-live="polite" aria-label={`Memuat data ${loadProgress}%`}>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              <span>{loadProgress}%</span>
              <span className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-blue-600 transition-all" style={{ width: `${loadProgress}%` }} /></span>
            </div>}
            {selectedPlan && <button type="button" onClick={() => void loadData()} disabled={loading || loadingPengisian} title="Muat ulang data" aria-label="Muat ulang data borang" className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading || loadingPengisian ? 'animate-spin text-emerald-600' : ''}`} /></button>}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1.35fr_1fr_1.3fr] items-center gap-3">
          <select aria-label="Auditee" value={selectedAuditee} onChange={(event) => {
            const nextAuditee = event.target.value;
            setSelectedAuditee(nextAuditee);
            setSelectedKategori('semua');
            setCurrentPage(1);
            const plansForNextAuditee = plans.filter((item) => String(item.audity_id) === nextAuditee && String(item.siklus_id) === defaultSiklusId);
            const nextPlan = plansForNextAuditee.find((item) => item.active === 'Ya') || plansForNextAuditee[0];
            if (nextPlan) void fetchPengisianForPlan(nextPlan.id);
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
          <div className="px-4 py-3 border-b border-slate-100">
            <div className="flex w-full min-w-0 flex-nowrap items-center justify-start gap-2 overflow-x-auto text-[11px] text-slate-600 lg:justify-end">
              <div className="w-28 shrink-0">Pengisian: <strong>{formatPercent(completion)}</strong><div className="mt-1 h-1.5 w-full rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${completion}%` }} /></div></div>
              <div className="w-28 shrink-0">Tercapai: <strong>{formatPercent(achieved)}</strong><div className="mt-1 h-1.5 w-full rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${achieved}%` }} /></div></div>
              <span className="shrink-0 whitespace-nowrap px-1">Jumlah isian: <strong className="text-slate-800">{rows.length}</strong></span>
              <label className="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-600">Pengisian
                <select value={fillFilter} onChange={(event) => { setFillFilter(event.target.value as typeof fillFilter); setCurrentPage(1); }} className="w-24 rounded-lg bg-white px-1 py-1 text-xs text-slate-700 focus:outline-none">
                  <option value="semua">Semua</option><option value="sudah">Sudah Diisi</option><option value="belum">Belum Diisi</option>
                </select>
              </label>
              <label className="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-600">Capaian
                <select value={achievementFilter} onChange={(event) => { setAchievementFilter(event.target.value as typeof achievementFilter); setCurrentPage(1); }} className="w-24 rounded-lg bg-white px-1 py-1 text-xs text-slate-700 focus:outline-none">
                  <option value="semua">Semua</option><option value="tercapai">Tercapai</option><option value="belum">Belum Tercapai</option>
                </select>
              </label>
              <select aria-label="Status koreksi" value={selectedPlan?.status === 'Sudah Dikoreksi' ? 'Sudah Dikoreksi' : 'Belum Dikoreksi'} onChange={(event) => void updateDeskStatus(event.target.value as 'Belum Dikoreksi' | 'Sudah Dikoreksi')} disabled={!canUpdateDeskStatus || savingStatus} className="w-36 shrink-0 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs text-slate-600 disabled:cursor-not-allowed disabled:opacity-70"><option value="Belum Dikoreksi">Belum Dikoreksi</option><option value="Sudah Dikoreksi">Sudah Dikoreksi</option></select>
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
                {(loading && (!modules.length || !selectedPlan)) || (loadingPengisian && !pengisian.some((entry) => entry.perencanaan_id === selectedPlan?.id)) ? <tr><td colSpan={10} className="py-14 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />Menyiapkan data halaman pertama...</td></tr>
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
                      <td className="py-4 px-3 text-center">{canEditRow(row)
                        ? isAuditor && phase === 'auditor-edit'
                          ? <button type="button" title="Beri catatan evaluasi" aria-label="Beri catatan evaluasi" onClick={() => openAuditorEdit(row)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><Pencil className="w-4 h-4" /></button>
                          : <button type="button" title={phase === 'remedial' ? 'Remedial borang' : userRole === 'admin' ? 'Isi instrumen' : 'Isi borang'} aria-label={phase === 'remedial' ? 'Remedial borang' : userRole === 'admin' ? 'Isi instrumen' : 'Isi borang'} onClick={() => openEdit(row)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"><Pencil className="w-4 h-4" /></button>
                        : <button type="button" title="Lihat detail borang" aria-label="Lihat detail borang" onClick={() => { setEditingRow(null); setEditingAuditor(false); setDetailRow(row); }} className="p-1.5 rounded-lg text-cyan-600 hover:bg-cyan-50"><Eye className="w-4 h-4" /></button>}</td>
                    </tr>;
                  })}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={currentPage} totalItems={rows.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }} />
        </div>

        {detailRow && <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) { setDetailRow(null); setEditingRow(null); setEditingAuditor(false); } }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl p-6 md:p-8 max-h-[90vh] overflow-y-auto">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><h3 className="font-bold text-slate-800">Detail Borang</h3><p className="mt-1 text-xs text-slate-500">{detailRow.modul.indikator?.kode || `Indikator #${detailRow.modul.indikator_id}`} · {detailRow.modul.indikator?.indikator || detailRow.modul.indikator?.nama || 'Indikator'}</p></div>
              <button type="button" onClick={() => setDetailRow(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Tutup"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
              <section className="rounded-xl border border-slate-200 p-4 md:col-span-2">
                <h4 className="mb-1 font-semibold text-slate-600">Indikator</h4>
                <p className="font-medium text-slate-800">{detailRow.modul.indikator?.kode || `Indikator #${detailRow.modul.indikator_id}`} · {detailRow.modul.indikator?.indikator || detailRow.modul.indikator?.nama || '-'}</p>
              </section>
              <section className="rounded-xl border border-slate-200 p-4 md:col-span-2">
                <h4 className="mb-2 font-semibold text-slate-600">Pengukuran</h4>
                {detailRow.modul.pengukurans.length ? <ol className="list-decimal space-y-1 pl-5 text-slate-700">{detailRow.modul.pengukurans.map((measure) => <li key={measure.id}>{measure.pengukuran}</li>)}</ol> : <p className="text-slate-500">Belum ada pengukuran.</p>}
              </section>
              <section className="rounded-xl border border-slate-200 p-4"><h4 className="mb-1 font-semibold text-slate-600">Target</h4><p className="text-slate-700">{targetLabel(detailRow.target)}</p></section>
              <section className="rounded-xl border border-slate-200 p-4">
                <h4 className="mb-1 font-semibold text-slate-600">Capaian</h4>
                <p className="text-slate-700">{detailRow.pengisian?.capaian?.kinerja || detailRow.pengisian?.kinerja || 'Belum ada capaian'}</p>
                {(detailRow.pengisian?.capaian?.ukuran ?? detailRow.pengisian?.ukuran) != null && <p className="mt-1 text-slate-500">Ukuran: {detailRow.pengisian?.capaian?.ukuran ?? detailRow.pengisian?.ukuran}{detailRow.pengisian?.satuan || detailRow.pengisian?.capaian?.satuan ? ` ${detailRow.pengisian?.satuan || detailRow.pengisian?.capaian?.satuan}` : ''}</p>}
              </section>
              <section className="rounded-xl border border-slate-200 p-4"><h4 className="mb-1 font-semibold text-slate-600">Status</h4><span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${detailRow.pengisian?.status === 'Tercapai' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{detailRow.pengisian?.status || 'Belum Diisi'}</span></section>
              <section className="rounded-xl border border-slate-200 p-4"><h4 className="mb-1 font-semibold text-slate-600">KTS / OB</h4><p className="text-slate-700">{detailRow.pengisian?.kts_obs || 'Belum ditentukan'}</p></section>
              <section className="rounded-xl border border-slate-200 p-4 md:col-span-2">
                <h4 className="mb-1 font-semibold text-slate-600">Bukti</h4>
                {(detailRow.pengisian?.dokumen || detailRow.pengisian?.bukti_link) ? <a href={detailRow.pengisian?.dokumen || detailRow.pengisian?.bukti_link || '#'} target="_blank" rel="noreferrer" className="break-all text-emerald-700 underline">{detailRow.pengisian?.dokumen || detailRow.pengisian?.bukti_link}</a> : <p className="text-slate-500">Belum ada bukti.</p>}
              </section>
              <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="mb-1 font-semibold text-slate-600">Catatan Auditor 1 · {selectedPlan?.ketua_auditor?.name || selectedPlan?.ketua_auditor?.ketua_grup || (selectedPlan?.auditor1 ? `Auditor #${selectedPlan.auditor1}` : 'Belum ditentukan')}</h4>
                <p className="whitespace-pre-wrap text-slate-700">{detailRow.pengisian?.catatan_auditor1 || 'Belum ada catatan.'}</p>
              </section>
              <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="mb-1 font-semibold text-slate-600">Catatan Auditor 2 · {selectedPlan?.anggota_auditor?.name || selectedPlan?.anggota_auditor?.ketua_grup || (selectedPlan?.auditor2 ? `Auditor #${selectedPlan.auditor2}` : 'Belum ditentukan')}</h4>
                <p className="whitespace-pre-wrap text-slate-700">{detailRow.pengisian?.catatan_auditor2 || 'Belum ada catatan.'}</p>
              </section>
            </div>
            {editingRow && !editingAuditor && <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs">
              {detailRow.modul.capaians.length > 0 && <label className="block font-semibold text-slate-600">Pilih capaian<select value={editDraft.capaian_id} onChange={(event) => { const selected = detailRow.modul.capaians.find((item) => String(item.id) === event.target.value); setEditDraft((draft) => ({ ...draft, capaian_id: event.target.value, kinerja: selected?.kinerja || draft.kinerja, ukuran: selected ? String(selected.ukuran) : draft.ukuran, satuan: selected?.satuan || draft.satuan })); }} className="mt-1 w-full rounded-lg border border-slate-200 p-2 font-normal"><option value="">Isi manual</option>{detailRow.modul.capaians.map((item) => <option key={item.id} value={item.id}>{item.kinerja} — {item.ukuran}{item.satuan ? ` ${item.satuan}` : ''}</option>)}</select></label>}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2"><label className="font-semibold text-slate-600">Capaian<input value={editDraft.kinerja} onChange={(event) => setEditDraft((draft) => ({ ...draft, kinerja: event.target.value, capaian_id: '' }))} className="mt-1 w-full rounded-lg border border-slate-200 p-2 font-normal" /></label><label className="font-semibold text-slate-600">Ukuran<input value={editDraft.ukuran} onChange={(event) => setEditDraft((draft) => ({ ...draft, ukuran: event.target.value, capaian_id: '' }))} className="mt-1 w-full rounded-lg border border-slate-200 p-2 font-normal" /></label><label className="font-semibold text-slate-600">Satuan<input value={editDraft.satuan} onChange={(event) => setEditDraft((draft) => ({ ...draft, satuan: event.target.value, capaian_id: '' }))} className="mt-1 w-full rounded-lg border border-slate-200 p-2 font-normal" /></label></div>
              <label className="block font-semibold text-slate-600">Tautan bukti<input type="url" value={editDraft.dokumen} onChange={(event) => setEditDraft((draft) => ({ ...draft, dokumen: event.target.value }))} placeholder="https://..." className="mt-1 w-full rounded-lg border border-slate-200 p-2 font-normal" /></label>
              <label className="block font-semibold text-slate-600">Catatan Auditee<textarea value={editDraft.catatan_auditee} onChange={(event) => setEditDraft((draft) => ({ ...draft, catatan_auditee: event.target.value }))} rows={3} className="mt-1 w-full rounded-lg border border-slate-200 p-2 font-normal" /></label>
              <div className="flex justify-end"><button type="button" onClick={() => void saveEdit()} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan Borang'}</button></div>
            </div>}
            {editingAuditor && <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs"><label className="block font-semibold text-slate-600">Catatan untuk Bpk/Ibu {currentUserName || 'Bpk/Ibu'}<textarea value={auditorNote} onChange={(event) => setAuditorNote(event.target.value)} rows={5} maxLength={5000} className="mt-1 w-full resize-y rounded-lg border border-slate-200 p-3 font-normal focus:border-emerald-500 focus:outline-none" placeholder="Tuliskan catatan evaluasi..." /></label><div className="flex justify-between items-center text-slate-400"><span>{auditorNote.length}/5000</span><button type="button" onClick={() => void saveEdit()} disabled={saving} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan Catatan'}</button></div></div>}
          </div>
        </div>}
      </div>
    </DashboardLayout>
  );
}
