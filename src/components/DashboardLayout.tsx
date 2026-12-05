'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { api } from '@/lib/api';

export type SidebarMode = 'hidden' | 'icons' | 'full';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>('full');
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1023px)');
    const updateViewport = () => setIsMobileViewport(mediaQuery.matches);
    updateViewport();
    mediaQuery.addEventListener('change', updateViewport);
    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    const savedMode = window.localStorage.getItem('ami-sidebar-mode');
    if (savedMode === 'hidden' || savedMode === 'icons' || savedMode === 'full') setSidebarMode(savedMode);
  }, []);

  const changeSidebarMode = (mode: SidebarMode) => {
    setSidebarMode(mode);
    window.localStorage.setItem('ami-sidebar-mode', mode);
  };
  const activeSidebarMode = isMobileViewport ? 'full' : sidebarMode;

  useEffect(() => {
    // Jika tidak ada token sesi tersimpan, redirect ke login
    if (!api.isAuthenticated()) {
      router.replace('/login');
    }
  }, [router]);

  useEffect(() => {
    const user = api.getCurrentUser();
    const currentRole = user?.hak_akses?.toLowerCase() || null;
    if (currentRole && currentRole !== 'admin' && (pathname.startsWith('/master') || pathname.startsWith('/persiapan'))) {
      router.replace('/dashboard');
    }
  }, [pathname, router]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      <div className="flex min-h-0 flex-1">
        <Sidebar mode={activeSidebarMode} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="flex h-full min-h-0 flex-1 min-w-0 flex-col">
          <Navbar sidebarMode={sidebarMode} onSidebarModeChange={changeSidebarMode} onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />

          <main className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto p-4 sm:p-5 lg:p-6">
            {children}
          </main>

        </div>
      </div>

      <footer className="mx-2 mb-2 flex shrink-0 flex-row items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/90 px-3 py-2.5 text-[10px] text-slate-500 shadow-sm sm:px-4 sm:text-[11px] md:px-5">
        <p className="md:hidden">AMI UNUGHA | {new Date().getFullYear()}</p>
        <a href="https://sakte.id" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 transition-colors hover:text-emerald-900 md:hidden">sakte.id</a>
        <p className="hidden md:block">{'\u00a9'} {new Date().getFullYear()} AMI - UNUGHA. Lembaga Penjaminan Mutu.</p>
        <div className="hidden items-center gap-4 md:flex">
          <span>Universitas Nahdlatul Ulama Al Ghazali Cilacap</span>
          <span>Project by <a href="https://sakte.id" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 transition-colors hover:text-emerald-900">sakte.id</a></span>
        </div>
      </footer>
    </div>
  );
}
