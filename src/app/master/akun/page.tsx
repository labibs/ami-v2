'use client';

import React, { useEffect, useState, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Pagination from '@/components/Pagination';
import {
  KeyRound,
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
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '@/lib/api';
import RecordDetailButton from '@/components/RecordDetailButton';
import { User } from '@/types';

export default function AkunPage() {
  const [data, setData] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [originalPassword, setOriginalPassword] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    hak_akses: 'Auditor',
    nidn: '',
    jabatan: '',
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
      const res = await api.getUsers();
      setData(Array.isArray(res) ? res : []);
      if (!Array.isArray(res) || res.length === 0) {
        console.warn('[Akun] Data kosong atau format tidak sesuai');
      }
    } catch (err: any) {
      if (!silent) {
        setData([]);
        showAlert('error', 'Gagal memuat data akun pengguna: ' + (err?.message || 'Periksa koneksi ke server.'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = api.getCached<User[]>('users');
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
    setOriginalPassword('');
    setFormData({ name: '', email: '', password: '', hak_akses: 'Auditor', nidn: '', jabatan: '', active: 'Ya' });
    setShowPassword(false);
    setIsModalOpen(true);
  };

  const openEditModal = async (item: User) => {
    setEditingItem(item);
    setOriginalPassword('');
    setFormData({
      name: item.name || '',
      email: item.email || '',
      password: '',
      hak_akses: item.hak_akses || 'Auditor',
      nidn: (item as any).nidn || '',
      jabatan: (item as any).jabatan || '',
      active: item.active || 'Ya',
    });
    setShowPassword(false);
    setIsModalOpen(true);
    const detail = await api.getUser(item.id);
    if (detail.success && detail.data) {
      const existingPassword = detail.data.pw || '';
      setOriginalPassword(existingPassword);
      setFormData((current) => ({ ...current, password: existingPassword }));
    } else {
      showAlert('error', detail.message || 'Gagal memuat password akun.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) { showAlert('error', 'Nama pengguna wajib diisi.'); return; }
    if (!editingItem && !formData.password) { showAlert('error', 'Password wajib diisi untuk pengguna baru.'); return; }

    setIsSubmitting(true);
    try {
      const payload: any = { ...formData };
      if (!payload.password || (editingItem && payload.password === originalPassword)) delete payload.password;

      if (editingItem) {
        const res = await api.updateUser(editingItem.id, payload);
        if (res.success) {
          showAlert('success', res.message || 'Akun berhasil diperbarui.');
          setData(prev => prev.map(i => i.id === editingItem.id ? { ...i, ...payload, ...(res.data || {}) } : i));
          setIsModalOpen(false);
        } else { showAlert('error', res.message || 'Gagal memperbarui akun.'); }
      } else {
        const res = await api.createUser(payload);
        if (res.success) {
          showAlert('success', res.message || 'Akun berhasil ditambahkan.');
          if (res.data) setData(prev => [res.data as User, ...prev]);
          else await loadData();
          setIsModalOpen(false);
        } else { showAlert('error', res.message || 'Gagal menambahkan akun.'); }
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
      const res = await api.toggleUserActive(id, nextStatus);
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
    if (!confirm(`Hapus akun "${name}"?`)) return;
    setActionLoadingId(id);
    try {
      const res = await api.deleteUser(id);
      if (res.success) {
        setData(prev => prev.filter(i => i.id !== id));
        showAlert('success', `Akun "${name}" berhasil dihapus.`);
      } else { showAlert('error', res.message || 'Gagal menghapus.'); }
    } catch (err: any) { showAlert('error', err.message); }
    finally { setActionLoadingId(null); }
  };

  const HAK_AKSES_OPTIONS = ['Admin', 'Auditor', 'Auditee'];
  const HAK_AKSES_COLOR: Record<string, string> = {
    Admin: 'bg-rose-50 text-rose-700 border-rose-200',
    Auditor: 'bg-blue-50 text-blue-700 border-blue-200',
    Auditee: 'bg-amber-50 text-amber-700 border-amber-200',
  };

  const safeData = Array.isArray(data) ? data : [];
  const searchFilteredData = safeData.filter(i =>
    (i?.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (i?.email || '').toLowerCase().includes(search.toLowerCase()) ||
    (i?.hak_akses || '').toLowerCase().includes(search.toLowerCase())
  );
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
              <span className="p-2 bg-rose-50 text-rose-700 rounded-xl">
                <KeyRound className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Master Data Akun Pengguna</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Kelola akun pengguna sistem AMI: Admin, Auditor, dan Auditee.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => loadData()} disabled={loading} title="Refresh"
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shadow-sm">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-rose-600' : ''}`} />
            </button>
            <button onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/20 transition-all">
              <Plus className="w-4 h-4" /><span>Tambah Pengguna</span>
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
            <input type="text" placeholder="Cari nama, email, atau hak akses..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-none" />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
          <div className="grid w-full grid-cols-3 divide-x divide-slate-200 text-center text-[10px] text-slate-500 sm:flex sm:w-auto sm:items-center sm:gap-4 sm:divide-x-0 sm:text-xs">
            <span className="whitespace-nowrap px-1 sm:px-0">Total: <strong className="text-slate-800">{safeData.length}</strong></span>
            <span className="whitespace-nowrap px-1 sm:px-0">Aktif: <strong className="text-emerald-600">{safeData.filter(i => i.active === 'Ya').length}</strong></span>
            <span className="whitespace-nowrap px-1 sm:px-0">Nonaktif: <strong className="text-rose-600">{safeData.filter(i => i.active !== 'Ya').length}</strong></span>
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
                  <th className="py-3.5 px-4">Nama Pengguna</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4 text-center">Hak Akses</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-rose-600" />
                      <span>Memuat data pengguna...</span>
                    </div>
                  </td></tr>
                ) : filteredData.length === 0 ? (
                  <tr><td colSpan={6} className="py-12 text-center text-slate-400">
                    <p className="font-semibold text-slate-600">Tidak ada data pengguna</p>
                    <p className="text-[11px] mt-1">
                      {search ? `Tidak ada hasil untuk "${search}"` : 'Klik "Tambah Pengguna" untuk menambahkan.'}
                    </p>
                  </td></tr>
                ) : paginatedData.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 text-center text-slate-400 font-medium">
                      {(currentPage - 1) * pageSize + idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800">{item.name}</td>
                    <td className="py-3.5 px-4 text-slate-500">{item.email}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        HAK_AKSES_COLOR[item.hak_akses || ''] || 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}>
                        {item.hak_akses || '-'}
                      </span>
                    </td>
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
                        <RecordDetailButton item={item} title="Akun Pengguna" />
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
          <Pagination
            currentPage={currentPage}
            totalItems={filteredData.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </div>

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-800">
                  {editingItem ? 'Edit Akun Pengguna' : 'Tambah Akun Pengguna Baru'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap <span className="text-rose-500">*</span>
                  </label>
                  <input type="text" required value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: Dr. Ahmad Sudrajat, M.Kom"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <input type="email" required value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    placeholder="contoh@unugha.ac.id"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password {!editingItem && <span className="text-rose-500">*</span>}
                    {editingItem && <span className="text-slate-400 font-normal">(kosongkan jika tidak diubah)</span>}
                  </label>
                  <div className="relative">
                    <input type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={e => setFormData({ ...formData, password: e.target.value })}
                      placeholder={editingItem ? '••••••••' : 'Minimal 6 karakter'}
                      className="w-full px-3 py-2 pr-9 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-none" />
                    <button type="button" onClick={() => setShowPassword(p => !p)}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hak Akses</label>
                  <select value={formData.hak_akses} onChange={e => setFormData({ ...formData, hak_akses: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-none">
                    {HAK_AKSES_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIDN / NIP</label>
                  <input type="text" value={formData.nidn}
                    onChange={e => setFormData({ ...formData, nidn: e.target.value })}
                    placeholder="Nomor Induk Dosen Nasional"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan</label>
                  <input type="text" value={formData.jabatan}
                    onChange={e => setFormData({ ...formData, jabatan: e.target.value })}
                    placeholder="Contoh: Ketua Prodi, Dekan"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select value={formData.active} onChange={e => setFormData({ ...formData, active: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-none">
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
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md disabled:opacity-50">
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Akun'}</span>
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
