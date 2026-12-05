'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, Bell, Mail, Search, ShieldCheck, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { api } from '@/lib/api';
import { Siklus, User } from '@/types';
import { SidebarMode } from '@/components/DashboardLayout';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';
import { setDefaultSiklusId } from '@/lib/defaultSiklus';
import LoadingProgress from '@/components/LoadingProgress';

interface NavbarProps {
  onToggleSidebar?: () => void;
  sidebarMode: SidebarMode;
  onSidebarModeChange: (mode: SidebarMode) => void;
}

export default function Navbar({ onToggleSidebar, sidebarMode, onSidebarModeChange }: NavbarProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [cycles, setCycles] = useState<Siklus[]>([]);
  const [cyclesLoading, setCyclesLoading] = useState(true);
  const defaultSiklusId = useDefaultSiklus();
  const [sidebarMenuOpen, setSidebarMenuOpen] = useState(false);

  useEffect(() => {
    const user = api.getCurrentUser();
    setCurrentUser(user);
    api.getSiklus().then((cycleList) => {
      setCycles(cycleList);
      const saved = localStorage.getItem('ami-default-siklus-id');
      const savedCycle = cycleList.find((cycle) => String(cycle.id) === saved);
      if (savedCycle) return;
      const active = cycleList.filter((cycle) => cycle.active === 'Ya');
      const latest = [...(active.length ? active : cycleList)].sort((a, b) => Number(b.id) - Number(a.id))[0];
      setDefaultSiklusId(latest ? String(latest.id) : '');
    }).finally(() => setCyclesLoading(false));
  }, []);

  return (
    <header className="sticky top-0 z-30 relative mx-2 mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 px-3 py-3 shadow-sm backdrop-blur-md sm:px-4 lg:z-[60] lg:pl-9 xl:flex-nowrap">
      <div className="flex w-full min-w-0 items-center gap-3 xl:w-auto">
        <div className={`absolute ${sidebarMode === 'hidden' ? '-left-2' : '-left-6'} top-1/2 z-10 hidden -translate-y-1/2 lg:block`}>
          <button
            type="button"
            onClick={() => setSidebarMenuOpen((open) => !open)}
            aria-label="Atur tampilan sidebar"
            aria-expanded={sidebarMenuOpen}
            title="Atur tampilan sidebar"
            className="rounded-xl bg-white p-2 text-slate-500 shadow-sm ring-1 ring-slate-200 transition-colors hover:text-emerald-700 hover:bg-emerald-50"
          >
            {sidebarMode === 'full' ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
          {sidebarMenuOpen && (
            <div className="absolute left-0 top-full mt-2 w-48 p-1.5 rounded-xl bg-white border border-slate-200 shadow-lg z-50">
              {([
                ['hidden', 'Tersembunyi'],
                ['icons', 'Ikon saja'],
                ['full', 'Ikon dan nama'],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => { onSidebarModeChange(mode); setSidebarMenuOpen(false); }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${sidebarMode === mode ? 'bg-emerald-50 text-emerald-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          onClick={onToggleSidebar}
          className="rounded-xl p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 lg:hidden focus:outline-none"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none lg:w-64">
          <input
            type="text"
            placeholder="Cari data..."
            className="w-full rounded-xl border border-transparent bg-white/90 py-2 pl-9 pr-4 text-xs text-slate-700 placeholder:text-slate-400 shadow-sm transition-all focus:border-emerald-500 focus:outline-none"
          />
          <Search className="pointer-events-none absolute left-3 top-2 w-4 h-4 text-slate-400" />
        </div>
      </div>

      <div className="flex w-full min-w-0 items-center justify-end gap-1.5 sm:gap-2 xl:w-auto xl:gap-3">
        <label className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-slate-600 sm:gap-2">
          <span className="hidden sm:inline">Siklus</span>
          <select aria-label="Pilih siklus" value={defaultSiklusId} onChange={(event) => setDefaultSiklusId(event.target.value)} className="min-w-0 max-w-[38vw] truncate px-2 py-2 rounded-xl bg-emerald-50 border border-emerald-200/70 text-[10px] sm:max-w-56 sm:px-2.5 sm:text-[11px] font-semibold text-emerald-800 focus:outline-none focus:border-emerald-500">
            {!defaultSiklusId && <option value="">{cyclesLoading ? 'Memuat siklus...' : 'Pilih siklus'}</option>}
            {cycles.map((cycle) => <option key={cycle.id} value={cycle.id}>{cycle.name || cycle.nama || `Siklus ${cycle.id}`} · {cycle.tahun}</option>)}
          </select>
          {cyclesLoading && <span className="hidden xl:inline-flex"><LoadingProgress progress={0} label="Memuat" /></span>}
        </label>

        <button type="button" aria-label="Pesan" className="relative shrink-0 rounded-full bg-white p-2 text-slate-600 shadow-sm hover:bg-emerald-50 hover:text-emerald-700 sm:p-2.5">
          <Mail className="h-4 w-4" />
        </button>
        {/* Notification bell */}
        <button aria-label="Notifikasi" className="relative shrink-0 rounded-full bg-white p-2 text-slate-600 shadow-sm hover:bg-emerald-50 hover:text-emerald-700 sm:p-2.5">
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-1.5 right-1.5" />
        </button>

        {/* User Info & Badge */}
        <Link
          href="/profile"
          aria-label="Buka profil pengguna"
          className="flex min-w-10 shrink-0 items-center gap-2.5 rounded-full border border-slate-100 bg-white py-1.5 pl-1.5 pr-2 shadow-sm transition-colors hover:bg-slate-50 sm:pr-3 md:min-w-[220px] xl:min-w-[235px]"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-xs shadow-sm">
            {currentUser?.name?.charAt(0) || 'U'}
          </div>
          <div className="hidden min-w-0 flex-1 flex-col text-left md:flex">
            <span className="max-w-[180px] truncate text-xs font-semibold text-slate-800">
              {currentUser?.name || 'Admin AMI'}
            </span>
            <span className="max-w-[180px] truncate text-[10px] font-medium text-slate-500">
              <><ShieldCheck className="mr-1 inline h-3 w-3 text-emerald-600" />{currentUser?.hak_akses || 'Admin'}</>
            </span>
          </div>
        </Link>
      </div>
    </header>
  );
}
