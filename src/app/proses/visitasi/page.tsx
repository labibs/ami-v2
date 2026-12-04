'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Pagination from '@/components/Pagination';
import LoadingProgress from '@/components/LoadingProgress';
import { AlertCircle, Check, Eye, Loader2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';
import { Perencanaan, Pengisian, PengukuranGrouped, Standar, Visitasi } from '@/types';

type VisitasiRow = { modul: PengukuranGrouped; visitasi?: Visitasi; pengisian?: Pengisian };

const planKategoriIds = (plan?: Perencanaan): number[] => {
  const raw = plan?.kategori_id;
  if (Array.isArray(raw)) return raw.map(Number).filter(Number.isFinite);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : [];
    } catch { return []; }
  }
  return [];
};

export default function VisitasiPage() {
  const [plans, setPlans] = useState<Perencanaan[]>([]);
  const [visits, setVisits] = useState<Visitasi[]>([]);
  const [pengisian, setPengisian] = useState<Pengisian[]>([]);
  const [modules, setModules] = useState<PengukuranGrouped[]>([]);
  const [standards, setStandards] = useState<Standar[]>([]);
  const defaultSiklusId = useDefaultSiklus();
  const [selectedAuditee, setSelectedAuditee] = useState('');
  const [selectedKategori, setSelectedKategori] = useState('semua');
  const [selectedStandar, setSelectedStandar] = useState('semua');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [detailRow, setDetailRow] = useState<VisitasiRow | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadProgress(0);
    setError('');
    const cachedPlans = api.getCached<Perencanaan[]>('perencanaan');
    const cachedVisits = api.getCached<Visitasi[]>('visitasi');
    const cachedPengisian = api.getCached<Pengisian[]>('pengisian');
    const cachedModules = api.getCached<PengukuranGrouped[]>('pengukuran_grouped');
    const cachedStandards = api.getCached<Standar[]>('standar');
    if (cachedPlans) {
      setPlans(cachedPlans);
      const cyclePlans = cachedPlans.filter((item) => String(item.siklus_id) === defaultSiklusId);
      const firstPlan = cyclePlans.find((item) => item.active === 'Ya') || cyclePlans[0];
      if (firstPlan) {
        setSelectedAuditee(String(firstPlan.audity_id));
      }
    }
    if (cachedVisits) setVisits(cachedVisits);
    if (cachedPengisian) setPengisian(cachedPengisian);
    if (cachedModules) setModules(cachedModules);
    if (cachedStandards) setStandards(cachedStandards);
    if (cachedPlans && cachedModules) setLoading(false);

    try {
      let loaded = 0;
      const track = <T,>(request: Promise<T>) => request.finally(() => {
        loaded += 1;
        setLoadProgress(Math.round(loaded / 5 * 100));
      });
      const [planData, visitData, pengisianData, moduleData, standardData] = await Promise.all([
        track(api.getPerencanaan()), track(api.getVisitasi()), track(api.getPengisian()), track(api.getPengukuranGrouped()), track(api.getStandar()),
      ]);
      setPlans(planData);
      setVisits(visitData);
      setPengisian(pengisianData);
      setModules(moduleData);
      setStandards(standardData);
      const cyclePlans = planData.filter((item) => String(item.siklus_id) === defaultSiklusId);
      const firstPlan = cyclePlans.find((item) => item.active === 'Ya') || cyclePlans[0];
      if (firstPlan) {
        setSelectedAuditee(String(firstPlan.audity_id));
      }
    } catch {
      setError('Gagal memuat data visitasi. Silakan coba muat ulang.');
    } finally {
      setLoading(false);
    }
  }, [defaultSiklusId]);

  useEffect(() => { void loadData(); }, [loadData]);

  const auditeeOptions = useMemo(() => {
    const unique = new Map<number, Perencanaan>();
    plans.filter((item) => String(item.siklus_id) === defaultSiklusId).forEach((item) => { if (!unique.has(item.audity_id)) unique.set(item.audity_id, item); });
    return Array.from(unique.values());
  }, [plans, defaultSiklusId]);
  const plansForAuditee = useMemo(() => plans.filter((item) => String(item.audity_id) === selectedAuditee && String(item.siklus_id) === defaultSiklusId), [plans, selectedAuditee, defaultSiklusId]);
  const selectedPlan = useMemo(
    () => plansForAuditee.find((item) => item.active === 'Ya') || plansForAuditee[0],
    [plansForAuditee],
  );
  useEffect(() => {
    if (!auditeeOptions.some((item) => String(item.audity_id) === selectedAuditee)) setSelectedAuditee(auditeeOptions[0] ? String(auditeeOptions[0].audity_id) : '');
  }, [auditeeOptions, selectedAuditee]);
  useEffect(() => {
    setSelectedKategori('semua');
    setSelectedStandar('semua');
    setCurrentPage(1);
  }, [defaultSiklusId]);
  const allowedKategoriIds = useMemo(() => planKategoriIds(selectedPlan), [selectedPlan]);
  const kategoriOptions = useMemo(() => {
    const unique = new Map<number, string>();
    modules.filter((item) => allowedKategoriIds.includes(item.kategori_id)).forEach((item) => {
      if (item.kategori) unique.set(item.kategori_id, item.kategori.name);
    });
    return Array.from(unique, ([id, name]) => ({ id, name }));
  }, [modules, allowedKategoriIds]);
  const standardOptions = useMemo(() => {
    const ids = new Set(modules
      .filter((item) => allowedKategoriIds.includes(item.kategori_id))
      .filter((item) => selectedKategori === 'semua' || String(item.kategori_id) === selectedKategori)
      .map((item) => item.indikator?.standard_id || item.indikator?.standar_id)
      .filter((id): id is number => typeof id === 'number'));
    return standards.filter((item) => ids.has(item.id));
  }, [modules, allowedKategoriIds, selectedKategori, standards]);

  useEffect(() => {
    if (selectedStandar !== 'semua' && !standardOptions.some((item) => String(item.id) === selectedStandar)) {
      setSelectedStandar('semua');
      setCurrentPage(1);
    }
  }, [selectedStandar, standardOptions]);

  const rows = useMemo<VisitasiRow[]>(() => {
    if (!selectedPlan || allowedKategoriIds.length === 0) return [];
    return modules
      .filter((item) => allowedKategoriIds.includes(item.kategori_id))
      .filter((item) => selectedKategori === 'semua' || String(item.kategori_id) === selectedKategori)
      .filter((item) => selectedStandar === 'semua' || String(item.indikator?.standard_id || item.indikator?.standar_id || '') === selectedStandar)
      .filter((item) => item.active !== 'Tidak')
      .map((modul) => ({
        modul,
        visitasi: visits.find((visit) => visit.perencanaan_id === selectedPlan.id && (visit.indikator_id === modul.indikator_id || visit.indikator?.id === modul.indikator_id)),
        pengisian: pengisian.find((entry) => entry.perencanaan_id === selectedPlan.id && (entry.modul_id === modul.modul_id || entry.modul?.id === modul.modul_id)),
      }))
      .sort((a, b) => (a.modul.indikator?.no_urut || 0) - (b.modul.indikator?.no_urut || 0));
  }, [modules, visits, pengisian, selectedPlan, allowedKategoriIds, selectedKategori, selectedStandar]);

  const paginatedRows = useMemo(() => rows.slice((currentPage - 1) * pageSize, currentPage * pageSize), [rows, currentPage, pageSize]);
  const completedCount = rows.filter((row) => row.pengisian?.status === 'Tercapai').length;
  const achievedPercent = rows.length ? Math.round((completedCount / rows.length) * 100) : 0;

  const getAuditeeName = (item: Perencanaan) => item.audity?.name || `Auditee #${item.audity_id}`;
  const getCycleName = (item: Perencanaan) => item.siklus?.name || item.siklus?.nama || `Siklus ${item.siklus_id}`;
  const exportExcel = () => {
    const escapeCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const reportRows = [
      ['No', 'Kode', 'Aspek Penilaian', 'Instrumen', 'Status', 'KTS / OBS', 'Catatan Lapangan', 'Rekomendasi'],
      ...rows.map((row, index) => [
        index + 1,
        row.modul.indikator?.kode || `IND-${row.modul.indikator_id}`,
        row.modul.kategori?.name || '-',
        row.modul.indikator?.indikator || row.modul.indikator?.nama || '-',
        row.pengisian?.status || 'Belum Diisi',
        row.visitasi?.temuan_kts_obs || '-',
        row.visitasi?.catatan_lapangan || '-',
        row.visitasi?.rekomendasi || '-',
      ]),
    ];
    const csv = `\uFEFF${reportRows.map((row) => row.map(escapeCell).join(',')).join('\r\n')}`;
    const blob = new Blob([csv], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan-Visitasi-${getAuditeeName(selectedPlan!)}-${selectedPlan?.siklus?.tahun || selectedPlan?.tahun || ''}.csv`.replace(/[\\/:*?"<>|]/g, '-');
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold text-slate-800">Pelaksanaan Visitasi</h2><p className="text-xs text-slate-500 mt-1">{selectedPlan ? `${getCycleName(selectedPlan)} · ${selectedPlan.siklus?.tahun || selectedPlan.tahun || ''}` : 'Pilih auditee dan siklus perencanaan audit'}</p></div>
          {selectedPlan && <span className="text-xs font-semibold text-slate-600">{selectedPlan.status_visitasi || 'Belum'}</span>}
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1.35fr_1fr_1.3fr_auto] items-center gap-3">
          <select aria-label="Auditee" value={selectedAuditee} onChange={(event) => {
            const auditeeId = event.target.value;
            setSelectedAuditee(auditeeId);
            setSelectedKategori('semua'); setCurrentPage(1);
          }} className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 focus:border-emerald-500 focus:outline-none">
            <option value="">Pilih auditee</option>{auditeeOptions.map((item) => <option key={item.audity_id} value={item.audity_id}>{getAuditeeName(item)}</option>)}
          </select>
          <select aria-label="Modul AMI" value={selectedKategori} onChange={(event) => { setSelectedKategori(event.target.value); setCurrentPage(1); }} className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 focus:border-emerald-500 focus:outline-none">
            <option value="semua">Semua Modul</option>{kategoriOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <select aria-label="Standar" value={selectedStandar} onChange={(event) => { setSelectedStandar(event.target.value); setCurrentPage(1); }} className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 focus:border-emerald-500 focus:outline-none">
            <option value="semua">Semua Standar</option>{standardOptions.map((item) => <option key={item.id} value={item.id}>{item.kode} · {item.name}</option>)}
          </select>
          <button type="button" onClick={() => setReportOpen(true)} disabled={!selectedAuditee || !selectedPlan} title="Lihat laporan visitasi" aria-label="Lihat laporan visitasi" className="flex items-center justify-center h-10 w-full xl:w-14 rounded-xl bg-sky-500 hover:bg-sky-600 text-white shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"><Eye className="w-4 h-4" /></button>
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</div>}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
            <div className="flex items-center gap-3"><h3 className="text-sm font-semibold text-slate-700">Aspek Penilaian</h3>{loading && <LoadingProgress progress={loadProgress} label="Memuat data" />}</div>
            <div className="flex items-center gap-5 text-[11px] text-slate-600"><div className="min-w-32">Tercapai: <strong>{achievedPercent}%</strong><div className="h-1.5 mt-1 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${achievedPercent}%` }} /></div></div><span className="whitespace-nowrap">Jumlah isian: <strong className="text-slate-800">{rows.length}</strong></span><span className="px-3 py-2 rounded-xl border border-slate-200">{selectedPlan?.status_visitasi || 'Belum'}</span></div>
          </div>
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500 font-semibold border-b border-slate-200"><tr><th className="py-3 px-3 w-12 text-center">No</th><th className="py-3 px-3 w-32">Kode</th><th className="py-3 px-3 min-w-72">Instrumen</th><th className="py-3 px-3 text-center">Tercapai</th><th className="py-3 px-3 text-center">KTS / OBS</th><th className="py-3 px-3 min-w-48">Catatan - Catatan</th><th className="py-3 px-3 text-center">Aksi</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td colSpan={7} className="py-14 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />Memuat data visitasi...</td></tr>
                  : !selectedPlan ? <tr><td colSpan={7} className="py-14 text-center text-slate-500">Belum ada perencanaan untuk auditee ini.</td></tr>
                  : allowedKategoriIds.length === 0 ? <tr><td colSpan={7} className="py-14 text-center text-slate-500">Modul AMI belum ditentukan pada Perencanaan audit ini.</td></tr>
                  : rows.length === 0 ? <tr><td colSpan={7} className="py-14 text-center text-slate-500">Tidak ada instrumen untuk filter yang dipilih.</td></tr>
                  : paginatedRows.map((row, index) => {
                    const achieved = row.pengisian?.status === 'Tercapai';
                    const visit = row.visitasi;
                    return <tr key={row.modul.modul_id} className="hover:bg-slate-50/60 align-top">
                      <td className="py-4 px-3 text-center text-slate-500">{(currentPage - 1) * pageSize + index + 1}</td>
                      <td className="py-4 px-3 text-slate-600">{row.modul.indikator?.kode || `IND-${row.modul.indikator_id}`}</td>
                      <td className="py-4 px-3 text-slate-700">{row.modul.indikator?.indikator || row.modul.indikator?.nama || '-'}</td>
                      <td className="py-4 px-3 text-center">{achieved ? <Check className="w-4 h-4 text-emerald-500 mx-auto" /> : <X className="w-4 h-4 text-rose-500 mx-auto" />}</td>
                      <td className="py-4 px-3 text-center text-slate-600">{visit?.temuan_kts_obs || '-'}</td>
                      <td className="py-4 px-3 text-slate-600"><div>{visit?.catatan_lapangan || '-'}</div>{visit?.rekomendasi && <div className="text-[11px] text-slate-400 mt-1">{visit.rekomendasi}</div>}</td>
                      <td className="py-4 px-3 text-center"><button type="button" title="Lihat detail visitasi" onClick={() => setDetailRow(row)} className="p-1.5 rounded-lg text-cyan-600 hover:bg-cyan-50"><Eye className="w-4 h-4" /></button></td>
                    </tr>;
                  })}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={currentPage} totalItems={rows.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }} />
        </div>

        {detailRow && <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailRow(null); }}><div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-5"><div className="flex justify-between items-start gap-3 mb-4"><div><h3 className="font-bold text-slate-800">Detail Visitasi</h3><p className="text-xs text-slate-500 mt-1">{detailRow.modul.indikator?.kode} · {detailRow.modul.indikator?.indikator}</p></div><button type="button" onClick={() => setDetailRow(null)} aria-label="Tutup" className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><X className="w-4 h-4" /></button></div><div className="space-y-3 text-xs"><div><p className="font-semibold text-slate-600">Status temuan</p><p className="mt-1 text-slate-700">{detailRow.visitasi?.temuan_kts_obs || 'Belum ada temuan'}</p></div><div><p className="font-semibold text-slate-600">Catatan lapangan</p><p className="mt-1 text-slate-700 whitespace-pre-wrap">{detailRow.visitasi?.catatan_lapangan || '-'}</p></div><div><p className="font-semibold text-slate-600">Rekomendasi tindak lanjut</p><p className="mt-1 text-slate-700 whitespace-pre-wrap">{detailRow.visitasi?.rekomendasi || '-'}</p></div><div><p className="font-semibold text-slate-600">Status visitasi</p><p className="mt-1 text-slate-700">{detailRow.visitasi?.status || 'Belum ada data visitasi'}</p></div></div></div></div>}

        {reportOpen && selectedPlan && <div className="fixed inset-0 z-[70] bg-slate-900/50 flex items-center justify-center p-0 sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setReportOpen(false); }}>
          <section className="report-print-area bg-white w-full max-w-6xl h-full sm:h-[92vh] sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-700">
            <div className="report-scroll-area overflow-y-auto flex-1 px-6 sm:px-8 py-6">
              <header className="text-center border-b border-slate-200 pb-4 mb-5">
                <h2 className="text-lg sm:text-xl font-semibold tracking-wide text-slate-700">IMPLEMENTASI AUDIT MUTU INTERNAL PROGRAM STUDI UNUGHA</h2>
                <p className="text-base sm:text-lg font-semibold mt-1">{getCycleName(selectedPlan).toUpperCase()} - {selectedPlan.siklus?.tahun || selectedPlan.tahun || '-'}</p>
              </header>
              <div className="grid md:grid-cols-[1.4fr_1fr] gap-6 text-xs mb-6">
                <div className="grid grid-cols-[90px_1fr] gap-x-3 gap-y-1.5">
                  <h3 className="row-span-3 self-center text-sm font-bold text-slate-600">Tujuan</h3>
                  <ol className="list-decimal pl-4 font-semibold text-slate-600 space-y-0.5">
                    <li>Memeriksa kesesuaian atau ketidaksesuaian unsur sistem mutu dengan standar yang telah ditentukan.</li>
                    <li>Memeriksa keefektifan pencapaian tujuan mutu yang telah ditentukan.</li>
                    <li>Memberi kesempatan teraudit memperbaiki sistem mutu dan memenuhi syarat peraturan.</li>
                  </ol>
                  <span>Nama Prodi</span><span>: {getAuditeeName(selectedPlan)}</span>
                  <span>Fakultas</span><span>: {selectedPlan.audity?.fakultas?.name || '-'}</span>
                  <span>Tanggal Audit</span><span>: {selectedPlan.pelaksanaan || '-'}</span>
                  <span>Kaprodi</span><span>: {selectedPlan.audity?.kaprodi || '-'}</span>
                  <span>Ketua Auditor</span><span>: {selectedPlan.ketua_auditor?.name || selectedPlan.ketua_auditor?.ketua_grup || '-'}</span>
                  <span>Anggota Auditor</span><span>: {selectedPlan.anggota_auditor?.name || selectedPlan.anggota_auditor?.ketua_grup || '-'}</span>
                </div>
                <div className="text-slate-600">
                  <h3 className="text-sm font-bold mb-4">Catatan:</h3>
                  <p className="mt-9">Kriteria penilaian sesuai dengan matriks penilaian. Jika status instrumen AMI “Tidak Tercapai” maka status KTS diberikan. Jika status “Tercapai” namun belum didukung bukti yang memadai, catat sebagai OBS.</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-xs border-collapse">
                  <thead><tr className="text-slate-500 border-b border-slate-300"><th className="p-2 text-center">NO</th><th className="p-2 text-left">KODE</th><th className="p-2 text-left">ASPEK PENILAIAN</th><th className="p-2 text-left">INSTRUMEN</th><th className="p-2 text-center">STATUS</th><th className="p-2 text-center">KTS / OBS</th><th className="p-2 text-left">CATATAN LAPANGAN</th></tr></thead>
                  <tbody>{rows.map((row, index) => <tr key={row.modul.modul_id} className="border-b border-slate-200 align-top"><td className="p-2 text-center">{index + 1}</td><td className="p-2">{row.modul.indikator?.kode || `IND-${row.modul.indikator_id}`}</td><td className="p-2">{row.modul.kategori?.name || '-'}</td><td className="p-2">{row.modul.indikator?.indikator || row.modul.indikator?.nama || '-'}</td><td className="p-2 text-center">{row.pengisian?.status || 'Belum Diisi'}</td><td className="p-2 text-center">{row.visitasi?.temuan_kts_obs || '-'}</td><td className="p-2">{row.visitasi?.catatan_lapangan || row.visitasi?.rekomendasi || '-'}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
            <footer className="report-print-controls shrink-0 border-t border-slate-200 bg-white px-5 py-3 flex justify-end gap-2">
              <button type="button" onClick={() => setReportOpen(false)} className="px-5 py-2.5 rounded-xl border border-slate-400 text-xs font-semibold text-slate-600 hover:bg-slate-50">TUTUP</button>
              <button type="button" onClick={() => window.print()} className="px-5 py-2.5 rounded-xl border border-rose-500 text-xs font-bold text-rose-600 hover:bg-rose-50">EXPORT PDF</button>
              <button type="button" onClick={exportExcel} className="px-5 py-2.5 rounded-xl border border-emerald-500 text-xs font-bold text-emerald-600 hover:bg-emerald-50">EXPORT EXCEL</button>
            </footer>
          </section>
        </div>}
        <style jsx global>{`@media print { body * { visibility: hidden !important; } .report-print-area, .report-print-area * { visibility: visible !important; } .report-print-area { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; max-width: none !important; border-radius: 0 !important; box-shadow: none !important; overflow: visible !important; } .report-scroll-area { overflow: visible !important; } .report-print-controls { display: none !important; } }`}</style>
      </div>
    </DashboardLayout>
  );
}
