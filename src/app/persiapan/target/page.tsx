'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import RecordSummary from '@/components/RecordSummary';
import Pagination from '@/components/Pagination';
import {
  Target as TargetIcon,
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
import { Target as TargetType, Indikator, Standar } from '@/types';

export default function TargetPage() {
  const [data, setData] = useState<TargetType[]>([]);
  const [instrumenList, setInstrumenList] = useState<Indikator[]>([]);
  const [standarList, setStandarList] = useState<Standar[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [filterTahun, setFilterTahun] = useState<string>('');
  const [filterStandar, setFilterStandar] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TargetType | null>(null);
  const [formData, setFormData] = useState({
    indikator_id: '',
    tahun: String(new Date().getFullYear()),
    value: '',
    satuan: '%',
    active: 'Ya',
  });

  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [targetRes, instrumenRes, standarRes] = await Promise.all([
        api.getTarget(),
        api.getInstrumen(),
        api.getStandar(),
      ]);
      setData(Array.isArray(targetRes) ? targetRes : []);
      setInstrumenList(Array.isArray(instrumenRes) ? instrumenRes : []);
      setStandarList(Array.isArray(standarRes) ? standarRes : []);
    } catch {
      if (!silent) {
        setData([]);
        showAlert('error', 'Gagal memuat data target capaian dari server.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cachedTarget = api.getCached<TargetType[]>('target');
    const cachedInstrumen = api.getCached<Indikator[]>('instrumen');
    const cachedStandar = api.getCached<Standar[]>('standar');
    if (cachedTarget && cachedTarget.length > 0) {
      setData(cachedTarget);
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
  }, [search, filterTahun, filterStandar]);

  const tahunOptions = useMemo(() => {
    const set = new Set<string>();
    data.forEach((item) => {
      if (item.tahun) set.add(String(item.tahun));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [data]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      indikator_id: instrumenList[0]?.id ? String(instrumenList[0].id) : '',
      tahun: tahunOptions[0] || String(new Date().getFullYear()),
      value: '',
      satuan: '%',
      active: 'Ya',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: TargetType) => {
    setEditingItem(item);
    setFormData({
      indikator_id: String(item.indikator_id || ''),
      tahun: String(item.tahun || new Date().getFullYear()),
      value: item.value || item.target || '',
      satuan: item.satuan || '',
      active: item.active || 'Ya',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.indikator_id || !formData.tahun.trim() || !formData.value.trim()) {
      showAlert('error', 'Instrumen, Tahun, dan Nilai Target wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        indikator_id: Number(formData.indikator_id),
        tahun: formData.tahun.trim(),
        value: formData.value.trim(),
        satuan: formData.satuan.trim(),
        active: formData.active,
      };

      if (editingItem) {
        const res = await api.updateTarget(editingItem.id, payload);
        if (res.success) {
          showAlert('success', res.message || 'Target capaian berhasil diperbarui.');
          if (res.data) {
            setData((prev) => prev.map((i) => (i.id === editingItem.id ? (res.data as TargetType) : i)));
          } else {
            await loadData();
          }
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal memperbarui target.');
        }
      } else {
        const res = await api.createTarget(payload);
        if (res.success) {
          showAlert('success', res.message || 'Target capaian baru berhasil ditambahkan.');
          if (res.data) {
            setData((prev) => [res.data as TargetType, ...prev]);
          } else {
            await loadData();
          }
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal menambahkan target.');
        }
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (id: number, currentActive?: string | null) => {
    setActionLoadingId(id);
    const nextStatus = currentActive === 'Ya' ? 'Tidak' : 'Ya';

    setData((prev) =>
      prev.map((item) => (item.id === id ? { ...item, active: nextStatus } : item))
    );

    try {
      const res = await api.toggleTargetActive(id, nextStatus);
      if (res.success) {
        showAlert('success', `Status target diubah menjadi ${nextStatus === 'Ya' ? 'Aktif' : 'Nonaktif'}.`);
      } else {
        setData((prev) =>
          prev.map((item) => (item.id === id ? { ...item, active: currentActive as 'Ya' | 'Tidak' } : item))
        );
        showAlert('error', res.message || 'Gagal mengubah status target.');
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
    if (!confirm(`Apakah Anda yakin ingin menghapus target "${label}"?`)) return;

    setActionLoadingId(id);
    try {
      const res = await api.deleteTarget(id);
      if (res.success) {
        setData((prev) => prev.filter((item) => item.id !== id));
        showAlert('success', res.message || 'Target capaian berhasil dihapus.');
      } else {
        showAlert('error', res.message || 'Gagal menghapus target.');
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan saat menghapus.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const safeData = Array.isArray(data) ? data : [];
  const searchFilteredData = safeData.filter((item) => {
    if (filterTahun && String(item.tahun) !== filterTahun) return false;
    if (filterStandar && String(item.indikator?.standard_id) !== filterStandar) return false;
    const q = search.toLowerCase();
    if (!q) return true;
    return (
      String(item.tahun || '').toLowerCase().includes(q) ||
      (item.value || item.target || '').toLowerCase().includes(q) ||
      (item.satuan || '').toLowerCase().includes(q) ||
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
                <TargetIcon className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Target Capaian Mutu</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Target sasaran mutu per instrumen indikator pada tahun pelaksanaan AMI.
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
              <span>Tambah Target</span>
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
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative w-full sm:max-w-xs">
              <input
                type="text"
                placeholder="Cari kode, indikator, atau nilai target..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>

            <select
              value={filterStandar}
              onChange={(e) => setFilterStandar(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none max-w-xs"
            >
              <option value="">Semua Standar ({standarList.length})</option>
              {standarList.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.kode ? `${s.kode} - ` : ''}{s.name}
                </option>
              ))}
            </select>

            <select
              value={filterTahun}
              onChange={(e) => setFilterTahun(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Semua Tahun ({tahunOptions.length})</option>
              {tahunOptions.map((th) => (
                <option key={th} value={th}>
                  Tahun {th}
                </option>
              ))}
            </select>
          </div>

          <RecordSummary total={safeData.length} active={safeData.filter((item) => (item.active ?? 'Ya') === 'Ya').length} noun="Target" />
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
                  <th className="py-3.5 px-4 w-24 text-center">Tahun</th>
                  <th className="py-3.5 px-4 w-28">Kode</th>
                  <th className="py-3.5 px-4">Instrumen / Indikator</th>
                  <th className="py-3.5 px-4 text-center w-36">Nilai Target</th>
                  <th className="py-3.5 px-4 text-center w-24">Status</th>
                  <th className="py-3.5 px-4 text-center w-24">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                        <span>Memuat data target capaian...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600">Tidak ada data target yang ditemukan</p>
                      <p className="text-[11px] mt-1 text-slate-400">
                        {search || filterTahun ? 'Coba ubah filter tahun atau kata kunci pencarian' : 'Silakan klik tombol "Tambah Target" di atas'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((item, idx) => {
                    const nilaiLabel = `${item.value ?? item.target ?? '-'} ${item.satuan ?? ''}`.trim();
                    const isAktif = (item.active ?? 'Ya') === 'Ya';
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="py-3.5 px-4 text-center text-slate-400 font-medium">
                          {(currentPage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="px-2.5 py-1 rounded-md font-mono font-bold text-xs bg-slate-100 text-slate-700">
                            {item.tahun}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-1 rounded-md font-mono font-bold text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 inline-block">
                            {item.indikator?.kode?.trim() || `IND-${item.indikator_id}`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 leading-relaxed">
                          <div>{item.indikator?.indikator || item.indikator?.nama || `Indikator #${item.indikator_id}`}</div>
                          {item.indikator?.standar && (
                            <span className="inline-block mt-1 text-[10px] font-semibold text-slate-500">
                              {item.indikator.standar.kode ? `${item.indikator.standar.kode} - ` : ''}
                              {item.indikator.standar.name}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[11px]">
                            {nilaiLabel}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            disabled={actionLoadingId === item.id}
                            onClick={() => handleToggleActive(item.id, item.active ?? 'Ya')}
                            title="Klik untuk mengubah status"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                              isAktif
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                            }`}
                          >
                            {actionLoadingId === item.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : isAktif ? (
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
                            <RecordDetailButton item={item} title="Target" />
                            <button
                              onClick={() => openEditModal(item)}
                              title="Edit Target"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={actionLoadingId === item.id}
                              onClick={() => handleDelete(item.id, item.indikator?.kode || String(item.id))}
                              title="Hapus Target"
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

        {/* Modal Tambah / Edit */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-800">
                  {editingItem ? 'Edit Target Capaian' : 'Tambah Target Capaian Baru'}
                </h3>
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tahun <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={formData.tahun}
                      onChange={(e) => setFormData({ ...formData, tahun: e.target.value })}
                      placeholder="2025"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nilai Target <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.value}
                      onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                      placeholder="Contoh: 100"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Satuan
                    </label>
                    <input
                      type="text"
                      value={formData.satuan}
                      onChange={(e) => setFormData({ ...formData, satuan: e.target.value })}
                      placeholder="Contoh: %, Tercapai"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Keaktifan
                  </label>
                  <select
                    value={formData.active}
                    onChange={(e) => setFormData({ ...formData, active: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Ya">Aktif (Ya)</option>
                    <option value="Tidak">Nonaktif (Tidak)</option>
                  </select>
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
                    <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Target'}</span>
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
