'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import RecordSummary from '@/components/RecordSummary';
import Pagination from '@/components/Pagination';
import {
  Layers,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import RecordDetailButton from '@/components/RecordDetailButton';
import { Modul, Kategori, Indikator, Standar } from '@/types';

export default function ModulPage() {
  const [data, setData] = useState<Modul[]>([]);
  const [modulAmiList, setModulAmiList] = useState<Kategori[]>([]);
  const [instrumenList, setInstrumenList] = useState<Indikator[]>([]);
  const [standarList, setStandarList] = useState<Standar[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [filterKategori, setFilterKategori] = useState<string>('');
  const [filterStandar, setFilterStandar] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Modul | null>(null);
  const [formData, setFormData] = useState({
    kategori_id: '',
    indikator_id: '',
    no_urut: '',
    active: 'Ya',
  });

  // State khusus Modal Tambah (Batch dengan Switch)
  const [modalKategoriId, setModalKategoriId] = useState<string>('');
  const [modalFilterStandar, setModalFilterStandar] = useState<string>('');
  const [modalSearch, setModalSearch] = useState<string>('');
  const [selectedIndikatorIds, setSelectedIndikatorIds] = useState<number[]>([]);

  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [modulRes, kategoriRes, instrumenRes, standarRes] = await Promise.all([
        api.getModul(),
        api.getModulAmi(),
        api.getInstrumen(),
        api.getStandar(),
      ]);
      setData(Array.isArray(modulRes) ? modulRes : []);
      setModulAmiList(Array.isArray(kategoriRes) ? kategoriRes : []);
      setInstrumenList(Array.isArray(instrumenRes) ? instrumenRes : []);
      setStandarList(Array.isArray(standarRes) ? standarRes : []);
    } catch {
      if (!silent) {
        setData([]);
        showAlert('error', 'Gagal memuat data aspek penilaian dari server.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cachedModul = api.getCached<Modul[]>('modul');
    const cachedInstrumen = api.getCached<Indikator[]>('instrumen');
    const cachedStandar = api.getCached<Standar[]>('standar');
    if (cachedModul && cachedModul.length > 0) {
      setData(cachedModul);
      if (cachedInstrumen) setInstrumenList(cachedInstrumen);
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

  const openCreateModal = () => {
    setEditingItem(null);
    const defaultKat = filterKategori || (modulAmiList[0]?.id ? String(modulAmiList[0].id) : '');
    setModalKategoriId(defaultKat);
    setModalFilterStandar('');
    setModalSearch('');
    setSelectedIndikatorIds([]);
    setIsModalOpen(true);
  };

  const openEditModal = (item: Modul) => {
    setEditingItem(item);
    setFormData({
      kategori_id: String(item.kategori_id || ''),
      indikator_id: String(item.indikator_id || ''),
      no_urut: item.no_urut != null ? String(item.no_urut) : '',
      active: item.active || 'Ya',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingItem) {
        if (!formData.kategori_id || !formData.indikator_id) {
          showAlert('error', 'Modul AMI dan Instrumen wajib dipilih.');
          setIsSubmitting(false);
          return;
        }
        const payload = {
          kategori_id: Number(formData.kategori_id),
          indikator_id: Number(formData.indikator_id),
          no_urut: formData.no_urut ? Number(formData.no_urut) : null,
          active: formData.active,
        };
        const res = await api.updateModul(editingItem.id, payload);
        if (res.success) {
          showAlert('success', res.message || 'Aspek penilaian berhasil diperbarui.');
          if (res.data) {
            setData((prev) => prev.map((i) => (i.id === editingItem.id ? (res.data as Modul) : i)));
          } else {
            await loadData();
          }
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal memperbarui aspek penilaian.');
        }
      } else {
        if (!modalKategoriId) {
          showAlert('error', 'Pilih Modul AMI terlebih dahulu.');
          setIsSubmitting(false);
          return;
        }
        if (selectedIndikatorIds.length === 0) {
          showAlert('error', 'Aktifkan switch minimal satu instrumen yang ingin ditambahkan.');
          setIsSubmitting(false);
          return;
        }

        const res = await api.createModul({
          kategori_id: Number(modalKategoriId),
          indikator_ids: selectedIndikatorIds,
          active: 'Ya',
        });

        if (res.success) {
          showAlert('success', res.message || 'Aspek penilaian berhasil ditambahkan.');
          if (Array.isArray(res.data) && res.data.length > 0) {
            setData((prev) => [...(res.data as Modul[]), ...prev]);
          } else {
            await loadData();
          }
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal menambahkan aspek penilaian.');
        }
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (id: number, currentActive?: string) => {
    setActionLoadingId(id);
    const nextStatus = currentActive === 'Ya' ? 'Tidak' : 'Ya';

    setData((prev) =>
      prev.map((item) => (item.id === id ? { ...item, active: nextStatus } : item))
    );

    try {
      const res = await api.toggleModulActive(id, nextStatus);
      if (res.success) {
        showAlert('success', `Status diubah menjadi ${nextStatus === 'Ya' ? 'Aktif' : 'Nonaktif'}.`);
      } else {
        setData((prev) =>
          prev.map((item) => (item.id === id ? { ...item, active: currentActive as 'Ya' | 'Tidak' } : item))
        );
        showAlert('error', res.message || 'Gagal mengubah status.');
      }
    } catch {
      setData((prev) =>
        prev.map((item) => (item.id === id ? { ...item, active: currentActive as 'Ya' | 'Tidak' } : item))
      );
      showAlert('error', 'Terjadi kesalahan saat mengubah status.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async (id: number, label: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus aspek penilaian "${label}"?`)) return;

    setActionLoadingId(id);
    try {
      const res = await api.deleteModul(id);
      if (res.success) {
        setData((prev) => prev.filter((item) => item.id !== id));
        showAlert('success', res.message || 'Aspek penilaian berhasil dihapus.');
      } else {
        showAlert('error', res.message || 'Gagal menghapus aspek penilaian.');
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan saat menghapus.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const safeData = Array.isArray(data) ? data : [];

  // Filter daftar standar yang muncul sesuai Modul AMI yang dipilih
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

  // Instrumen yang sudah terelasi pada Modul AMI yang dipilih di modal Tambah
  const existingIndikatorIds = useMemo(() => {
    const set = new Set<number>();
    if (!modalKategoriId) return set;
    safeData.forEach((item) => {
      if (String(item.kategori_id) === modalKategoriId) {
        set.add(item.indikator_id);
      }
    });
    return set;
  }, [modalKategoriId, safeData]);

  // Daftar instrumen terfilter di dalam Modal Tambah
  const modalFilteredInstrumen = useMemo(() => {
    const q = modalSearch.toLowerCase();
    return instrumenList.filter((ind) => {
      if (modalFilterStandar && String(ind.standard_id) !== modalFilterStandar) return false;
      if (!q) return true;
      return (
        (ind.kode || '').toLowerCase().includes(q) ||
        (ind.indikator || ind.nama || '').toLowerCase().includes(q) ||
        (ind.standar?.name || '').toLowerCase().includes(q)
      );
    });
  }, [instrumenList, modalFilterStandar, modalSearch]);

  const toggleSelectIndikator = (id: number) => {
    setSelectedIndikatorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    const selectableIds = modalFilteredInstrumen
      .filter((ind) => !existingIndikatorIds.has(ind.id))
      .map((ind) => ind.id);
    if (selectableIds.length === 0) return;

    const allSelected = selectableIds.every((id) => selectedIndikatorIds.includes(id));
    if (allSelected) {
      setSelectedIndikatorIds((prev) => prev.filter((id) => !selectableIds.includes(id)));
    } else {
      setSelectedIndikatorIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
    }
  };

  const searchFilteredData = safeData.filter((item) => {
    if (filterKategori && String(item.kategori_id) !== filterKategori) return false;
    if (filterStandar && String(item.indikator?.standard_id) !== filterStandar) return false;
    const q = search.toLowerCase();
    if (!q) return true;
    return (
      (item.kategori?.name || '').toLowerCase().includes(q) ||
      (item.indikator?.kode || '').toLowerCase().includes(q) ||
      (item.indikator?.indikator || '').toLowerCase().includes(q) ||
      (item.indikator?.standar?.name || '').toLowerCase().includes(q)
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
                <Layers className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Aspek Penilaian AMI</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Pemetaan butir instrumen indikator terhadap Modul AMI dan standar mutu.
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

            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Aspek</span>
            </button>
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

        {/* Search, Filter & Stats */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative w-full sm:max-w-xs">
              <input
                type="text"
                placeholder="Cari modul, kode, atau indikator..."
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

          <RecordSummary total={safeData.length} active={safeData.filter((item) => item.active === 'Ya').length} noun="Aspek Penilaian" />
        </div>

        {/* Table */}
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
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4 w-44">Modul AMI</th>
                  <th className="py-3.5 px-4 w-24">Kode</th>
                  <th className="py-3.5 px-4">Aspek Penilaian / Instrumen</th>
                  <th className="py-3.5 px-4 text-center w-24">Status</th>
                  <th className="py-3.5 px-4 text-center w-24">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                        <span>Memuat data aspek penilaian...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600">Tidak ada data aspek penilaian yang ditemukan</p>
                      <p className="text-[11px] mt-1 text-slate-400">
                        {search || filterKategori || filterStandar ? 'Coba ubah filter atau kata kunci pencarian' : 'Silakan klik tombol "Tambah Aspek" di atas'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((item, idx) => {
                    const kode = item.indikator?.kode?.trim() || `IND-${item.indikator_id}`;
                    const teks = item.indikator?.indikator || item.indikator?.nama || `Indikator #${item.indikator_id}`;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="py-3.5 px-4 text-center text-slate-400 font-medium">
                          {(currentPage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-semibold text-[11px]">
                            {item.kategori?.name || `Modul #${item.kategori_id}`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-1 rounded-md font-mono font-bold text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 inline-block">
                            {kode}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 leading-relaxed">
                          <div>{teks}</div>
                          {item.indikator?.standar && (
                            <span className="inline-block mt-1 text-[10px] font-semibold text-slate-500">
                              {item.indikator.standar.kode ? `${item.indikator.standar.kode} - ` : ''}
                              {item.indikator.standar.name}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            disabled={actionLoadingId === item.id}
                            onClick={() => handleToggleActive(item.id, item.active)}
                            title="Klik untuk mengubah status"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                              item.active === 'Ya'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                            }`}
                          >
                            {actionLoadingId === item.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : item.active === 'Ya' ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Aktif</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3 h-3" />
                                <span>Nonaktif</span>
                              </>
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <RecordDetailButton item={item} title="Aspek Penilaian" />
                            <button
                              onClick={() => openEditModal(item)}
                              title="Edit Aspek"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={actionLoadingId === item.id}
                              onClick={() => handleDelete(item.id, kode)}
                              title="Hapus Aspek"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              {actionLoadingId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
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

        {/* Modal Tambah (Multi-select Switch) / Edit (Single) */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            {editingItem ? (
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                  <h3 className="text-base font-bold text-slate-800">Edit Aspek Penilaian</h3>
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Modul AMI <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={formData.kategori_id}
                      onChange={(e) => setFormData({ ...formData, kategori_id: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="">-- Pilih Modul AMI --</option>
                      {modulAmiList.map((k) => (
                        <option key={k.id} value={String(k.id)}>
                          {k.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Instrumen / Indikator <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={formData.indikator_id}
                      onChange={(e) => setFormData({ ...formData, indikator_id: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="">-- Pilih Instrumen --</option>
                      {instrumenList.map((ind) => (
                        <option key={ind.id} value={String(ind.id)}>
                          {ind.kode ? `${ind.kode} - ` : ''}{(ind.indikator || ind.nama || '').slice(0, 90)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">No. Urut</label>
                      <input
                        type="number"
                        value={formData.no_urut}
                        onChange={(e) => setFormData({ ...formData, no_urut: e.target.value })}
                        placeholder="Opsional (misal: 1)"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Status Keaktifan</label>
                      <select
                        value={formData.active}
                        onChange={(e) => setFormData({ ...formData, active: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="Ya">Aktif (Ya)</option>
                        <option value="Tidak">Nonaktif (Tidak)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      disabled={isSubmitting}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
                    >
                      {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Simpan Perubahan</span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                  <h3 className="text-base font-bold text-slate-800">Tambah Aspek Penilaian</h3>
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 space-y-4">
                  {/* Baris Filter: Untuk Modul AMI | Filter Standar | Cari Instrumen */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Untuk Modul AMI <span className="text-rose-500">*</span>
                      </label>
                      <select
                        required
                        value={modalKategoriId}
                        onChange={(e) => {
                          setModalKategoriId(e.target.value);
                          setSelectedIndikatorIds([]);
                        }}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="">-- Pilih Modul AMI --</option>
                        {modulAmiList.map((k) => (
                          <option key={k.id} value={String(k.id)}>
                            {k.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Filter Standar
                      </label>
                      <select
                        value={modalFilterStandar}
                        onChange={(e) => setModalFilterStandar(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="">Semua Standar ({standarList.length})</option>
                        {standarList.map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.kode ? `${s.kode}. ` : ''}{s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cari Instrumen
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={modalSearch}
                          onChange={(e) => setModalSearch(e.target.value)}
                          placeholder="Cari kode atau butir..."
                          className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                        />
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      </div>
                    </div>
                  </div>

                  {/* Info Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <p className="font-semibold text-slate-700">
                      Instrumen yang ditambahkan adalah instrumen yang diaktifkan switch-nya
                    </p>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500">
                        Dipilih: <strong className="text-emerald-600">{selectedIndikatorIds.length}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={toggleSelectAllVisible}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold text-[11px] hover:bg-emerald-100 transition-colors"
                      >
                        Pilih / Batal Semua ({modalFilteredInstrumen.filter((i) => !existingIndikatorIds.has(i.id)).length})
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Table of Instruments with Switch */}
                  <div className="flex-1 min-h-0 overflow-y-auto border border-slate-200 rounded-2xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 sticky top-0 z-10">
                        <tr>
                          <th className="py-3 px-3 w-44">STANDAR</th>
                          <th className="py-3 px-3 w-24">KODE</th>
                          <th className="py-3 px-3">INSTRUMEN</th>
                          <th className="py-3 px-3 text-center w-28">TAMBAHKAN</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {modalFilteredInstrumen.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-10 text-center text-slate-400">
                              Tidak ada instrumen yang sesuai filter.
                            </td>
                          </tr>
                        ) : (
                          modalFilteredInstrumen.map((ind) => {
                            const alreadyLinked = existingIndikatorIds.has(ind.id);
                            const isChecked = alreadyLinked || selectedIndikatorIds.includes(ind.id);
                            return (
                              <tr key={ind.id} className="hover:bg-slate-50/70 align-top">
                                <td className="py-3 px-3 text-[11px] text-slate-600">
                                  <span className="font-bold text-slate-700 block">
                                    {ind.standar?.kode || '-'}
                                  </span>
                                  <span className="line-clamp-2">{ind.standar?.name || ''}</span>
                                </td>
                                <td className="py-3 px-3 font-mono font-bold text-slate-800">
                                  {ind.kode}
                                </td>
                                <td className="py-3 px-3 text-slate-700 leading-relaxed">
                                  {ind.indikator || ind.nama}
                                </td>
                                <td className="py-3 px-3 text-center">
                                  {alreadyLinked ? (
                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      Terelasi
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={isChecked}
                                      onClick={() => toggleSelectIndikator(ind.id)}
                                      className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                        isChecked ? 'bg-emerald-600' : 'bg-slate-200'
                                      }`}
                                    >
                                      <span
                                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                          isChecked ? 'translate-x-4' : 'translate-x-0'
                                        }`}
                                      />
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Footer Buttons */}
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      disabled={isSubmitting}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-100 transition-colors"
                    >
                      TUTUP
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || selectedIndikatorIds.length === 0}
                      className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
                    >
                      {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>SIMPAN ({selectedIndikatorIds.length})</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
