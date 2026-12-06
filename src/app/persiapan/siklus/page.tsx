'use client';

import React, { useEffect, useState, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Pagination from '@/components/Pagination';
import {
  RotateCcw,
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
import { Siklus } from '@/types';

export default function SiklusPage() {
  const [data, setData] = useState<Siklus[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Siklus | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    tahun: String(new Date().getFullYear()),
    description: '',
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
      const res = await api.getSiklus();
      setData(Array.isArray(res) ? res : []);
    } catch {
      if (!silent) {
        setData([]);
        showAlert('error', 'Gagal memuat data siklus dari server.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = api.getCached<Siklus[]>('siklus');
    if (cached && cached.length > 0) {
      setData(cached);
      setLoading(false);
      loadData(true);
    } else {
      loadData(false);
    }
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      tahun: String(new Date().getFullYear()),
      description: '',
      active: 'Ya',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: Siklus) => {
    setEditingItem(item);
    setFormData({
      name: item.name || item.nama || '',
      tahun: String(item.tahun || new Date().getFullYear()),
      description: item.description || item.keterangan || '',
      active: item.active || 'Ya',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showAlert('error', 'Nama Siklus wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingItem) {
        const res = await api.updateSiklus(editingItem.id, formData);
        if (res.success) {
          showAlert('success', res.message || 'Siklus AMI berhasil diperbarui.');
          setData((prev) =>
            prev.map((item) =>
              item.id === editingItem.id ? { ...item, ...formData, ...(res.data || {}) } : item
            )
          );
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal memperbarui siklus.');
        }
      } else {
        const res = await api.createSiklus(formData);
        if (res.success) {
          showAlert('success', res.message || 'Siklus AMI baru berhasil ditambahkan.');
          if (res.data) {
            setData((prev) => [res.data as Siklus, ...prev]);
          } else {
            await loadData();
          }
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal menambahkan siklus.');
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
      const res = await api.toggleSiklusActive(id, nextStatus);
      if (res.success) {
        showAlert('success', `Status siklus diubah menjadi ${nextStatus === 'Ya' ? 'Aktif' : 'Nonaktif'}.`);
      } else {
        setData((prev) =>
          prev.map((item) => (item.id === id ? { ...item, active: currentActive as 'Ya' | 'Tidak' } : item))
        );
        showAlert('error', res.message || 'Gagal mengubah status siklus.');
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
    if (!confirm(`Apakah Anda yakin ingin menghapus siklus "${label}"?`)) {
      return;
    }

    setActionLoadingId(id);
    try {
      const res = await api.deleteSiklus(id);
      if (res.success) {
        setData((prev) => prev.filter((item) => item.id !== id));
        showAlert('success', res.message || `Siklus "${label}" berhasil dihapus.`);
      } else {
        showAlert('error', res.message || 'Gagal menghapus siklus.');
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan saat menghapus.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const safeData = Array.isArray(data) ? data : [];
  const searchFilteredData = safeData.filter((item) => {
    const displayName = (item?.name || item?.nama || '').toLowerCase();
    const displayDesc = (item?.description || item?.keterangan || '').toLowerCase();
    const displayTahun = String(item?.tahun || '').toLowerCase();
    const q = search.toLowerCase();
    return displayName.includes(q) || displayDesc.includes(q) || displayTahun.includes(q);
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
                <RotateCcw className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Persiapan Siklus AMI</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Atur periode tahun dan siklus Audit Mutu Internal yang aktif.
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
              <span>Tambah Siklus</span>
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

        {/* Search & Stats */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <input
              type="text"
              placeholder="Cari siklus, tahun, atau keterangan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span>Total: <strong className="text-slate-800">{safeData.length}</strong> Siklus</span>
            <span className="text-slate-300">|</span>
            <span>Aktif: <strong className="text-emerald-600">{safeData.filter((i) => i.active === 'Ya').length}</strong></span>
            <span className="text-slate-300">|</span>
            <span>Nonaktif: <strong className="text-rose-600">{safeData.filter((i) => i.active !== 'Ya').length}</strong></span>
          </div>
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
                  <th className="py-3.5 px-4">Tahun</th>
                  <th className="py-3.5 px-4">Nama / Periode Siklus</th>
                  <th className="py-3.5 px-4">Siklus Ke / Keterangan</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                        <span>Memuat data siklus AMI...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600">Tidak ada data siklus yang ditemukan</p>
                      <p className="text-[11px] mt-1 text-slate-400">
                        {search ? `Tidak ada hasil untuk "${search}"` : 'Silakan klik tombol "Tambah Siklus" di atas'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((item, idx) => {
                    const label = item.name || item.nama || '-';
                    const desc = item.description || item.keterangan || '-';
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 text-center text-slate-400 font-medium">
                          {(currentPage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-md font-mono font-bold text-xs bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {item.tahun}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-800">{label}</td>
                        <td className="py-3.5 px-4 text-slate-500">{desc}</td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            disabled={actionLoadingId === item.id}
                            onClick={() => handleToggleActive(item.id, item.active)}
                            title="Klik untuk mengubah status keaktifan"
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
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
                            <RecordDetailButton item={item} title="Siklus" />
                            <button
                              onClick={() => openEditModal(item)}
                              title="Edit Siklus"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={actionLoadingId === item.id}
                              onClick={() => handleDelete(item.id, label)}
                              title="Hapus Siklus"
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
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-800">
                  {editingItem ? 'Edit Siklus AMI' : 'Tambah Siklus AMI Baru'}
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
                    Tahun Pelaksanaan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.tahun}
                    onChange={(e) => setFormData({ ...formData, tahun: e.target.value })}
                    placeholder="Contoh: 2026"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama / Periode Siklus <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: 2025/2026"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Siklus Ke / Keterangan
                  </label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Contoh: VI atau Siklus AMI ke-6"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Keaktifan
                  </label>
                  <select
                    value={formData.active}
                    onChange={(e) => setFormData({ ...formData, active: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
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
                    <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Siklus'}</span>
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
