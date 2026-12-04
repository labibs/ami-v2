'use client';

import React, { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import RecordSummary from '@/components/RecordSummary';
import Pagination from '@/components/Pagination';
import LoadingProgress from '@/components/LoadingProgress';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
  Pencil,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';
import { Audity, Kategori, Perencanaan, Siklus, User } from '@/types';

type StatusFilter = 'semua' | 'aktif' | 'nonaktif';
type PerencanaanForm = {
  siklus_id: string;
  audity_id: string;
  kategori_id: string[];
  auditor1: string;
  auditor2: string;
  desk_evaluasi: string;
  desk_evaluasi1: string;
  pelaksanaan: string;
  pelaksanaan1: string;
  active: 'Ya' | 'Tidak';
};

const emptyForm: PerencanaanForm = {
  siklus_id: '',
  audity_id: '',
  kategori_id: [],
  auditor1: '',
  auditor2: '',
  desk_evaluasi: '',
  desk_evaluasi1: '',
  pelaksanaan: '',
  pelaksanaan1: '',
  active: 'Ya',
};

export default function PerencanaanPage() {
  const [data, setData] = useState<Perencanaan[]>([]);
  const [auditeeList, setAuditeeList] = useState<Audity[]>([]);
  const [siklusList, setSiklusList] = useState<Siklus[]>([]);
  const [auditorList, setAuditorList] = useState<User[]>([]);
  const [modulList, setModulList] = useState<Kategori[]>([]);
  const defaultSiklusId = useDefaultSiklus();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<PerencanaanForm>(emptyForm);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      const cached = api.getCached<Perencanaan[]>('perencanaan');
      if (cached && mounted) setData(cached);
      setLoadProgress(0);

      try {
        let loaded = 0;
        const track = <T,>(request: Promise<T>) => request.finally(() => {
          loaded += 1;
          if (mounted) setLoadProgress(Math.round(loaded / 5 * 100));
        });
        const [perencanaan, auditee, siklus, users, modul] = await Promise.all([
          track(api.getPerencanaan()),
          track(api.getAuditee()),
          track(api.getSiklus()),
          track(api.getUsers()),
          track(api.getModulAmi()),
        ]);
        if (!mounted) return;
        setData(perencanaan);
        api.setCache('perencanaan', perencanaan);
        setAuditeeList(auditee.filter((item) => item.active === 'Ya'));
        setSiklusList(siklus);
        setAuditorList(users.filter((item) => item.active === 'Ya' && item.hak_akses === 'Auditor'));
        setModulList(modul.filter((item) => item.active === 'Ya'));
      } catch {
        if (mounted) setAlert({ type: 'error', message: 'Gagal memuat data perencanaan audit.' });
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadData();
    return () => { mounted = false; };
  }, []);

  const cycleData = useMemo(() => data.filter((item) => !defaultSiklusId || String(item.siklus_id) === defaultSiklusId), [data, defaultSiklusId]);

  const filteredData = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.filter((item) => {
      if (defaultSiklusId && String(item.siklus_id) !== defaultSiklusId) return false;
      const isActive = item.active === 'Ya';
      if (statusFilter === 'aktif' && !isActive) return false;
      if (statusFilter === 'nonaktif' && isActive) return false;
      if (!query) return true;

      const searchable = [
        item.audity?.name,
        item.siklus?.name,
        item.siklus?.tahun,
        item.ketua_auditor?.name,
        item.ketua_auditor?.ketua_grup,
        item.anggota_auditor?.name,
        item.anggota_auditor?.ketua_grup,
        item.tahun,
      ].filter(Boolean).join(' ').toLowerCase();

      return searchable.includes(query);
    });
  }, [data, search, statusFilter, defaultSiklusId]);

  const paginatedData = filteredData.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const getAuditeeName = (item: Perencanaan) =>
    item.audity?.name || auditeeList.find((auditee) => auditee.id === item.audity_id)?.name || `Auditee #${item.audity_id}`;

  const getAuditorName = (id?: number, relation?: User) => {
    const auditor = auditorList.find((item) => item.id === id);
    return relation?.name || relation?.ketua_grup || auditor?.name || auditor?.ketua_grup || (id ? `Auditor #${id}` : 'Belum ditentukan');
  };

  const formatDate = (value?: string) => {
    if (!value) return '-';
    const datePart = value.slice(0, 10);
    const [year, month, day] = datePart.split('-');
    return year && month && day ? `${day}/${month}/${year}` : value;
  };

  const persistData = (nextData: Perencanaan[]) => {
    setData(nextData);
    api.setCache('perencanaan', nextData);
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.siklus_id || !formData.audity_id || !formData.auditor1 || !formData.kategori_id.length) {
      setAlert({ type: 'error', message: 'Siklus, auditee, ketua auditor, dan minimal satu Modul AMI wajib dipilih.' });
      return;
    }

    setSaving(true);
    setAlert(null);
    const result = await api.createPerencanaan({
      siklus_id: Number(formData.siklus_id),
      audity_id: Number(formData.audity_id),
      kategori_id: formData.kategori_id.map(Number),
      auditor1: Number(formData.auditor1),
      ...(formData.auditor2 ? { auditor2: Number(formData.auditor2) } : {}),
      desk_evaluasi: formData.desk_evaluasi,
      desk_evaluasi1: formData.desk_evaluasi1,
      pelaksanaan: formData.pelaksanaan,
      pelaksanaan1: formData.pelaksanaan1,
      active: formData.active,
    });

    if (result.success && result.data) {
      const nextData = [result.data, ...data];
      persistData(nextData);
      setCurrentPage(1);
      setIsModalOpen(false);
      setFormData(emptyForm);
      setAlert({ type: 'success', message: result.message });
    } else {
      setAlert({ type: 'error', message: result.message });
    }
    setSaving(false);
  };

  const handleUpdate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (editingId === null || !formData.siklus_id || !formData.audity_id || !formData.auditor1 || !formData.kategori_id.length) {
      setAlert({ type: 'error', message: 'Siklus, auditee, ketua auditor, dan minimal satu Modul AMI wajib dipilih.' });
      return;
    }
    setSaving(true);
    setAlert(null);
    const result = await api.updatePerencanaan(editingId, {
      siklus_id: Number(formData.siklus_id), audity_id: Number(formData.audity_id),
      kategori_id: formData.kategori_id.map(Number), auditor1: Number(formData.auditor1),
      auditor2: formData.auditor2 ? Number(formData.auditor2) : null,
      desk_evaluasi: formData.desk_evaluasi || null, desk_evaluasi1: formData.desk_evaluasi1 || null,
      pelaksanaan: formData.pelaksanaan || null, pelaksanaan1: formData.pelaksanaan1 || null,
      active: formData.active,
    });
    if (result.success && result.data) {
      persistData(data.map((row) => row.id === editingId ? result.data! : row));
      setIsModalOpen(false); setEditingId(null); setFormData(emptyForm);
      setAlert({ type: 'success', message: result.message });
    } else setAlert({ type: 'error', message: result.message });
    setSaving(false);
  };

  const handleToggleActive = async (item: Perencanaan) => {
    const nextStatus: 'Ya' | 'Tidak' = item.active === 'Ya' ? 'Tidak' : 'Ya';
    setActionLoadingId(item.id);
    const result = await api.togglePerencanaanActive(item.id, nextStatus);
    if (result.success) {
      const nextData = data.map((row) => row.id === item.id ? { ...row, ...(result.data || {}), active: nextStatus } : row);
      persistData(nextData);
      setAlert({ type: 'success', message: result.message });
    } else {
      setAlert({ type: 'error', message: result.message });
    }
    setActionLoadingId(null);
  };

  const handleDelete = async (item: Perencanaan) => {
    if (!window.confirm(`Hapus perencanaan untuk ${getAuditeeName(item)}?`)) return;
    setActionLoadingId(item.id);
    const result = await api.deletePerencanaan(item.id);
    if (result.success) {
      persistData(data.filter((row) => row.id !== item.id));
      setCurrentPage((page) => Math.min(page, Math.max(1, Math.ceil((filteredData.length - 1) / pageSize))));
      setAlert({ type: 'success', message: result.message });
    } else {
      setAlert({ type: 'error', message: result.message });
    }
    setActionLoadingId(null);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setFormData({
      ...emptyForm,
      siklus_id: siklusList.some((item) => String(item.id) === defaultSiklusId) ? defaultSiklusId : (siklusList.find((item) => item.active === 'Ya') ? String(siklusList.find((item) => item.active === 'Ya')!.id) : ''),
      audity_id: auditeeList[0] ? String(auditeeList[0].id) : '',
      auditor1: auditorList[0] ? String(auditorList[0].id) : '',
      auditor2: auditorList[1] ? String(auditorList[1].id) : '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: Perencanaan) => {
    const selected = Array.isArray(item.kategori_id) ? item.kategori_id.map(String)
      : typeof item.kategori_id === 'string' ? (() => { try { return JSON.parse(item.kategori_id as string).map(String); } catch { return []; } })() : [];
    setFormData({ ...emptyForm, siklus_id: String(item.siklus_id), audity_id: String(item.audity_id),
      auditor1: item.auditor1 ? String(item.auditor1) : '', auditor2: item.auditor2 ? String(item.auditor2) : '',
      kategori_id: selected, desk_evaluasi: item.desk_evaluasi || '', desk_evaluasi1: item.desk_evaluasi1 || '',
      pelaksanaan: item.pelaksanaan || '', pelaksanaan1: item.pelaksanaan1 || '', active: item.active });
    setEditingId(item.id); setIsModalOpen(true);
  };

  const updateForm = <K extends keyof PerencanaanForm>(key: K, value: PerencanaanForm[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                <CalendarCheck className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold text-slate-800">Perencanaan Audit Mutu Internal</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">Atur siklus, auditee, tim auditor, serta jadwal desk evaluasi dan visitasi.</p>
          </div>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Perencanaan</span>
          </button>
        </div>

        {alert && (
          <div className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-xs border ${alert.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
            <div className="flex items-center gap-2">
              {alert.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
              <span className="font-semibold">{alert.message}</span>
            </div>
            <button onClick={() => setAlert(null)} aria-label="Tutup notifikasi"><X className="w-4 h-4" /></button>
          </div>
        )}

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <input
              type="text"
              placeholder="Cari siklus, auditee, atau auditor..."
              value={search}
              onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="text-xs text-slate-500">Siklus: <strong className="text-slate-800">{data.find((item) => String(item.siklus_id) === defaultSiklusId)?.siklus?.name || `#${defaultSiklusId || '-'}`}</strong></span>
            <RecordSummary total={cycleData.length} active={cycleData.filter((item) => item.active === 'Ya').length} noun="Perencanaan" />
            {loading && <LoadingProgress progress={loadProgress} label="Memuat" />}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex justify-end px-4 py-3 border-b border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              Status
              <select
                value={statusFilter}
                onChange={(event) => { setStatusFilter(event.target.value as StatusFilter); setCurrentPage(1); }}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:border-emerald-500 focus:outline-none"
              >
                <option value="semua">Semua status</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </label>
          </div>
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full min-w-[1050px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">Siklus / Tahun</th>
                  <th className="py-3.5 px-4">Auditee</th>
                  <th className="py-3.5 px-4">Tim Auditor</th>
                  <th className="py-3.5 px-4">Jadwal Desk Evaluasi</th>
                  <th className="py-3.5 px-4">Jadwal Visitasi</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={8} className="py-12 text-center text-slate-400"><div className="flex flex-col items-center gap-2"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /><span>Memuat data perencanaan...</span></div></td></tr>
                ) : filteredData.length === 0 ? (
                  <tr><td colSpan={8} className="py-12 text-center text-slate-400"><p className="font-semibold text-slate-600">Tidak ada perencanaan audit</p><p className="text-[11px] mt-1">Ubah kata pencarian atau filter status, atau tambahkan perencanaan baru.</p></td></tr>
                ) : paginatedData.map((item, index) => (
                  <tr key={item.id} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4 text-center text-slate-400 font-medium">{(currentPage - 1) * pageSize + index + 1}</td>
                    <td className="py-3.5 px-4 text-slate-700"><div className="font-bold">{item.siklus?.name || `Siklus #${item.siklus_id}`}</div><div className="text-[11px] text-slate-500 mt-0.5">{item.siklus?.tahun || item.tahun || '-'}</div></td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{getAuditeeName(item)}</td>
                    <td className="py-3.5 px-4"><div className="font-semibold text-slate-800">Ketua: <span className="font-normal">{getAuditorName(item.auditor1, item.ketua_auditor)}</span></div><div className="text-[11px] text-slate-500 mt-0.5">Anggota: {getAuditorName(item.auditor2, item.anggota_auditor)}</div></td>
                    <td className="py-3.5 px-4 text-slate-600"><div>{formatDate(item.desk_evaluasi)}</div>{item.desk_evaluasi1 && <div className="text-[11px] text-slate-400 mt-0.5">s.d. {formatDate(item.desk_evaluasi1)}</div>}</td>
                    <td className="py-3.5 px-4 text-slate-600"><div>{formatDate(item.pelaksanaan)}</div>{item.pelaksanaan1 && <div className="text-[11px] text-slate-400 mt-0.5">s.d. {formatDate(item.pelaksanaan1)}</div>}</td>
                    <td className="py-3.5 px-4 text-center"><span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border ${item.active === 'Ya' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>{item.active === 'Ya' ? 'Aktif' : 'Nonaktif'}</span></td>
                    <td className="py-3.5 px-4"><div className="flex items-center justify-center gap-1.5">
                      <button onClick={() => openEditModal(item)} title="Edit perencanaan" className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(item)} disabled={actionLoadingId === item.id} title="Hapus perencanaan" className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div></td>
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

        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsModalOpen(false); }}>
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4 mb-5">
                <div><h3 className="text-base font-bold text-slate-800">{editingId ? 'Edit' : 'Tambah'} Perencanaan Audit</h3><p className="text-xs text-slate-500 mt-1">Pilih siklus, auditee, Modul AMI, tim auditor, dan rentang jadwal.</p></div>
                <button onClick={() => setIsModalOpen(false)} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100" aria-label="Tutup"><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={editingId ? handleUpdate : handleCreate} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Siklus AMI *</label><select required value={formData.siklus_id} onChange={(event) => updateForm('siklus_id', event.target.value)} className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"><option value="">Pilih siklus</option>{siklusList.map((item) => <option key={item.id} value={item.id}>{item.name || item.nama || `Siklus ${item.id}`} {item.tahun ? `(${item.tahun})` : ''}</option>)}</select></div>
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Auditee *</label><select required value={formData.audity_id} onChange={(event) => updateForm('audity_id', event.target.value)} className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"><option value="">Pilih auditee</option>{auditeeList.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Ketua Auditor *</label><select required value={formData.auditor1} onChange={(event) => updateForm('auditor1', event.target.value)} className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"><option value="">Pilih ketua auditor</option>{auditorList.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Auditor Anggota</label><select value={formData.auditor2} onChange={(event) => updateForm('auditor2', event.target.value)} className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"><option value="">Tidak ada anggota</option>{auditorList.filter((item) => String(item.id) !== formData.auditor1).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
                </div>
                <fieldset className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-100">
                  <legend className="px-1 text-xs font-bold text-slate-700">Modul AMI yang diaudit *</legend>
                  <div className="grid sm:grid-cols-2 gap-2">{modulList.map((modul) => <label key={modul.id} className="flex items-center gap-2 p-2 rounded-xl bg-white border border-slate-100 text-xs text-slate-700"><input type="checkbox" checked={formData.kategori_id.includes(String(modul.id))} onChange={(event) => updateForm('kategori_id', event.target.checked ? [...formData.kategori_id, String(modul.id)] : formData.kategori_id.filter((id) => id !== String(modul.id)))} className="accent-emerald-600" />{modul.name}</label>)}</div>
                  {!modulList.length && <p className="text-[11px] text-slate-500">Belum ada Modul AMI aktif.</p>}
                </fieldset>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                  <p className="text-xs font-bold text-slate-700">Jadwal Desk Evaluasi</p>
                  <div className="grid sm:grid-cols-2 gap-3"><div><label className="block text-[11px] font-medium text-slate-500 mb-1">Mulai</label><input type="date" value={formData.desk_evaluasi} onChange={(event) => updateForm('desk_evaluasi', event.target.value)} className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none" /></div><div><label className="block text-[11px] font-medium text-slate-500 mb-1">Selesai</label><input type="date" min={formData.desk_evaluasi || undefined} value={formData.desk_evaluasi1} onChange={(event) => updateForm('desk_evaluasi1', event.target.value)} className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none" /></div></div>
                  <p className="text-xs font-bold text-slate-700 pt-1">Jadwal Visitasi</p>
                  <div className="grid sm:grid-cols-2 gap-3"><div><label className="block text-[11px] font-medium text-slate-500 mb-1">Mulai</label><input type="date" value={formData.pelaksanaan} onChange={(event) => updateForm('pelaksanaan', event.target.value)} className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none" /></div><div><label className="block text-[11px] font-medium text-slate-500 mb-1">Selesai</label><input type="date" min={formData.pelaksanaan || undefined} value={formData.pelaksanaan1} onChange={(event) => updateForm('pelaksanaan1', event.target.value)} className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none" /></div></div>
                </div>
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">Status</label><select value={formData.active} onChange={(event) => updateForm('active', event.target.value as 'Ya' | 'Tidak')} className="w-full sm:w-1/2 px-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"><option value="Ya">Aktif</option><option value="Tidak">Nonaktif</option></select></div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
                  <button type="submit" disabled={saving || !siklusList.length || !auditeeList.length || !auditorList.length || !modulList.length} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md disabled:opacity-50">{saving && <Loader2 className="w-4 h-4 animate-spin" />}Simpan Perencanaan</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
