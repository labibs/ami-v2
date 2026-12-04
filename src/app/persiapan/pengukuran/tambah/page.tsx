'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import {
  ArrowLeft,
  Plus,
  Minus,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Modul, Kategori, Standar } from '@/types';

export default function TambahPengukuranPage() {
  const router = useRouter();
  const [modulList, setModulList] = useState<Modul[]>([]);
  const [modulAmiList, setModulAmiList] = useState<Kategori[]>([]);
  const [standarList, setStandarList] = useState<Standar[]>([]);
  const [existingModulIds, setExistingModulIds] = useState<Set<number>>(new Set());

  const [filterKategori, setFilterKategori] = useState<string>('');
  const [filterStandar, setFilterStandar] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Map modul_id -> array of string inputs
  const [inputsByModul, setInputsByModul] = useState<Record<number, string[]>>({});

  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [modulRes, kategoriRes, standarRes, groupedRes] = await Promise.all([
        api.getModul(),
        api.getModulAmi(),
        api.getStandar(),
        api.getPengukuranGrouped(),
      ]);
      const moduls = Array.isArray(modulRes) ? modulRes : [];
      setModulList(moduls);
      setModulAmiList(Array.isArray(kategoriRes) ? kategoriRes : []);
      setStandarList(Array.isArray(standarRes) ? standarRes : []);

      const used = new Set<number>();
      (Array.isArray(groupedRes) ? groupedRes : []).forEach((g) => {
        if (g.pengukurans && g.pengukurans.length > 0) {
          used.add(g.modul_id);
        }
      });
      setExistingModulIds(used);
    } catch {
      showAlert('error', 'Gagal memuat daftar instrumen.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Hanya Aspek Penilaian (tabel modul) yang BELUM memiliki pengukuran
  const availableModuls = useMemo(() => {
    return modulList.filter((m) => !existingModulIds.has(m.id));
  }, [modulList, existingModulIds]);

  // Hitung jumlah instrumen belum ada pengukuran per Modul AMI
  const countByKategori = useMemo(() => {
    const counts: Record<number, number> = {};
    availableModuls.forEach((m) => {
      counts[m.kategori_id] = (counts[m.kategori_id] || 0) + 1;
    });
    return counts;
  }, [availableModuls]);

  // Daftar standar diambil dari Aspek Penilaian yang belum memiliki pengukuran (mengikuti Modul AMI jika dipilih)
  const availableStandarList = useMemo(() => {
    const map = new Map<number, Standar>();
    availableModuls.forEach((m) => {
      if (filterKategori && String(m.kategori_id) !== filterKategori) return;
      const st = m.indikator?.standar;
      if (st && st.id) {
        map.set(st.id, st);
      } else if (m.indikator?.standard_id) {
        const found = standarList.find((s) => s.id === m.indikator?.standard_id);
        if (found) map.set(found.id, found);
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      (a.kode || a.name || '').localeCompare(b.kode || b.name || '')
    );
  }, [availableModuls, filterKategori, standarList]);

  const handleKategoriChange = (val: string) => {
    setFilterKategori(val);
    setFilterStandar('');
  };

  const filteredModuls = useMemo(() => {
    const q = search.toLowerCase();
    return availableModuls.filter((m) => {
      const isActive = (m.active ?? 'Ya') === 'Ya';
      if (statusFilter === 'aktif' && !isActive) return false;
      if (statusFilter === 'nonaktif' && isActive) return false;
      if (filterKategori && String(m.kategori_id) !== filterKategori) return false;
      if (filterStandar && String(m.indikator?.standard_id) !== filterStandar) return false;
      if (!q) return true;
      return (
        (m.indikator?.kode || '').toLowerCase().includes(q) ||
        (m.indikator?.indikator || '').toLowerCase().includes(q) ||
        (m.indikator?.standar?.name || '').toLowerCase().includes(q) ||
        (m.kategori?.name || '').toLowerCase().includes(q)
      );
    });
  }, [availableModuls, filterKategori, filterStandar, search, statusFilter]);

  const getLines = (modulId: number): string[] => {
    return inputsByModul[modulId] && inputsByModul[modulId].length > 0
      ? inputsByModul[modulId]
      : [''];
  };

  const updateLine = (modulId: number, index: number, value: string) => {
    setInputsByModul((prev) => {
      const current = prev[modulId] && prev[modulId].length > 0 ? [...prev[modulId]] : [''];
      current[index] = value;
      return { ...prev, [modulId]: current };
    });
  };

  const addLine = (modulId: number) => {
    setInputsByModul((prev) => {
      const current = prev[modulId] && prev[modulId].length > 0 ? [...prev[modulId]] : [''];
      const nextNum = current.length;
      return { ...prev, [modulId]: [...current, `${nextNum}. `] };
    });
  };

  const removeLine = (modulId: number, index: number) => {
    setInputsByModul((prev) => {
      const current = prev[modulId] && prev[modulId].length > 0 ? [...prev[modulId]] : [''];
      const next = current.filter((_, idx) => idx !== index);
      return { ...prev, [modulId]: next.length > 0 ? next : [''] };
    });
  };

  const handleSaveAll = async () => {
    const entries: { modul_id: number; items: string[] }[] = [];
    Object.entries(inputsByModul).forEach(([modulIdStr, lines]) => {
      const validLines = lines.map((l) => l.trim()).filter((l) => l !== '');
      if (validLines.length > 0) {
        entries.push({ modul_id: Number(modulIdStr), items: validLines });
      }
    });

    if (entries.length === 0) {
      showAlert('error', 'Isi minimal satu pengukuran pada instrumen terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.savePengukuranBatch(entries);
      if (res.success) {
        showAlert('success', res.message);
        setTimeout(() => {
          router.push('/persiapan/pengukuran');
        }, 700);
      } else {
        showAlert('error', res.message);
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Gagal menyimpan pengukuran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-5">
        {/* Top Action & Filter Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-3">
          <Link
            href="/persiapan/pengukuran"
            title="Kembali"
            className="p-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl border-2 border-cyan-500 text-cyan-600 hover:bg-cyan-50 font-bold text-xs transition-all disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>SIMPAN</span>
          </button>

          <select
            value={filterKategori}
            onChange={(e) => handleKategoriChange(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none min-w-[180px]"
          >
            <option value="">Pilih Modul AMI ({availableModuls.length})</option>
            {modulAmiList.map((k) => (
              <option key={k.id} value={String(k.id)}>
                {k.name} ({countByKategori[k.id] || 0})
              </option>
            ))}
          </select>

          <select
            value={filterStandar}
            onChange={(e) => setFilterStandar(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none min-w-[200px] max-w-xs"
          >
            <option value="">Pilih Standar</option>
            {availableStandarList.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.kode ? `${s.kode} - ` : ''}{s.name}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[180px]">
            <input
              type="text"
              placeholder="Cari...."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
        </div>

        {/* Alert */}
        {alert && (
          <div
            className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-xs border ${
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
            <button onClick={() => setAlert(null)}>
              <X className="w-4 h-4 text-slate-400" />
            </button>
          </div>
        )}

        {/* Main Card */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-800">Tambah Pengukuran</h2>
            <span className="text-xs text-slate-400">
              {filteredModuls.length} instrumen tersedia
            </span>
          </div>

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
                  <th className="py-3.5 px-4 w-48">STANDAR</th>
                  <th className="py-3.5 px-4 w-24">KODE</th>
                  <th className="py-3.5 px-4 w-80">INSTRUMEN</th>
                  <th className="py-3.5 px-4 text-center">TAMBAHKAN PENGUKURAN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                        <span>Memuat daftar instrumen...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredModuls.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600">Tidak ada instrumen yang belum memiliki pengukuran</p>
                      <p className="text-[11px] mt-1">
                        Coba ubah filter Modul AMI / Standar atau edit langsung dari halaman Pengukuran.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredModuls.map((m) => {
                    const lines = getLines(m.id);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/40 align-top">
                        <td className="py-4 px-4 text-slate-600">
                          <div className="font-bold text-slate-700">
                            {m.indikator?.standar?.kode || '-'}
                          </div>
                          <div className="text-[11px] mt-0.5 leading-snug">
                            {m.indikator?.standar?.name || ''}
                          </div>
                          {m.kategori?.name && (
                            <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold">
                              {m.kategori.name}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 font-bold text-slate-800 whitespace-nowrap">
                          {m.indikator?.kode || `IND-${m.indikator_id}`}
                        </td>
                        <td className="py-4 px-4 text-slate-700 leading-relaxed">
                          {m.indikator?.indikator || '-'}
                        </td>
                        <td className="py-4 px-4">
                          <div className="space-y-2">
                            {lines.map((val, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={val}
                                  onChange={(e) => updateLine(m.id, idx, e.target.value)}
                                  placeholder={idx === 0 ? 'Contoh: UPPS memiliki:' : `${idx}. ...`}
                                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                                />
                                {idx === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => addLine(m.id)}
                                    title="Tambah baris pengukuran"
                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-lime-500 hover:bg-lime-600 text-white font-bold shadow-sm transition-colors flex-shrink-0"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => removeLine(m.id, idx)}
                                    title="Hapus baris ini"
                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-sm transition-colors flex-shrink-0"
                                  >
                                    <Minus className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
