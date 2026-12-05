'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Database,
  SlidersHorizontal,
  ClipboardCheck,
  BarChart3,
  User,
  LogOut,
  ChevronDown,
  Building2,
  Users,
  KeyRound,
  RotateCcw,
  BookOpen,
  CheckSquare,
  Target,
  Layers,
  Ruler,
  CalendarCheck,
  FileSpreadsheet,
  FileSearch,
  Activity,
  Award,
  HelpCircle,
  MessageCircle,
  Download,
  X,
  Search,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { SidebarMode } from '@/components/DashboardLayout';
import { useDefaultSiklus } from '@/hooks/useDefaultSiklus';

interface SidebarProps {
  mode: SidebarMode;
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ mode, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({
    master: pathname.startsWith('/master'),
    persiapan: pathname.startsWith('/persiapan'),
    proses: pathname.startsWith('/proses'),
    laporan: pathname.startsWith('/laporan'),
  });
  const [helpOpen, setHelpOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [isRtmPeriod, setIsRtmPeriod] = useState(false);
  const defaultSiklusId = useDefaultSiklus();
  useEffect(() => {
    setRole(api.getCurrentUser()?.hak_akses || null);
  }, []);
  const isAdmin = role?.toLowerCase() === 'admin';
  const isAuditee = role?.toLowerCase() === 'auditee';
  useEffect(() => {
    let cancelled = false;
    if (!isAuditee) {
      setIsRtmPeriod(false);
      return () => { cancelled = true; };
    }
    void api.getPerencanaan().then((plans) => {
      if (cancelled) return;
      const cyclePlans = plans.filter((plan) => !defaultSiklusId || String(plan.siklus_id) === defaultSiklusId);
      const plan = cyclePlans.find((item) => item.active === 'Ya') || cyclePlans[0];
      if (!plan?.remidial) { setIsRtmPeriod(false); return; }
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const start = plan.remidial.slice(0, 10);
      const end = (plan.remidial1 || plan.remidial).slice(0, 10);
      setIsRtmPeriod(today >= start && today <= end);
    }).catch(() => { if (!cancelled) setIsRtmPeriod(false); });
    return () => { cancelled = true; };
  }, [isAuditee, defaultSiklusId]);
  const processFormLabel = isAuditee ? (isRtmPeriod ? 'RTM' : 'Pengisian Borang')
    : isAdmin ? 'Set Instrumen' : role?.toLowerCase() === 'auditor' ? 'Desk Evaluasi' : 'Desk Evaluasi / Borang';

  const toggleSubmenu = (menu: string) => {
    setOpenMenus((prev) => ({
      ...prev,
      [menu]: !prev[menu],
    }));
  };

  const handleLogout = async () => {
    await api.logout();
    router.push('/login');
  };

  const isLinkActive = (href: string) => pathname === href;
  const compact = mode === 'icons';
  const childIcons: Record<string, React.ElementType> = {
    '/master/institusi': Building2, '/master/modul': Layers, '/master/auditee': Users, '/master/akun': KeyRound,
    '/persiapan/siklus': RotateCcw, '/persiapan/standar': BookOpen, '/persiapan/instrumen': CheckSquare,
    '/persiapan/target': Target, '/persiapan/modul': Layers, '/persiapan/pengukuran': Ruler,
    '/proses/perencanaan': CalendarCheck, '/proses/pengisian': FileSpreadsheet, '/proses/visitasi': FileSearch,
    '/laporan/monitoring': Activity, '/laporan/hasil': Award, '/laporan/rekap-standar': BarChart3,
  };
  const searchableMenus = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    ...(isAdmin ? [
      { label: 'Unit / Fakultas', href: '/master/institusi', icon: Building2 },
      { label: 'Modul AMI', href: '/master/modul', icon: Layers },
      { label: 'Auditee', href: '/master/auditee', icon: Users },
      { label: 'Akun Pengguna', href: '/master/akun', icon: KeyRound },
      { label: 'Siklus', href: '/persiapan/siklus', icon: RotateCcw },
      { label: 'Standar', href: '/persiapan/standar', icon: BookOpen },
      { label: 'Instrumen', href: '/persiapan/instrumen', icon: CheckSquare },
      { label: 'Target', href: '/persiapan/target', icon: Target },
      { label: 'Aspek Penilaian', href: '/persiapan/modul', icon: Layers },
      { label: 'Pengukuran', href: '/persiapan/pengukuran', icon: Ruler },
    ] : []),
    { label: 'Perencanaan', href: '/proses/perencanaan', icon: CalendarCheck },
    { label: processFormLabel, href: '/proses/pengisian', icon: FileSpreadsheet },
    { label: 'Visitasi', href: '/proses/visitasi', icon: FileSearch },
    { label: 'Monitoring', href: '/laporan/monitoring', icon: Activity },
    { label: 'Rekap Hasil', href: '/laporan/hasil', icon: Award },
    { label: 'Rekap by Standar', href: '/laporan/rekap-standar', icon: BarChart3 },
    { label: 'Profile', href: '/profile', icon: User },
  ];
  const matchingMenus = searchableMenus.filter((item) => item.label.toLowerCase().includes(menuSearch.trim().toLowerCase()));

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 ${mode === 'full' ? 'w-64' : 'w-20'} bg-white/90 border-slate-200/80 z-50 shadow-xl lg:shadow-sm lg:static lg:my-4 lg:ml-2 lg:h-[calc(100%-2rem)] lg:rounded-2xl lg:border transition-all duration-300 ease-in-out flex flex-col justify-between ${mode === 'hidden' ? 'lg:hidden' : ''} ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className={`sidebar-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto ${compact ? 'px-2' : 'px-4'} py-4`}>
          {/* Header Brand */}
          <div className={`flex items-center ${compact ? 'justify-center' : 'justify-between'} pb-4 border-b border-slate-100`}>
            <Link href="/dashboard" title={compact ? 'AMI - UNUGHA' : undefined} className={`flex items-center ${compact ? 'justify-center' : 'space-x-3'}`}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-md shadow-emerald-500/20 text-white font-bold">
                <img
                  src="/assets/img/togaa.png"
                  alt="AMI UNUGHA"
                  className="w-7 h-7 object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
              {!compact && <div className="flex flex-col">
                <span className="font-extrabold text-slate-800 text-sm tracking-wide">
                  AMI - UNUGHA
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  Audit Mutu Internal
                </span>
              </div>}
            </Link>

            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!compact && (
            <div className="mt-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={menuSearch}
                  onChange={(event) => setMenuSearch(event.target.value)}
                  placeholder="Cari menu..."
                  aria-label="Cari menu sidebar"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-xs text-slate-700 placeholder:text-slate-400 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-500/10"
                />
                {menuSearch && <button type="button" onClick={() => setMenuSearch('')} aria-label="Hapus pencarian menu" className="absolute right-2 top-1.5 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X className="h-4 w-4" /></button>}
              </div>
            </div>
          )}

