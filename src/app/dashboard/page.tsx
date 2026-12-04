'use client';

import React, { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import LoadingProgress from '@/components/LoadingProgress';
import { AlertCircle, ArrowUpRight, CheckCircle2, ClipboardList, Eye, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { LoginActivity, MonitoringProgress, Pengisian, PengukuranGrouped, Perencanaan, Siklus } from '@/types';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';

export default function DashboardPage() {
  const siklusId = useDefaultSiklus();
  const [monitoring, setMonitoring] = useState<MonitoringProgress[]>([]);
  const [loginActivities, setLoginActivities] = useState<LoginActivity[]>([]);
  const [plans, setPlans] = useState<Perencanaan[]>([]);
  const [modules, setModules] = useState<PengukuranGrouped[]>([]);
  const [entries, setEntries] = useState<Pengisian[]>([]);
  const [cycles, setCycles] = useState<Siklus[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!siklusId) return;
    let mounted = true;
    setLoading(true);
    setLoadProgress(0);
    setError('');

    // Render the last known values immediately, then refresh them from the API.
    const cachedMonitoring = api.getCached<{ data: MonitoringProgress[]; loginActivities: LoginActivity[] }>(`monitoring_v6_${siklusId}`);
    const cachedCycles = api.getCached<Siklus[]>('siklus');
    const cachedPlans = api.getCached<Perencanaan[]>('perencanaan');
    const cachedModules = api.getCached<PengukuranGrouped[]>('pengukuran_grouped');
    const cachedEntries = api.getCached<Pengisian[]>('pengisian');
    if (cachedMonitoring) {
      setMonitoring(cachedMonitoring.data || []);
      setLoginActivities(cachedMonitoring.loginActivities || []);
    }
    if (cachedCycles) setCycles(cachedCycles);
    if (cachedPlans) setPlans(cachedPlans);
    if (cachedModules) setModules(cachedModules);
    if (cachedEntries) setEntries(cachedEntries);

    let loaded = 0;
    const track = <T,>(request: Promise<T>) => request.finally(() => {
      loaded += 1;
      if (mounted) setLoadProgress(Math.round((loaded / 5) * 100));
    });
    Promise.all([
      track(api.getMonitoring(siklusId)),
      track(api.getSiklus()),
      track(api.getPerencanaan()),
      track(api.getPengukuranGrouped()),
      track(api.getPengisian()),
    ])
      .then(([report, cycleData, planData, moduleData, entryData]) => {
        if (!mounted) return;
        setMonitoring(report.data);
        setLoginActivities(report.loginActivities);
        setCycles(cycleData);
        setPlans(planData);
        setModules(moduleData);
        setEntries(entryData);
        if (report.error) setError(report.error);
      })
      .catch(() => { if (mounted) setError('Data dashboard gagal dimuat. Coba muat ulang halaman.'); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [siklusId]);

  const totals = useMemo(() => monitoring.reduce((sum, item) => ({
    modules: sum.modules + item.total_instrumen,
    filled: sum.filled + item.sudah_diisi,
    achieved: sum.achieved + item.tercapai,
    notAchieved: sum.notAchieved + item.tidak_tercapai,
    notFilled: sum.notFilled + item.belum_diisi,
  }), { modules: 0, filled: 0, achieved: 0, notAchieved: 0, notFilled: 0 }), [monitoring]);

  const auditRate = totals.modules ? Math.round((totals.filled / totals.modules) * 100) : 0;
  const achievementRate = totals.modules ? Math.round((totals.achieved / totals.modules) * 100) : 0;
  const pendingAchieved = Math.max(0, totals.notAchieved - totals.notFilled);
  const lineItems = useMemo(() => [...monitoring].sort((a, b) => b.progress - a.progress || a.audity_name.localeCompare(b.audity_name, 'id')).slice(0, 7), [monitoring]);
  const rankedAuditees = useMemo(() => [...monitoring].sort((a, b) => {
    const aRate = a.total_instrumen ? a.tercapai / a.total_instrumen : 0;
    const bRate = b.total_instrumen ? b.tercapai / b.total_instrumen : 0;
    return bRate - aRate || b.progress - a.progress;
  }), [monitoring]);
  const pendingAuditees = useMemo(() => [...monitoring].sort((a, b) => b.belum_diisi - a.belum_diisi).slice(0, 4), [monitoring]);
  const moduleSummary = useMemo(() => {
    const byId = new Map<number, { id: number; nama: string; total: number; achieved: number }>();
    const cyclePlans = plans.filter((plan) => String(plan.siklus_id) === siklusId);
    cyclePlans.forEach((plan) => {
      const raw = plan.kategori_id;
      let categories: number[] = [];
      if (Array.isArray(raw)) categories = raw.map(Number).filter(Number.isFinite);
      else if (typeof raw === 'string') {
        try { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) categories = parsed.map(Number).filter(Number.isFinite); }
        catch { categories = []; }
      }
      modules.filter((module) => categories.includes(module.kategori_id) && module.active !== 'Tidak').forEach((module) => {
        const moduleId = module.kategori_id;
        const summary = byId.get(moduleId) || { id: moduleId, nama: module.kategori?.name || `Modul #${moduleId}`, total: 0, achieved: 0 };
        summary.total++;
        const entry = entries.find((item) => item.perencanaan_id === plan.id && (item.modul_id === module.modul_id || item.modul?.id === module.modul_id));
        if (entry?.status === 'Tercapai') summary.achieved++;
        byId.set(moduleId, summary);
      });
    });
    return Array.from(byId.values())
      .filter((item) => item.total > 0)
      .map((item) => ({ ...item, achievedPercent: Math.round(item.achieved / item.total * 100) }))
      .sort((a, b) => b.achievedPercent - a.achievedPercent || b.achieved - a.achieved || b.total - a.total)
      .slice(0, 4);
  }, [plans, modules, entries, siklusId]);
  const pieGradient = totals.modules
    ? `conic-gradient(#13804f 0% ${totals.achieved / totals.modules * 100}%, #f4ad45 ${totals.achieved / totals.modules * 100}% ${(totals.achieved + pendingAchieved) / totals.modules * 100}%, #dce6e1 ${(totals.achieved + pendingAchieved) / totals.modules * 100}% 100%)`
    : 'conic-gradient(#e2e8f0 0% 100%)';
  const averageProgress = monitoring.length ? Math.round(monitoring.reduce((sum, item) => sum + item.progress, 0) / monitoring.length) : 0;
  const selectedCycle = cycles.find((cycle) => String(cycle.id) === siklusId);
  const cycleLabel = selectedCycle ? `${selectedCycle.name || selectedCycle.nama || `Siklus ${selectedCycle.id}`} · ${selectedCycle.tahun}` : monitoring[0] ? `${monitoring[0].siklus} · ${monitoring[0].tahun}` : `Siklus #${siklusId || '-'}`;

  return <DashboardLayout>
    <div className="space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-xs text-slate-500">Ringkasan audit mutu internal untuk <span className="font-semibold text-slate-700">{cycleLabel}</span>.</p>
        </div>
        <div className="flex items-center gap-2">
          {loading && <LoadingProgress progress={loadProgress} />}
          <a href="/laporan/monitoring" className="inline-flex items-center gap-2 rounded-full bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-900"><Eye className="h-3.5 w-3.5" />Monitoring</a>
          <a href="/laporan/hasil" className="rounded-full border border-emerald-800/40 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50">Rekap hasil</a>
        </div>
      </header>

      {error && <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div>}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Auditee" value={String(monitoring.length)} note="Auditee pada siklus terpilih" tone="green" href="/laporan/monitoring" />
        <MetricCard label="Modul Terisi" value={String(totals.filled)} note={`${auditRate}% dari ${totals.modules} modul`} tone="blue" href="/laporan/monitoring" />
        <MetricCard label="Modul Tercapai" value={String(totals.achieved)} note={`${achievementRate}% dari seluruh modul`} tone="mint" href="/laporan/hasil" />
        <MetricCard label="Belum Diisi" value={String(totals.notFilled)} note="Modul menunggu pengisian" tone="amber" href="/laporan/monitoring" />
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-4">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex items-start justify-between gap-2"><CardHeading title="Progres Pengisian Auditee" note="7 auditee dengan progres tertinggi. Klik batang untuk membuka monitoring." /><ReportShortcut href="/laporan/monitoring" /></div>
          {lineItems.length ? <div className="mt-5"><ProgressBars items={lineItems} /></div> : <EmptyChart loading={loading} />}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-2"><CardHeading title="Status Modul" note="Komposisi capaian dari seluruh modul yang direncanakan." /><ReportShortcut href="/laporan/hasil" /></div>
          <div className="mt-5 flex items-center justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center rounded-full" style={{ background: pieGradient }}>
              <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white shadow-inner"><strong className="text-3xl text-slate-900">{totals.modules}</strong><span className="text-[10px] text-slate-500">total modul</span></div>
            </div>
          </div>
          <div className="mt-5 space-y-2.5">
            <LegendRow color="bg-emerald-700" label="Tercapai" value={totals.achieved} total={totals.modules} />
            <LegendRow color="bg-amber-400" label="Tidak tercapai" value={pendingAchieved} total={totals.modules} />
            <LegendRow color="bg-slate-200" label="Belum diisi" value={totals.notFilled} total={totals.modules} />
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-2"><CardHeading title="Aktivitas Login" note="Akun dengan login terbanyak." /><ReportShortcut href="/laporan/monitoring" /></div>
          <div className="mt-4 space-y-2.5">
            {loginActivities.slice(0, 4).map((item) => <div key={item.user_id} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{item.name.charAt(0)}</div>
              <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-slate-800">{item.name}</p><p className="truncate text-[10px] text-slate-500">{item.hak_akses || 'Pengguna'}</p></div>
              <span className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-slate-700">{item.count}</span>
            </div>)}
            {!loading && loginActivities.length === 0 && <p className="py-8 text-center text-xs text-slate-400">Belum ada data login.</p>}
          </div>
          <div className="mt-3 border-t border-slate-100 pt-2 text-[10px] text-slate-500">Total login <strong className="float-right text-slate-800">{loginActivities.reduce((sum, item) => sum + item.count, 0)}</strong></div>
        </article>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,8fr)_minmax(0,7fr)_minmax(0,5fr)]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-2"><CardHeading title="Capaian per Modul" note="Persentase modul tercapai dari tiap Modul AMI." /><ReportShortcut href="/laporan/rekap-standar" /></div>
          {moduleSummary.length ? <div className="space-y-2">
            {moduleSummary.map((item, index) => <a key={item.id} href={`/laporan/rekap-standar?modul=${item.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-slate-50">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${['bg-emerald-100 text-emerald-800', 'bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800', 'bg-violet-100 text-violet-800'][index]}`}>{item.nama.slice(0, 3).toUpperCase()}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-slate-800">{item.nama}</span><span className="mt-0.5 block truncate text-[10px] text-slate-500">{item.achieved} tercapai dari {item.total} modul</span><span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-emerald-600" style={{ width: `${item.achievedPercent}%` }} /></span></span>
              <span className="shrink-0 text-[11px] font-bold text-emerald-700">{item.achievedPercent}%</span>
            </a>)}
          </div> : <EmptyChart loading={loading} />}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-2"><CardHeading title="Progres Audit" note="Persentase pengisian seluruh modul." /><ReportShortcut href="/laporan/monitoring" /></div>
          <div className="mt-5 flex justify-center">
            <div className="relative w-full max-w-[280px]">
              <svg viewBox="0 0 200 124" className="w-full" role="img" aria-label={`Progres pengisian ${auditRate} persen`}>
                <defs><pattern id="pending-hatch" width="6" height="6" patternTransform="rotate(135)" patternUnits="userSpaceOnUse"><rect width="2" height="6" fill="#8fa79b" /></pattern></defs>
                <path d="M 24 102 A 76 76 0 0 1 176 102" pathLength="100" fill="none" stroke="url(#pending-hatch)" strokeWidth="24" strokeLinecap="round" />
                <path d="M 24 102 A 76 76 0 0 1 176 102" pathLength="100" fill="none" stroke="#198052" strokeWidth="24" strokeLinecap="round" strokeDasharray={`${achievementRate} 100`} />
                <path d="M 24 102 A 76 76 0 0 1 176 102" pathLength="100" fill="none" stroke="#124b37" strokeWidth="24" strokeLinecap="round" strokeDasharray={`${Math.max(0, auditRate - achievementRate)} 100`} strokeDashoffset={`-${achievementRate}`} />
              </svg>
              <div className="absolute inset-x-0 bottom-0 flex flex-col items-center"><strong className="text-3xl leading-none text-slate-900">{auditRate}%</strong><span className="mt-1 text-[10px] text-slate-500">Modul terisi</span></div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[9px] text-slate-500"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-700" />Tercapai</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#124b37]" />Tidak tercapai</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[repeating-linear-gradient(135deg,#8fa79b_0px,#8fa79b_1px,transparent_1px,transparent_3px)]" />Belum diisi</span></div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-2"><CardHeading title="Perlu Ditindaklanjuti" note="Auditee dengan isian yang belum lengkap." /><ReportShortcut href="/laporan/monitoring" /></div>
          <div className="mt-4 space-y-3">
            {pendingAuditees.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-0"><div className="min-w-0"><p className="truncate text-[11px] font-semibold text-slate-800">{item.audity_name}</p><p className="truncate text-[10px] text-slate-500">{item.fakultas}</p></div><span className="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">{item.belum_diisi} belum</span></div>)}
            {!loading && pendingAuditees.length === 0 && <p className="py-8 text-center text-xs text-slate-400">Belum ada auditee.</p>}
          </div>
        </article>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3"><CardHeading title="Peringkat Capaian Auditee" note="Diurutkan berdasarkan persentase modul tercapai, mengikuti Rekap Hasil." /><a href="/laporan/hasil" className="shrink-0 text-xs font-semibold text-emerald-700 hover:text-emerald-800">Buka rekap hasil <ArrowUpRight className="inline h-3.5 w-3.5" /></a></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-y border-slate-200 bg-slate-50 text-slate-500"><tr><th className="px-3 py-3 text-center">Rank</th><th className="px-3 py-3">Auditee</th><th className="px-3 py-3">Fakultas</th><th className="px-3 py-3">Pengisian Borang</th><th className="px-3 py-3 text-center">Capaian</th><th className="px-3 py-3 text-center">Belum Diisi</th><th className="px-3 py-3 text-center">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rankedAuditees.slice(0, 8).map((item, index) => <tr key={item.id} className="hover:bg-slate-50/50"><td className="px-3 py-3 text-center font-bold text-emerald-700">{index + 1}</td><td className="px-3 py-3 font-semibold text-slate-800">{item.audity_name}</td><td className="px-3 py-3 text-slate-600">{item.fakultas}</td><td className="px-3 py-3"><div className="mb-1 flex justify-between text-[10px]"><span className="font-semibold text-slate-700">{item.progress}%</span><span className="text-slate-500">{item.sudah_diisi}/{item.total_instrumen}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${item.progress}%` }} /></div></td><td className="px-3 py-3 text-center font-semibold text-emerald-700">{item.total_instrumen ? Math.round(item.tercapai / item.total_instrumen * 100) : 0}%</td><td className="px-3 py-3 text-center text-slate-600">{item.belum_diisi}</td><td className="px-3 py-3 text-center"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{item.status}</span></td></tr>)}
              {loading && monitoring.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-400">Memuat data laporan...</td></tr>}
              {!loading && monitoring.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-400">Belum ada perencanaan untuk siklus ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </DashboardLayout>;
}

function MetricCard({ label, value, note, tone, href }: { label: string; value: string; note: string; tone: 'green' | 'blue' | 'mint' | 'amber'; href: string }) {
  const tones = {
    green: 'bg-emerald-800 text-white border-emerald-800',
    blue: 'bg-sky-50 text-slate-900 border-sky-200',
    mint: 'bg-emerald-50 text-slate-900 border-emerald-200',
    amber: 'bg-amber-50 text-slate-900 border-amber-200',
  };
  return <article className={`rounded-2xl border p-4 shadow-sm ${tones[tone]}`}><div className="flex items-start justify-between gap-3"><div><p className={`text-xs font-medium ${tone === 'green' ? 'text-emerald-100' : 'text-slate-500'}`}>{label}</p><p className="mt-3 text-3xl font-bold tracking-tight">{value}</p></div><ReportShortcut href={href} inverse={tone === 'green'} /></div><p className={`mt-3 text-[10px] ${tone === 'green' ? 'text-emerald-100' : 'text-slate-500'}`}>{note}</p></article>;
}

function ReportShortcut({ href, inverse = false }: { href: string; inverse?: boolean }) {
  const label = href.startsWith('/laporan/monitoring') ? 'Monitoring' : href.startsWith('/laporan/hasil') ? 'Rekap Hasil' : 'Rekap Standar';
  return <a href={href} className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${inverse ? 'border-white/50 text-white hover:bg-white/15' : 'border-emerald-800/30 text-emerald-800 hover:bg-emerald-50'}`}>{label} <ArrowUpRight className="h-3 w-3" /></a>;
}

function CardHeading({ title, note }: { title: string; note: string }) {
  return <div className="min-w-0"><h2 className="truncate text-sm font-bold text-slate-900">{title}</h2><p className="mt-1 truncate text-[9px] leading-4 text-slate-500" title={note}>{note}</p></div>;
}

function LegendRow({ color, label, value, total }: { color: string; label: string; value: number; total: number }) {
  return <div className="flex items-center justify-between text-xs"><span className="flex items-center gap-2 text-slate-600"><i className={`h-2.5 w-2.5 rounded-full ${color}`} />{label}</span><span className="font-semibold text-slate-800">{value}<span className="ml-1 text-[10px] font-normal text-slate-400">{total ? Math.round(value / total * 100) : 0}%</span></span></div>;
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-500"><i className={`h-2 w-2 rounded-full ${color}`} />{label}</span>;
}

function EmptyChart({ loading }: { loading: boolean }) {
  return <div className="mt-5 flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">{loading ? 'Memuat data laporan...' : 'Belum ada data untuk ditampilkan.'}</div>;
}

function ProgressBars({ items }: { items: MonitoringProgress[] }) {
  const tones = ['#13533d', '#1d8057', '#5ab98e', '#174e39', '#83a99a', '#91b4a4', '#6d9b87'];
  return <div className="flex h-48 items-end justify-around gap-2 pt-2">
    {items.map((item, index) => <a key={item.id} href="/laporan/monitoring" title={`${item.audity_name} · ${item.progress}% — buka monitoring`} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2 rounded-xl px-1 pt-1 hover:bg-emerald-50/70">
      <span className="text-[10px] font-semibold text-slate-500 opacity-0 transition-opacity group-hover:opacity-100">{item.progress}%</span>
      <span className="relative flex h-32 w-full max-w-12 items-end overflow-hidden rounded-full bg-[repeating-linear-gradient(135deg,#a9b9b1_0px,#a9b9b1_2px,transparent_2px,transparent_5px)]">
        <span className="w-full rounded-full transition-[height] duration-500 group-hover:brightness-110" style={{ height: `${Math.max(5, item.progress)}%`, backgroundColor: tones[index % tones.length] }} />
      </span>
      <span className="w-full truncate text-center text-[9px] text-slate-500 group-hover:text-emerald-800">{item.audity_name}</span>
    </a>)}
  </div>;
}
