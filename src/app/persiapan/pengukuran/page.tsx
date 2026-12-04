'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import RecordSummary from '@/components/RecordSummary';
import Pagination from '@/components/Pagination';
import {
  Ruler,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Loader2,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '@/lib/api';
import { PengukuranGrouped, Modul, Kategori, Standar } from '@/types';

export default function PengukuranPage() {
  const [data, setData] = useState<PengukuranGrouped[]>([]);
  const [modulList, setModulList] = useState<Modul[]>([]);
  const [modulAmiList, setModulAmiList] = useState<Kategori[]>([]);
  const [standarList, setStandarList] = useState<Standar[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [filterKategori, setFilterKategori] = useState<string>('');
  const [filterStandar, setFilterStandar] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [savingSettingId, setSavingSettingId] = useState<number | null>(null);

  // Modal Tambah Pengukuran Baru (Pilih Modul)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModulId, setAddModulId] = useState('');
  const [addLines, setAddLines] = useState<string[]>(['']);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal Edit Pengukuran per Modul
  const [editPengukuranGroup, setEditPengukuranGroup] = useState<PengukuranGrouped | null>(null);
  const [editPengukuranLines, setEditPengukuranLines] = useState<{ id?: number; pengukuran: string }[]>([]);

  // Modal Edit Capaian per Modul
  const [editCapaianGroup, setEditCapaianGroup] = useState<PengukuranGrouped | null>(null);
  const [editCapaianLines, setEditCapaianLines] = useState<
    { id?: number; kinerja: string; ukuran: string | number; satuan: string }[]
  >([]);

  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [groupedRes, modulRes, kategoriRes, standarRes] = await Promise.all([
        api.getPengukuranGrouped(),
        api.getModul(),
        api.getModulAmi(),
        api.getStandar(),
      ]);
      setData(Array.isArray(groupedRes) ? groupedRes : []);
      setModulList(Array.isArray(modulRes) ? modulRes : []);
      setModulAmiList(Array.isArray(kategoriRes) ? kategoriRes : []);
      setStandarList(Array.isArray(standarRes) ? standarRes : []);
    } catch {
      if (!silent) {
        setData([]);
        showAlert('error', 'Gagal memuat data pengukuran & capaian dari server.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cachedGrouped = api.getCached<PengukuranGrouped[]>('pengukuran_grouped');
    const cachedModul = api.getCached<Modul[]>('modul');
    const cachedStandar = api.getCached<Standar[]>('standar');
    if (cachedGrouped && cachedGrouped.length > 0) {
      setData(cachedGrouped);
      if (cachedModul) setModulList(cachedModul);
      if (cachedStandar) setStandarList(cachedStandar);
      setLoading(false);
      loadData(true);
    } else {
      loadData(false);
    }
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, filterKategori, filterStandar]);

  const toggleExpand = (modulId: number) => {
    setExpandedIds((prev) => ({ ...prev, [modulId]: !prev[modulId] }));
  };

  const handleSettingChange = async (
    modulId: number,
    patch: { active?: 'Ya' | 'Tidak'; capaian_manual?: 'Ya' | 'Tidak'; hak_akses?: string }
  ) => {
    setSavingSettingId(modulId);
    setData((prev) =>
      prev.map((item) => (item.modul_id === modulId ? { ...item, ...patch } : item))
    );

    try {
      const res = await api.updateModulPengukuranSettings(modulId, patch);
      if (res.success) {
        showAlert('success', res.message);
      } else {
        showAlert('error', res.message);
        await loadData();
      }
    } catch {
      showAlert('error', 'Gagal memperbarui pengaturan.');
      await loadData();
    } finally {
      setSavingSettingId(null);
    }
  };

  // Open Edit Pengukuran
  const openEditPengukuran = (group: PengukuranGrouped) => {
    setEditPengukuranGroup(group);
    const lines =
      group.pengukurans && group.pengukurans.length > 0
        ? group.pengukurans.map((p) => ({ id: p.id, pengukuran: p.pengukuran }))
        : [{ pengukuran: '' }];
    setEditPengukuranLines(lines);
  };

  const handleSavePengukuran = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPengukuranGroup) return;
    const valid = editPengukuranLines.filter((l) => l.pengukuran.trim() !== '');
    if (valid.length === 0) {
      showAlert('error', 'Minimal satu uraian pengukuran harus diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.savePengukuranByModul(editPengukuranGroup.modul_id, valid);
      if (res.success) {
        showAlert('success', res.message);
        setData((prev) =>
          prev.map((g) =>
            g.modul_id === editPengukuranGroup.modul_id
              ? { ...g, pengukurans: res.data || g.pengukurans }
              : g
          )
        );
        setEditPengukuranGroup(null);
      } else {
        showAlert('error', res.message);
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Gagal menyimpan pengukuran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Capaian
  const openEditCapaian = (group: PengukuranGrouped) => {
    setEditCapaianGroup(group);
    const lines =
      group.capaians && group.capaians.length > 0
        ? group.capaians.map((c) => ({
            id: c.id,
            kinerja: c.kinerja || '',
            ukuran: c.ukuran ?? 0,
            satuan: c.satuan ?? '%',
          }))
        : [{ kinerja: '', ukuran: 100, satuan: '%' }];
    setEditCapaianLines(lines);
  };

  const handleSaveCapaian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCapaianGroup) return;
    const valid = editCapaianLines.filter((l) => l.kinerja.trim() !== '');
    if (valid.length === 0) {
      showAlert('error', 'Minimal satu uraian capaian harus diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.saveCapaianByModul(editCapaianGroup.modul_id, valid);
      if (res.success) {
        showAlert('success', res.message);
        setData((prev) =>
          prev.map((g) =>
            g.modul_id === editCapaianGroup.modul_id
              ? { ...g, capaians: res.data || g.capaians }
              : g
          )
        );
        setEditCapaianGroup(null);
      } else {
        showAlert('error', res.message);
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Gagal menyimpan capaian.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Tambah Pengukuran Baru untuk Modul
  const openAddModal = () => {
    const usedIds = new Set(data.map((d) => d.modul_id));
    const unused = modulList.find((m) => !usedIds.has(m.id));
    setAddModulId(unused ? String(unused.id) : modulList[0]?.id ? String(modulList[0].id) : '');
    setAddLines(['']);
    setIsAddModalOpen(true);
  };

  const handleSaveNewPengukuran = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addModulId) {
      showAlert('error', 'Pilih Aspek Penilaian terlebih dahulu.');
      return;
    }
    const valid = addLines.filter((l) => l.trim() !== '').map((l) => ({ pengukuran: l.trim() }));
    if (valid.length === 0) {
      showAlert('error', 'Minimal satu uraian pengukuran wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.savePengukuranByModul(Number(addModulId), valid);
      if (res.success) {
        showAlert('success', 'Pengukuran baru berhasil ditambahkan.');
        setIsAddModalOpen(false);
        await loadData();
      } else {
        showAlert('error', res.message);
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Gagal menambahkan pengukuran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const safeData = Array.isArray(data) ? data : [];

  const availableStandarList = useMemo(() => {
    if (!filterKategori) return standarList;
    const map = new Map<number, Standar>();
    safeData.forEach((item) => {
      if (String(item.kategori_id) !== filterKategori) return;
      const st = item.indikator?.standar;
      if (st && st.id) {
        map.set(st.id, st);
      } else if (item.indikator?.standard_id) {
        const found = standarList.find((s) => s.id === item.indikator?.standard_id);
        if (found) map.set(found.id, found);
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      (a.kode || a.name || '').localeCompare(b.kode || b.name || '')
    );
  }, [filterKategori, safeData, standarList]);

  const handleKategoriFilterChange = (val: string) => {
    setFilterKategori(val);
    setFilterStandar('');
  };

  const searchFilteredData = safeData.filter((item) => {
    if (filterKategori && String(item.kategori_id) !== filterKategori) return false;
    if (filterStandar && String(item.indikator?.standard_id) !== filterStandar) return false;
    const q = search.toLowerCase();
    if (!q) return true;
    return (
      (item.indikator?.kode || '').toLowerCase().includes(q) ||
      (item.indikator?.indikator || '').toLowerCase().includes(q) ||
      (item.kategori?.name || '').toLowerCase().includes(q) ||
      item.pengukurans.some((p) => (p.pengukuran || '').toLowerCase().includes(q)) ||
      item.capaians.some((c) => (c.kinerja || '').toLowerCase().includes(q))
    );
  });
  const filteredData = searchFilteredData.filter((item) => {
    if (statusFilter === 'semua') return true;
    const isActive = (item?.active ?? 'Ya') === 'Ya';
    return statusFilter === 'aktif' ? isActive : !isActive;
  });

  const paginatedData = filteredData.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                <Ruler className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Pengukuran & Capaian Penilaian</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Gabungan parameter pengukuran dan skala capaian per aspek penilaian instrumen AMI.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadData()}
              disabled={loading}
              title="Refresh data"
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-all shadow-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
            </button>

            <Link
              href="/persiapan/pengukuran/tambah"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Pengukuran</span>
            </Link>
          </div>
        </div>

        {/* Alert */}
        {alert && (
          <div
            className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-xs border transition-all ${
              alert.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {alert.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              )}
              <span className="font-semibold">{alert.message}</span>
            </div>
            <button onClick={() => setAlert(null)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Search & Filter */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative w-full sm:max-w-xs">
              <input
                type="text"
                placeholder="Cari kode, instrumen, pengukuran, capaian..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>

            <select
              value={filterKategori}
              onChange={(e) => handleKategoriFilterChange(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none max-w-xs"
            >
              <option value="">Semua Modul AMI ({modulAmiList.length})</option>
              {modulAmiList.map((k) => (
                <option key={k.id} value={String(k.id)}>
                  {k.name}
                </option>
              ))}
            </select>

            <select
              value={filterStandar}
              onChange={(e) => setFilterStandar(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none max-w-xs"
            >
              <option value="">Semua Standar ({availableStandarList.length})</option>
              {availableStandarList.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.kode ? `${s.kode} - ` : ''}{s.name}
                </option>
              ))}
            </select>
          </div>

          <RecordSummary total={safeData.length} active={safeData.filter((item) => item.active === 'Ya').length} noun="Pengukuran" />
        </div>

        {/* Grouped Table (Pengukuran + Capaian) */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex justify-end px-4 py-3 border-b border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              Status
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'semua' | 'aktif' | 'nonaktif')}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:border-emerald-500 focus:outline-none"
              >
                <option value="semua">Semua status</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </label>
          </div>
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th rowSpan={2} className="py-3 px-4 w-28 border-r border-slate-100">KODE</th>
                  <th rowSpan={2} className="py-3 px-4 border-r border-slate-100">INSTRUMEN</th>
                  <th rowSpan={2} className="py-3 px-3 text-center w-20 border-r border-slate-100">ACTION</th>
                  <th rowSpan={2} className="py-3 px-3 text-center w-24 border-r border-slate-100">ACTIVE</th>
                  <th colSpan={2} className="py-2 px-3 text-center border-b border-slate-200">CAPAIAN</th>
                </tr>
                <tr>
                  <th className="py-2 px-3 text-center w-32 border-r border-slate-100 text-[11px]">DIISI OLEH</th>
                  <th className="py-2 px-3 text-center w-24 text-[11px]">MANUAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                        <span>Memuat data pengukuran & capaian...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600">Tidak ada data pengukuran & capaian</p>
                      <p className="text-[11px] mt-1 text-slate-400">
                        {search || filterKategori || filterStandar ? 'Coba ubah filter atau kata kunci pencarian' : 'Silakan klik "Tambah Pengukuran" di atas'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((group) => {
                    const isExpanded = !!expandedIds[group.modul_id];
                    const kode = group.indikator?.kode?.trim() || `MOD-${group.modul_id}`;
                    const teks = group.indikator?.indikator || group.indikator?.nama || `Instrumen #${group.indikator_id}`;

                    return (
                      <React.Fragment key={group.modul_id}>
                        {/* Baris Utama: Kode + Instrumen + Action + Active + Diisi Oleh + Manual */}
                        <tr className="bg-white hover:bg-slate-50/50 transition-colors align-top">
                          <td className="py-4 px-4 font-bold text-slate-800 whitespace-nowrap">
                            <div>{kode}</div>
                            {group.kategori?.name && (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold">
                                {group.kategori.name}
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4 text-slate-700 leading-relaxed font-medium">
                            {teks}
                          </td>
                          <td className="py-4 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => toggleExpand(group.modul_id)}
                              title={isExpanded ? 'Sembunyikan detail' : 'Tampilkan detail Pengukuran & Capaian'}
                              className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                            >
                              {isExpanded ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                          </td>
                          <td className="py-4 px-3 text-center">
                            <button
                              type="button"
                              role="switch"
                              disabled={savingSettingId === group.modul_id}
                              aria-checked={group.active === 'Ya'}
                              onClick={() =>
                                handleSettingChange(group.modul_id, {
                                  active: group.active === 'Ya' ? 'Tidak' : 'Ya',
                                })
                              }
                              className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                                group.active === 'Ya' ? 'bg-emerald-600' : 'bg-slate-200'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                                  group.active === 'Ya' ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <select
                              disabled={savingSettingId === group.modul_id}
                              value={group.hak_akses || 'Auditee'}
                              onChange={(e) =>
                                handleSettingChange(group.modul_id, { hak_akses: e.target.value })
                              }
                              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none font-medium text-slate-700"
                            >
                              <option value="Auditee">Auditee</option>
                              <option value="Auditor">Auditor</option>
                              <option value="Admin">Admin</option>
                            </select>
                          </td>
                          <td className="py-4 px-3 text-center">
                            <button
                              type="button"
                              role="switch"
                              disabled={savingSettingId === group.modul_id}
                              aria-checked={group.capaian_manual === 'Ya'}
                              onClick={() =>
                                handleSettingChange(group.modul_id, {
                                  capaian_manual: group.capaian_manual === 'Ya' ? 'Tidak' : 'Ya',
                                })
                              }
                              className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                                group.capaian_manual === 'Ya' ? 'bg-emerald-600' : 'bg-slate-200'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                                  group.capaian_manual === 'Ya' ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </td>
                        </tr>

                        {/* Detail PENGUKURAN & CAPAIAN */}
                        {isExpanded && (
                          <>
                            {/* Sub-baris PENGUKURAN */}
                            <tr className="bg-slate-50/40">
                              <td className="py-3 px-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider align-middle">
                                PENGUKURAN
                              </td>
                              <td className="py-2 px-4">
                                {group.pengukurans.length === 0 ? (
                                  <span className="text-slate-400 italic text-[11px]">Belum ada butir pengukuran</span>
                                ) : (
                                  <div className="divide-y divide-slate-200/80">
                                    {group.pengukurans.map((p) => (
                                      <div key={p.id} className="py-1.5 text-slate-700">
                                        {p.pengukuran}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center align-middle">
                                <button
                                  type="button"
                                  onClick={() => openEditPengukuran(group)}
                                  title="Edit Pengukuran"
                                  className="p-1.5 rounded-lg text-amber-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                              </td>
                              <td colSpan={3} />
                            </tr>

                            {/* Sub-baris CAPAIAN */}
                            <tr className="bg-slate-50/40">
                              <td className="py-3 px-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider align-middle">
                                CAPAIAN
                              </td>
                              <td className="py-2 px-4">
                                {group.capaians.length === 0 ? (
                                  <span className="text-slate-400 italic text-[11px]">Belum ada data capaian</span>
                                ) : (
                                  <div className="divide-y divide-slate-200/80">
                                    {group.capaians.map((c) => (
                                      <div key={c.id} className="py-1.5 flex items-center justify-between gap-4">
                                        <span className="text-slate-700">{c.kinerja || '-'}</span>
                                        <span className="font-semibold text-slate-700 whitespace-nowrap">
                                          {c.ukuran} {c.satuan || ''}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center align-middle">
                                <button
                                  type="button"
                                  onClick={() => openEditCapaian(group)}
                                  title="Edit Capaian"
                                  className="p-1.5 rounded-lg text-amber-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                              </td>
                              <td colSpan={3} />
                            </tr>
                          </>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={currentPage}
            totalItems={filteredData.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </div>

        {/* Modal Tambah Pengukuran Baru */}
        {isAddModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-800">Tambah Pengukuran Baru</h3>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveNewPengukuran} className="space-y-4 flex-1 overflow-y-auto">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Aspek Penilaian (Modul & Instrumen) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={addModulId}
                    onChange={(e) => setAddModulId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">-- Pilih Aspek Penilaian --</option>
                    {modulList.map((m) => (
                      <option key={m.id} value={String(m.id)}>
                        [{m.kategori?.name || `Modul #${m.kategori_id}`}] {m.indikator?.kode ? `${m.indikator.kode} - ` : ''}{(m.indikator?.indikator || '').slice(0, 75)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Daftar Butir Pengukuran</label>
                    <button
                      type="button"
                      onClick={() => setAddLines((prev) => [...prev, ''])}
                      className="text-xs font-bold text-emerald-600 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Baris
                    </button>
                  </div>
                  {addLines.map((line, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        value={line}
                        onChange={(e) =>
                          setAddLines((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))
                        }
                        placeholder={`Butir pengukuran ke-${i + 1}`}
                        className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      />
                      {addLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setAddLines((prev) => prev.filter((_, idx) => idx !== i))}
                          className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md disabled:opacity-50"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Simpan Pengukuran</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Edit Pengukuran per Modul */}
        {editPengukuranGroup && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Edit Pengukuran ({editPengukuranGroup.indikator?.kode || `MOD-${editPengukuranGroup.modul_id}`})
                  </h3>
                  <p className="text-[11px] text-slate-500 line-clamp-1">
                    {editPengukuranGroup.indikator?.indikator}
                  </p>
                </div>
                <button
                  onClick={() => setEditPengukuranGroup(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSavePengukuran} className="space-y-4 flex-1 overflow-y-auto">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Daftar Butir Pengukuran</label>
                    <button
                      type="button"
                      onClick={() => setEditPengukuranLines((prev) => [...prev, { pengukuran: '' }])}
                      className="text-xs font-bold text-emerald-600 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Baris
                    </button>
                  </div>

                  {editPengukuranLines.map((line, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        value={line.pengukuran}
                        onChange={(e) =>
                          setEditPengukuranLines((prev) =>
                            prev.map((item, idx) =>
                              idx === i ? { ...item, pengukuran: e.target.value } : item
                            )
                          )
                        }
                        placeholder={`Butir pengukuran ke-${i + 1}`}
                        className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditPengukuranLines((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditPengukuranGroup(null)}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md disabled:opacity-50"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Simpan Perubahan</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Edit Capaian per Modul */}
        {editCapaianGroup && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Edit Capaian ({editCapaianGroup.indikator?.kode || `MOD-${editCapaianGroup.modul_id}`})
                  </h3>
                  <p className="text-[11px] text-slate-500 line-clamp-1">
                    {editCapaianGroup.indikator?.indikator}
                  </p>
                </div>
                <button
                  onClick={() => setEditCapaianGroup(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveCapaian} className="space-y-4 flex-1 overflow-y-auto">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Daftar Kinerja & Nilai Capaian</label>
                    <button
                      type="button"
                      onClick={() =>
                        setEditCapaianLines((prev) => [
                          ...prev,
                          { kinerja: '', ukuran: 0, satuan: '%' },
                        ])
                      }
                      className="text-xs font-bold text-emerald-600 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Baris
                    </button>
                  </div>

                  {editCapaianLines.map((line, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        required
                        value={line.kinerja}
                        onChange={(e) =>
                          setEditCapaianLines((prev) =>
                            prev.map((item, idx) =>
                              idx === i ? { ...item, kinerja: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Kinerja (misal: Memenuhi nomor 1-4)"
                        className="col-span-6 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      />
                      <input
                        type="number"
                        step="any"
                        required
                        value={line.ukuran}
                        onChange={(e) =>
                          setEditCapaianLines((prev) =>
                            prev.map((item, idx) =>
                              idx === i ? { ...item, ukuran: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Nilai"
                        className="col-span-3 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={line.satuan}
                        onChange={(e) =>
                          setEditCapaianLines((prev) =>
                            prev.map((item, idx) =>
                              idx === i ? { ...item, satuan: e.target.value } : item
                            )
                          )
                        }
                        placeholder="%"
                        className="col-span-2 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditCapaianLines((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="col-span-1 p-2 text-rose-500 hover:bg-rose-50 rounded-lg flex justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditCapaianGroup(null)}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md disabled:opacity-50"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Simpan Capaian</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