          {/* Navigation Links */}
          <div className={`mt-4 space-y-1 ${menuSearch.trim() ? 'hidden' : ''}`}>
            {/* Dashboard */}
            <Link
              href="/dashboard"
              title={compact ? 'Dashboard' : undefined}
              className={`flex items-center ${compact ? 'justify-center' : 'gap-3'} px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${
                isLinkActive('/dashboard')
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <div
                className={`p-1.5 rounded-lg ${
                  isLinkActive('/dashboard')
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
              </div>
              {!compact && <span>Dashboard</span>}
            </Link>

            {/* Master Data */}
            {isAdmin && <>
            <div>
              <button
                type="button"
                onClick={() => toggleSubmenu('master')}
                title={compact ? 'Master Data' : undefined}
                className={`w-full flex items-center ${compact ? 'justify-center' : 'justify-between'} px-3.5 py-2.5 rounded-xl font-medium text-xs text-slate-600 hover:bg-slate-100 transition-colors`}
              >
                <div className={`flex items-center ${compact ? '' : 'gap-3'}`}>
                  <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                    <Database className="w-4 h-4" />
                  </div>
                  {!compact && <span>Master Data</span>}
                </div>
                {!compact && <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    openMenus.master ? 'rotate-180' : ''
                  }`}
                />}
              </button>

              {openMenus.master && (
                <div className={`${compact ? 'px-1' : 'pl-11 pr-2'} py-1 space-y-1`}>
                  <Link
                    href="/master/institusi"
                    title={compact ? 'Unit / Fakultas' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/master/institusi')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/master/institusi'], { className: 'w-4 h-4' }) : 'Unit / Fakultas'}
                  </Link>
                  <Link
                    href="/master/modul"
                    title={compact ? 'Modul AMI' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/master/modul')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/master/modul'], { className: 'w-4 h-4' }) : 'Modul AMI'}
                  </Link>
                  <Link
                    href="/master/auditee"
                    title={compact ? 'Auditee' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/master/auditee')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/master/auditee'], { className: 'w-4 h-4' }) : 'Auditee'}
                  </Link>
                  <Link
                    href="/master/akun"
                    title={compact ? 'Akun Pengguna' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/master/akun')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/master/akun'], { className: 'w-4 h-4' }) : 'Akun Pengguna'}
                  </Link>
                </div>
              )}
            </div>

            </>}

            {/* Persiapan AMI */}
            {isAdmin && <>
            <div>
              <button
                type="button"
                onClick={() => toggleSubmenu('persiapan')}
                title={compact ? 'Persiapan AMI' : undefined}
                className={`w-full flex items-center ${compact ? 'justify-center' : 'justify-between'} px-3.5 py-2.5 rounded-xl font-medium text-xs text-slate-600 hover:bg-slate-100 transition-colors`}
              >
                <div className={`flex items-center ${compact ? '' : 'gap-3'}`}>
                  <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                  {!compact && <span>Persiapan AMI</span>}
                </div>
                {!compact && <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    openMenus.persiapan ? 'rotate-180' : ''
                  }`}
                />}
              </button>

              {openMenus.persiapan && (
                <div className={`${compact ? 'px-1' : 'pl-11 pr-2'} py-1 space-y-1`}>
                  <Link
                    href="/persiapan/siklus"
                    title={compact ? 'Siklus' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/persiapan/siklus')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/persiapan/siklus'], { className: 'w-4 h-4' }) : 'Siklus'}
                  </Link>
                  <Link
                    href="/persiapan/standar"
                    title={compact ? 'Standar' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/persiapan/standar')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/persiapan/standar'], { className: 'w-4 h-4' }) : 'Standar'}
                  </Link>
                  <Link
                    href="/persiapan/instrumen"
                    title={compact ? 'Instrumen' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/persiapan/instrumen')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/persiapan/instrumen'], { className: 'w-4 h-4' }) : 'Instrumen'}
                  </Link>
                  <Link
                    href="/persiapan/target"
                    title={compact ? 'Target' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/persiapan/target')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/persiapan/target'], { className: 'w-4 h-4' }) : 'Target'}
                  </Link>
                  <Link
                    href="/persiapan/modul"
                    title={compact ? 'Aspek Penilaian' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/persiapan/modul')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/persiapan/modul'], { className: 'w-4 h-4' }) : 'Aspek Penilaian'}
                  </Link>
                  <Link
                    href="/persiapan/pengukuran"
                    title={compact ? 'Pengukuran' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/persiapan/pengukuran')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/persiapan/pengukuran'], { className: 'w-4 h-4' }) : 'Pengukuran'}
                  </Link>
                </div>
              )}
            </div>

            </>}

            {/* Proses AMI */}
            <div>
              <button
                type="button"
                onClick={() => toggleSubmenu('proses')}
                title={compact ? 'Proses AMI' : undefined}
                className={`w-full flex items-center ${compact ? 'justify-center' : 'justify-between'} px-3.5 py-2.5 rounded-xl font-medium text-xs text-slate-600 hover:bg-slate-100 transition-colors`}
              >
                <div className={`flex items-center ${compact ? '' : 'gap-3'}`}>
                  <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                    <ClipboardCheck className="w-4 h-4" />
                  </div>
                  {!compact && <span>Proses AMI</span>}
                </div>
                {!compact && <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    openMenus.proses ? 'rotate-180' : ''
                  }`}
                />}
              </button>

              {openMenus.proses && (
                <div className={`${compact ? 'px-1' : 'pl-11 pr-2'} py-1 space-y-1`}>
                  <Link
                    href="/proses/perencanaan"
                    title={compact ? 'Perencanaan' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/proses/perencanaan')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/proses/perencanaan'], { className: 'w-4 h-4' }) : 'Perencanaan'}
                  </Link>
                  <Link
                    href="/proses/pengisian"
                    title={compact ? processFormLabel : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/proses/pengisian')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(isAuditee && isRtmPeriod ? RotateCcw : childIcons['/proses/pengisian'], { className: 'w-4 h-4' }) : processFormLabel}
                  </Link>
                  <Link
                    href="/proses/visitasi"
                    title={compact ? 'Visitasi' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/proses/visitasi')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/proses/visitasi'], { className: 'w-4 h-4' }) : 'Visitasi'}
                  </Link>
                </div>
              )}
            </div>

            {/* Laporan */}
            <div>
              <button
                type="button"
                onClick={() => toggleSubmenu('laporan')}
                title={compact ? 'Laporan' : undefined}
                className={`w-full flex items-center ${compact ? 'justify-center' : 'justify-between'} px-3.5 py-2.5 rounded-xl font-medium text-xs text-slate-600 hover:bg-slate-100 transition-colors`}
              >
                <div className={`flex items-center ${compact ? '' : 'gap-3'}`}>
                  <div className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  {!compact && <span>Laporan</span>}
                </div>
                {!compact && <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    openMenus.laporan ? 'rotate-180' : ''
                  }`}
                />}
              </button>

              {openMenus.laporan && (
                <div className={`${compact ? 'px-1' : 'pl-11 pr-2'} py-1 space-y-1`}>
                  <Link
                    href="/laporan/monitoring"
                    title={compact ? 'Monitoring' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/laporan/monitoring')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/laporan/monitoring'], { className: 'w-4 h-4' }) : 'Monitoring'}
                  </Link>
                  <Link
                    href="/laporan/hasil"
                    title={compact ? 'Rekap Hasil' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/laporan/hasil')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/laporan/hasil'], { className: 'w-4 h-4' }) : 'Rekap Hasil'}
                  </Link>
                  <Link
                    href="/laporan/rekap-standar"
                    title={compact ? 'Rekap by Standar' : undefined}
                    className={`flex ${compact ? 'justify-center' : ''} px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isLinkActive('/laporan/rekap-standar')
                        ? 'text-emerald-600 bg-emerald-50'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {compact ? React.createElement(childIcons['/laporan/rekap-standar'], { className: 'w-4 h-4' }) : 'Rekap by Standar'}
                  </Link>
                </div>
              )}
            </div>

            {/* Account Pages Section */}
            <div className="pt-4">
              {!compact && <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Account</p>}
              <div className="mt-2 space-y-1">
                <Link
                  href="/profile"
                  title={compact ? 'Profile' : undefined}
                  className={`flex items-center ${compact ? 'justify-center' : 'gap-3'} px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                    isLinkActive('/profile')
                      ? 'bg-slate-100 text-slate-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="p-1 rounded-md bg-slate-100 text-slate-600">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  {!compact && <span>Profile</span>}
                </Link>

                <button
                  onClick={handleLogout}
                  title={compact ? 'Logout' : undefined}
                  className={`w-full flex items-center ${compact ? 'justify-center' : 'gap-3'} px-3.5 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors`}
                >
                  <div className="p-1 rounded-md bg-rose-50 text-rose-600">
                    <LogOut className="w-3.5 h-3.5" />
                  </div>
                  {!compact && <span>Logout</span>}
                </button>
              </div>
            </div>
          </div>

          {!!menuSearch.trim() && (
            <div className="mt-3 space-y-1">
              {matchingMenus.length ? matchingMenus.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} onClick={onClose} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors ${isLinkActive(href) ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>
                  <Icon className={`h-4 w-4 shrink-0 ${isLinkActive(href) ? 'text-white' : 'text-emerald-600'}`} />
                  <span>{label}</span>
                </Link>
              )) : <p className="px-3 py-4 text-center text-xs text-slate-400">Menu tidak ditemukan.</p>}
            </div>
          )}

        </div>
        {!compact && <div className="shrink-0 border-t border-slate-200/70 px-4 pb-3 pt-2">
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-2.5 text-white shadow-lg">
            <button type="button" onClick={() => setHelpOpen((open) => !open)} aria-expanded={helpOpen} className="flex w-full items-center gap-2 rounded-xl px-1 py-0.5 text-left hover:bg-white/5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10"><HelpCircle className="h-4 w-4 text-emerald-300" /></span>
              <span className="flex-1 text-xs font-bold">Butuh Bantuan?</span>
              <ChevronDown className={`h-4 w-4 text-slate-300 transition-transform ${helpOpen ? 'rotate-180' : ''}`} />
            </button>
            {helpOpen && <div className="mt-2 border-t border-white/10 pt-2">
              <p className="mb-2 text-[10px] text-slate-300">Pilih bantuan yang Anda perlukan.</p>
              <div className="grid grid-cols-1 gap-2">
                <a href="https://wa.me/62895603389395" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-[11px] font-bold text-white shadow transition-colors hover:bg-emerald-400">
                  <MessageCircle className="h-3.5 w-3.5" />Chat WA
                </a>
                <a href={`${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api').replace(/\/$/, '')}/panduan/pdf`} className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-bold text-white transition-colors hover:bg-white/20">
                  <Download className="h-3.5 w-3.5" />Download Panduan
                </a>
              </div>
            </div>}
          </div>
        </div>}
      </aside>
    </>
  );
}
