'use client';

import React, { useEffect, useState, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import {
  Users,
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
import { Audity } from '@/types';
import Pagination from '@/components/Pagination';

export default function AuditeeePage() {
  const [data, setData] = useState<Audity[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Audity | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    inisial: '',
    deskripsi: '',
    institusi_id: '',
    kategori_id: '',
    active: 'Ya',
  });

  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAuditee();
      setData(Array.isArray(res) ? res : []);
    } catch (e: any) {
      setData([]);
      showAlert('error', 'Gagal memuat data auditee dari server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({ name: '', inisial: '', deskripsi: '', institusi_id: '', kategori_id: '', active: 'Ya' });
    setIsModalOpen(true);
  };

  const openEditModal = (item: Audity) => {
    setEditingItem(item);
    setFormData({
      name: item.name || '',
      inisial: item.inisial || '',
      deskripsi: item.deskripsi || '',
      institusi_id: item.institusi_id ? String(item.institusi_id) : '',
      kategori_id: item.kategori_id ? String(item.kategori_id) : '',
      active: item.active || 'Ya',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) { showAlert('error', 'Nama Auditee wajib diisi.'); return; }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        institusi_id: formData.institusi_id ? Number(formData.institusi_id) : null,
        kategori_id: formData.kategori_id ? Number(formData.kategori_id) : null,
      };

      if (editingItem) {
        const res = await api.updateAuditee(editingItem.id, payload);
        if (res.success) {
          showAlert('success', res.message || 'Auditee berhasil diperbarui.');
          setData(prev => prev.map(i => i.id === editingItem.id ? { ...i, ...payload, ...(res.data || {}) } : i));
          setIsModalOpen(false);
        } else { showAlert('error', res.message || 'Gagal memperbarui auditee.'); }
      } else {
        const res = await api.createAuditee(payload);
        if (res.success) {
          showAlert('success', res.message || 'Auditee berhasil ditambahkan.');
          if (res.data) setData(prev => [res.data as Audity, ...prev]);
          else await loadData();
          setIsModalOpen(false);
        } else { showAlert('error', res.message || 'Gagal menambahkan auditee.'); }
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan sistem.');
    } finally { setIsSubmitting(false); }
  };

  const handleToggleActive = async (id: number, currentActive?: string) => {
    setActionLoadingId(id);
    const nextStatus = currentActive === 'Ya' ? 'Tidak' : 'Ya';
    setData(prev => prev.map(i => i.id === id ? { ...i, active: nextStatus } : i));
    try {
      const res = await api.toggleAuditeeActive(id, nextStatus);
      if (res.success) {
        showAlert('success', `Status diubah menjadi ${nextStatus === 'Ya' ? 'Aktif' : 'Nonaktif'}.`);
      } else {
        setData(prev => prev.map(i => i.id === id ? { ...i, active: currentActive } : i));
        showAlert('error', res.message || 'Gagal mengubah status.');
      }
    } catch {
      setData(prev => prev.map(i => i.id === id ? { ...i, active: currentActive } : i));
      showAlert('error', 'Terjadi kesalahan saat mengubah status.');
    } finally { setActionLoadingId(null); }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Hapus auditee "${name}"?`)) return;
    setActionLoadingId(id);
    try {
      const res = await api.deleteAuditee(id);
      if (res.success) {
        setData(prev => prev.filter(i => i.id !== id));
        showAlert('success', res.message || `Auditee "${name}" berhasil dihapus.`);
      } else { showAlert('error', res.message || 'Gagal menghapus.'); }
    } catch (err: any) { showAlert('error', err.message); }
    finally { setActionLoadingId(null); }
  };

  const safeData = Array.isArray(data) ? data : [];
  const searchFilteredData = safeData.filter(i =>
    (i?.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (i?.inisial || '').toLowerCase().includes(search.toLowerCase()) ||
    (i?.deskripsi || '').toLowerCase().includes(search.toLowerCase())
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
              <span className="p-2 bg-indigo-50 text-indigo-700 rounded-xl">
                <Users className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Master Data Auditee</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Daftar unit / program studi yang menjadi objek audit mutu internal.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => loadData()} disabled={loading} title="Refresh"
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shadow-sm">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
            </button>
            <button onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 transition-all">
              <Plus className="w-4 h-4" /><span>Tambah Auditee</span>
            </button>
          </div>
        </div>

        {/* Alert */}
        {alert && (
          <div className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-xs border ${
            alert.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}>
            <div className="flex items-center gap-2">
              {alert.type === 'success'
                ? <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                : <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />}
              <span className="font-semibold">{alert.message}</span>
            </div>
            <button onClick={() => setAlert(null)}><X className="w-4 h-4 text-slate-400" /></button>
          </div>
        )}

        {/* Search & Stats */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <input type="text" placeholder="Cari nama, inisial, atau deskripsi..."
              value={search} onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none" />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span>Total: <strong className="text-slate-800">{safeData.length}</strong></span>
            <span className="text-slate-300">|</span>
            <span>Aktif: <strong className="text-emerald-600">{safeData.filter(i => i.active === 'Ya').length}</strong></span>
            <span className="text-slate-300">|</span>
            <span>Nonaktif: <strong className="text-rose-600">{safeData.filter(i => i.active !== 'Ya').length}</strong></span>
          </div>
        </div>

        {/* Table */}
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
                  <th className="py-3.5 px-4">Nama Auditee</th>
                  <th className="py-3.5 px-4">Inisial</th>
                  <th className="py-3.5 px-4">Deskripsi</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                      <span>Memuat data auditee...</span>
                    </div>
                  </td></tr>
                ) : filteredData.length === 0 ? (
                  <tr><td colSpan={6} className="py-12 text-center text-slate-400">
                    <p className="font-semibold text-slate-600">Tidak ada data auditee</p>
                    <p className="text-[11px] mt-1">
                      {search ? `Tidak ada hasil untuk "${search}"` : 'Klik "Tambah Auditee" untuk menambahkan.'}
                    </p>
                  </td></tr>
                ) : paginatedData.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 text-center text-slate-400 font-medium">{(safeCurrentPage - 1) * pageSize + idx + 1}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-800">{item.name}</td>
                    <td className="py-3.5 px-4">
                      {item.inisial
                        ? <span className="inline-flex px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[10px]">{item.inisial}</span>
                        : <span className="text-slate-400">-</span>}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">{item.deskripsi || '-'}</td>
                    <td className="py-3.5 px-4 text-center">
                      <button disabled={actionLoadingId === item.id}
                        onClick={() => handleToggleActive(item.id, item.active)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                          item.active === 'Ya'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                        }`}>
                        {actionLoadingId === item.id
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : item.active === 'Ya'
                            ? <><CheckCircle2 className="w-3 h-3" /><span>Aktif</span></>
                            : <><XCircle className="w-3 h-3" /><span>Nonaktif</span></>}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <RecordDetailButton item={item} title="Auditee" />
                        <button onClick={() => openEditModal(item)} title="Edit"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button disabled={actionLoadingId === item.id}
                          onClick={() => handleDelete(item.id, item.name)} title="Hapus"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">
                          {actionLoadingId === item.id
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={safeCurrentPage} totalItems={filteredData.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} />
        </div>

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-800">
                  {editingItem ? 'Edit Auditee' : 'Tambah Auditee Baru'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Auditee <span className="text-rose-500">*</span>
                  </label>
                  <input type="text" required value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: Prodi Teknik Informatika"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Inisial / Kode</label>
                  <input type="text" value={formData.inisial}
                    onChange={e => setFormData({ ...formData, inisial: e.target.value })}
                    placeholder="Contoh: IF, SI, PGMI"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi</label>
                  <textarea rows={2} value={formData.deskripsi}
                    onChange={e => setFormData({ ...formData, deskripsi: e.target.value })}
                    placeholder="Deskripsi singkat auditee"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Keaktifan</label>
                  <select value={formData.active} onChange={e => setFormData({ ...formData, active: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none">
                    <option value="Ya">Aktif (Ya)</option>
                    <option value="Tidak">Nonaktif (Tidak)</option>
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button type="button" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">
                    Batal
                  </button>
                  <button type="submit" disabled={isSubmitting}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md disabled:opacity-50">
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Auditee'}</span>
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

