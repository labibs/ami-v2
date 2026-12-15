'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import RecordSummary from '@/components/RecordSummary';
import Pagination from '@/components/Pagination';
import {
  CheckSquare,
  Plus,
  Search,
  FileUp,
  Download,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertCircle,
  Loader2,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { api } from '@/lib/api';
import RecordDetailButton from '@/components/RecordDetailButton';
import { Indikator, Standar } from '@/types';

export default function InstrumenPage() {
  const [data, setData] = useState<Indikator[]>([]);
  const [standarList, setStandarList] = useState<Standar[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [filterStandar, setFilterStandar] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  // Modal Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Indikator | null>(null);
  const [formData, setFormData] = useState({
    kode: '',
    standard_id: '',
    indikator: '',
    rujukan_paps: '',
    rujukan_papt: '',
    dokumen: '',
    audity: '',
    pemangku_kepentingan: '',
    active: 'Ya',
  });

  // Modal Import Excel
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Alert
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4500);
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [instrumenRes, standarRes] = await Promise.all([
        api.getInstrumen(),
        api.getStandar(),
      ]);
      setData(Array.isArray(instrumenRes) ? instrumenRes : []);
      setStandarList(Array.isArray(standarRes) ? standarRes : []);
    } catch {
      if (!silent) {
        setData([]);
        showAlert('error', 'Gagal memuat data instrumen dari server.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cachedInstrumen = api.getCached<Indikator[]>('instrumen');
    const cachedStandar = api.getCached<Standar[]>('standar');
    if (cachedInstrumen && cachedInstrumen.length > 0) {
      setData(cachedInstrumen);
      if (cachedStandar) setStandarList(cachedStandar);
      setLoading(false);
      loadData(true);
    } else {
      loadData(false);
    }
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, filterStandar]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      kode: '',
      standard_id: standarList[0]?.id ? String(standarList[0].id) : '',
      indikator: '',
      rujukan_paps: '',
      rujukan_papt: '',
      dokumen: '',
      audity: '',
      pemangku_kepentingan: '',
      active: 'Ya',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: Indikator) => {
    setEditingItem(item);
    setFormData({
      kode: item.kode || '',
      standard_id: String(item.standard_id || item.standar_id || ''),
      indikator: item.indikator || item.nama || '',
      rujukan_paps: item.rujukan_paps || '',
      rujukan_papt: item.rujukan_papt || '',
      dokumen: item.dokumen || '',
      audity: item.audity || '',
      pemangku_kepentingan: item.pemangku_kepentingan || '',
      active: item.active || 'Ya',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.kode.trim() || !formData.indikator.trim() || !formData.standard_id) {
      showAlert('error', 'Standar Mutu, Kode, dan Butir Instrumen wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        standard_id: Number(formData.standard_id),
      };

      if (editingItem) {
        const res = await api.updateInstrumen(editingItem.id, payload);
        if (res.success) {
          showAlert('success', res.message || 'Instrumen berhasil diperbarui.');
          if (res.data) {
            setData((prev) => prev.map((i) => (i.id === editingItem.id ? (res.data as Indikator) : i)));
          } else {
            await loadData();
          }
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal memperbarui instrumen.');
        }
      } else {
        const res = await api.createInstrumen(payload);
        if (res.success) {
          showAlert('success', res.message || 'Instrumen baru berhasil ditambahkan.');
          if (res.data) {
            setData((prev) => [res.data as Indikator, ...prev]);
          } else {
            await loadData();
          }
          setIsModalOpen(false);
        } else {
          showAlert('error', res.message || 'Gagal menambahkan instrumen.');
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
      const res = await api.toggleInstrumenActive(id, nextStatus);
      if (res.success) {
        showAlert('success', `Status instrumen diubah menjadi ${nextStatus === 'Ya' ? 'Aktif' : 'Nonaktif'}.`);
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

  const handleDelete = async (id: number, kode: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus instrumen "${kode}"?`)) return;

    setActionLoadingId(id);
    try {
      const res = await api.deleteInstrumen(id);
      if (res.success) {
        setData((prev) => prev.filter((item) => item.id !== id));
        showAlert('success', res.message || `Instrumen "${kode}" berhasil dihapus.`);
      } else {
        showAlert('error', res.message || 'Gagal menghapus instrumen.');
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Terjadi kesalahan saat menghapus.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDownloadTemplate = async () => {
    setImportError(null);
    const res = await api.downloadInstrumenTemplate();
    if (!res.success) {
      setImportError(res.message || 'Gagal mengunduh template Excel.');
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    if (!selectedFile) {
      setImportError('Pilih file Excel atau CSV terlebih dahulu.');
      return;
    }

    setIsImporting(true);
    try {
      const res = await api.importInstrumen(selectedFile);
      if (res.success) {
        showAlert('success', res.message || 'Import instrumen berhasil!');
        setIsImportModalOpen(false);
        setSelectedFile(null);
        setImportError(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        await loadData(false);
      } else {
        setImportError(res.message || 'Gagal mengimport data instrumen.');
      }
    } catch (err: any) {
      setImportError(err.message || 'Terjadi kesalahan saat import.');
    } finally {
      setIsImporting(false);
    }
  };

  const safeData = Array.isArray(data) ? data : [];
  const searchFilteredData = safeData.filter((item) => {
    if (filterStandar && String(item.standard_id) !== filterStandar) return false;
    const q = search.toLowerCase();
    if (!q) return true;
    return (
      (item.kode || '').toLowerCase().includes(q) ||
      (item.indikator || item.nama || '').toLowerCase().includes(q) ||
      (item.dokumen || '').toLowerCase().includes(q) ||
      (item.audity || '').toLowerCase().includes(q) ||
      (item.standar?.name || '').toLowerCase().includes(q)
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
                <CheckSquare className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Persiapan Instrumen AMI</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Daftar butir instrumen audit, dokumen pendukung, auditee, dan rujukan standar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => loadData()}
              disabled={loading}
              title="Refresh data"
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-all shadow-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
            </button>

            <button
              onClick={() => {
                setImportError(null);
                setIsImportModalOpen(true);
              }}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs border border-slate-200 shadow-sm transition-all"
            >
              <FileUp className="w-4 h-4 text-emerald-600" />
              <span>Import Excel</span>
            </button>

            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Instrumen</span>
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
                placeholder="Cari kode, instrumen, dokumen, auditee..."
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
          </div>

          <RecordSummary total={safeData.length} active={safeData.filter((item) => item.active === 'Ya').length} noun="Instrumen" />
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
                  <th className="py-3.5 px-4 w-24">Kode</th>
                  <th className="py-3.5 px-4 w-48">Standar</th>
                  <th className="py-3.5 px-4">Butir Instrumen / Indikator</th>
                  <th className="py-3.5 px-4 w-44">Dokumen & Auditee</th>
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
                        <span>Memuat data instrumen AMI...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600">Tidak ada data instrumen yang ditemukan</p>
                      <p className="text-[11px] mt-1 text-slate-400">
                        {search || filterStandar ? 'Coba ubah filter atau kata kunci pencarian' : 'Silakan tambah instrumen atau import Excel'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors align-top">
                      <td className="py-3.5 px-4 text-center text-slate-400 font-medium">
                        {(currentPage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-1 rounded-md font-mono font-bold text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 inline-block">
                          {item.kode?.trim() || '-'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <span className="font-semibold text-slate-700 block">
                          {item.standar?.kode ? `${item.standar.kode} - ` : ''}
                          {item.standar?.name || `Standar #${item.standard_id}`}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-800 leading-relaxed">
                        {item.indikator || item.nama || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-slate-500 space-y-1">
                        {item.dokumen && (
                          <div>
                            <span className="font-semibold text-slate-600">Dok:</span> {item.dokumen}
                          </div>
                        )}
                        {item.audity && (
                          <div>
                            <span className="font-semibold text-slate-600">Auditee:</span> {item.audity}
                          </div>
                        )}
                        {!item.dokumen && !item.audity && <span>-</span>}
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
                          <RecordDetailButton item={item} title="Instrumen" />
                          <button
                            onClick={() => openEditModal(item)}
                            title="Edit Instrumen"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            disabled={actionLoadingId === item.id}
                            onClick={() => handleDelete(item.id, item.kode)}
                            title="Hapus Instrumen"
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
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-800">
                  {editingItem ? 'Edit Instrumen AMI' : 'Tambah Instrumen AMI Baru'}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Standar Mutu <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={formData.standard_id}
                      onChange={(e) => setFormData({ ...formData, standard_id: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="">-- Pilih Standar --</option>
                      {standarList.map((s) => (
                        <option key={s.id} value={String(s.id)}>
                          {s.kode ? `${s.kode} - ` : ''}{s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kode Instrumen <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.kode}
                      onChange={(e) => setFormData({ ...formData, kode: e.target.value })}
                      placeholder="Contoh: A. 1"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Butir Pertanyaan / Indikator <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={formData.indikator}
                    onChange={(e) => setFormData({ ...formData, indikator: e.target.value })}
                    placeholder="Rumusan indikator atau pertanyaan audit..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dokumen Pendukung
                  </label>
                  <input
                    type="text"
                    value={formData.dokumen}
                    onChange={(e) => setFormData({ ...formData, dokumen: e.target.value })}
                    placeholder="Contoh: RPJP UNUGHA, Laporan Monev"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Rujukan PAPS
                    </label>
                    <input
                      type="text"
                      value={formData.rujukan_paps}
                      onChange={(e) => setFormData({ ...formData, rujukan_paps: e.target.value })}
                      placeholder="Opsional"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Rujukan PAPT
                    </label>
                    <input
                      type="text"
                      value={formData.rujukan_papt}
                      onChange={(e) => setFormData({ ...formData, rujukan_papt: e.target.value })}
                      placeholder="Opsional"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Auditee
                    </label>
                    <input
                      type="text"
                      value={formData.audity}
                      onChange={(e) => setFormData({ ...formData, audity: e.target.value })}
                      placeholder="Contoh: REKTORAT - LPM"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pemangku Kepentingan
                    </label>
                    <input
                      type="text"
                      value={formData.pemangku_kepentingan}
                      onChange={(e) => setFormData({ ...formData, pemangku_kepentingan: e.target.value })}
                      placeholder="Opsional"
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
                    <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Instrumen'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Import Excel / CSV */}
        {isImportModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  <h3 className="text-base font-bold text-slate-800">Import Instrumen dari Excel / CSV</h3>
                </div>
                <button
                  onClick={() => setIsImportModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleImportSubmit} className="space-y-4">
                {importError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span className="font-medium">{importError}</span>
                  </div>
                )}

                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-800 space-y-2">
                  <p className="font-semibold">Panduan Format Kolom Import:</p>
                  <p className="text-[11px] leading-relaxed">
                    Baris pertama dianggap header. Urutan kolom: <br />
                    <code className="bg-white px-1.5 py-0.5 rounded text-[10px] font-mono">
                      kode | standard_id | indikator | rujukan_paps | rujukan_papt | dokumen | audity | pemangku_kepentingan | active
                    </code>
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 hover:underline pt-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Template Excel (.xlsx)</span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Pilih File (.xlsx, .xls, .csv) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    required
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 border border-slate-200 rounded-xl p-1.5 bg-slate-50"
                  />
                  {selectedFile && (
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      File terpilih: <strong>{selectedFile.name}</strong> ({(selectedFile.size / 1024).toFixed(1)} KB)
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsImportModalOpen(false)}
                    disabled={isImporting}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isImporting || !selectedFile}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
                  >
                    {isImporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isImporting ? 'Mengimport...' : 'Upload & Import'}</span>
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
