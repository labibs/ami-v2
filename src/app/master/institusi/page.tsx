'use client';

import React, { useEffect, useState, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { 
  Building2, 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  AlertCircle,
  Loader2,
  X
} from 'lucide-react';
import { api } from '@/lib/api';
import RecordDetailButton from '@/components/RecordDetailButton';
import { Fakultas } from '@/types';
import Pagination from '@/components/Pagination';

export default function InstitusiPage() {
  const [data, setData] = useState<Fakultas[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  // Modal State (Create / Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Fakultas | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    dekan: '',
    active: 'Ya',
  });

  // Alert State
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlert({ type, message });
    setTimeout(() => {
      setAlert(null);
    }, 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getInstitusi();
      setData(Array.isArray(res) ? res : []);
    } catch (e: any) {
      console.error('Error fetching fakultas:', e);
      setData([]);
      showAlert('error', 'Gagal memuat data dari server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Buka modal Tambah
  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({ name: '', description: '', dekan: '', active: 'Ya' });
    setIsModalOpen(true);
  };

  // Buka modal Edit
  const openEditModal = (item: Fakultas) => {
    setEditingItem(item);
    setFormData({
      name: item.name || '',
      description: item.description || '',
      dekan: item.dekan || '',
      active: item.active || 'Ya',
    });
    setIsModalOpen(true);
  };

  // Simpan Data (Create / Update via API)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showAlert('error', 'Nama Unit / Fakultas wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingItem) {
        // Update data via API
        const res = await api.updateInstitusi(editingItem.id, formData);
        if (res.success) {
          showAlert('success', res.message || 'Data unit berhasil diperbarui.');
          setData((prev) =>
            prev.map((item) =>
              item.id === editingItem.id ? { ...item, ...formData, ...(res.data || {}) } : item
            )
          );
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal memperbarui data.');
        }
      } else {
        // Create data baru via API
        const res = await api.createInstitusi(formData);
        if (res.success) {
          showAlert('success', res.message || 'Unit / Fakultas baru berhasil ditambahkan.');
          if (res.data) {
            setData((prev) => [res.data as Fakultas, ...prev]);
          } else {
            await loadData();
          }
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal menambahkan unit.');
        }
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle Status Aktif via API
  const handleToggleActive = async (id: number, currentActive?: string) => {
    setActionLoadingId(id);
    const nextStatus = currentActive === 'Ya' ? 'Tidak' : 'Ya';

    // Optimistic update
    setData((prev) =>
      prev.map((item) => (item.id === id ? { ...item, active: nextStatus } : item))
    );

    try {
      const res = await api.toggleInstitusiActive(id, nextStatus);
      if (res.success) {
        showAlert('success', `Status unit berhasil diubah menjadi ${nextStatus === 'Ya' ? 'Aktif' : 'Nonaktif'}.`);
      } else {
        // Rollback jika gagal
        setData((prev) =>
          prev.map((item) => (item.id === id ? { ...item, active: currentActive } : item))
        );
        showAlert('error', res.message || 'Gagal mengubah status unit.');
      }
    } catch (err: any) {
      setData((prev) =>
        prev.map((item) => (item.id === id ? { ...item, active: currentActive } : item))
      );
      showAlert('error', 'Terjadi kesalahan saat mengubah status.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Hapus Data via API
  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus unit "${name}"?`)) {
      return;
    }

    setActionLoadingId(id);
    try {
      const res = await api.deleteInstitusi(id);
      if (res.success) {
        setData((prev) => prev.filter((item) => item.id !== id));
        showAlert('success', res.message || `Unit "${name}" berhasil dihapus.`);
      } else {
        showAlert('error', res.message || 'Gagal menghapus unit.');
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan saat menghapus.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const safeData = Array.isArray(data) ? data : [];
  const searchFilteredData = safeData.filter((item) =>
    (item?.name || '').toLowerCase().includes(search.toLowerCase()) ||
    ((item?.dekan || '') && item.dekan.toLowerCase().includes(search.toLowerCase())) ||
    ((item?.description || '') && item.description.toLowerCase().includes(search.toLowerCase()))
  );
  const filteredData = searchFilteredData.filter((item) => {
    if (statusFilter === 'semua') return true;
    const isActive = (item?.active ?? 'Ya') === 'Ya';
    return statusFilter === 'aktif' ? isActive : !isActive;
  });
  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedData = filteredData.slice((safeCurrentPage - 1) * pageSize, safeCurrentPage * pageSize);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                <Building2 className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Master Data Unit & Fakultas</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Kelola data fakultas, lembaga, dan unit kerja auditee di lingkungan universitas.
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
              <span>Tambah Unit / Fakultas</span>
            </button>
          </div>
        </div>

        {/* Alert Notification */}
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

        {/* Search & Statistics Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <input
              type="text"
              placeholder="Cari nama unit, dekan, atau deskripsi..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span>Total: <strong className="text-slate-800">{safeData.length}</strong> Unit</span>
            <span className="text-slate-300">|</span>
            <span>Aktif: <strong className="text-emerald-600">{safeData.filter((i) => i.active === 'Ya').length}</strong></span>
            <span className="text-slate-300">|</span>
            <span>Nonaktif: <strong className="text-rose-600">{safeData.filter((i) => i.active !== 'Ya').length}</strong></span>
          </div>
        </div>

        {/* Table Data */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex justify-end px-4 py-3 border-b border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              Status
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value as 'semua' | 'aktif' | 'nonaktif'); setCurrentPage(1); }}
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
                  <th className="py-3.5 px-4">Nama Unit / Fakultas</th>
                  <th className="py-3.5 px-4">Pimpinan / Dekan</th>
                  <th className="py-3.5 px-4">Deskripsi / Singkatan</th>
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
                        <span>Memuat data unit / fakultas...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600">Tidak ada data unit / fakultas yang ditemukan</p>
                      <p className="text-[11px] mt-1 text-slate-400">
                        {search ? `Tidak ada hasil untuk kata kunci "${search}"` : 'Silakan klik tombol "Tambah Unit / Fakultas" di atas'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 text-center text-slate-400 font-medium">{(safeCurrentPage - 1) * pageSize + idx + 1}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-800">
                        <div className="flex items-center gap-2">
                          <span>{item.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{item.dekan || '-'}</td>
                      <td className="py-3.5 px-4 text-slate-500">{item.description || '-'}</td>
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
                          <RecordDetailButton item={item} title="Unit / Fakultas" />
                          <button
                            onClick={() => openEditModal(item)}
                            title="Edit Unit"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            disabled={actionLoadingId === item.id}
                            onClick={() => handleDelete(item.id, item.name)}
                            title="Hapus Unit"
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
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={safeCurrentPage} totalItems={filteredData.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} />
        </div>

        {/* Modal Tambah / Edit */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-800">
                  {editingItem ? 'Edit Unit / Fakultas' : 'Tambah Unit / Fakultas Baru'}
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
                    Nama Unit / Fakultas <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: Fakultas Tarbiyah"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pimpinan / Dekan
                  </label>
                  <input
                    type="text"
                    value={formData.dekan}
                    onChange={(e) => setFormData({ ...formData, dekan: e.target.value })}
                    placeholder="Nama pimpinan unit..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Deskripsi / Singkatan
                  </label>
                  <textarea
                    rows={2}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Contoh: TARBIYAH UNUGHA"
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
                    <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Unit'}</span>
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

