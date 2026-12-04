'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingProgress({ progress, label = 'Memuat data' }: { progress: number; label?: string }) {
  const value = Math.max(0, Math.min(100, Math.round(progress)));
  return <div className="inline-flex items-center gap-2 text-[11px] text-slate-500" role="status" aria-live="polite">
    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
    <span className="whitespace-nowrap">{label} {value}%</span>
    <span className="w-20 h-1.5 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full rounded-full bg-blue-600 transition-all duration-300" style={{ width: `${value}%` }} /></span>
  </div>;
}
