'use client';

import React, { useState } from 'react';
import { Eye, X } from 'lucide-react';

interface RecordDetailButtonProps {
  item: object;
  title: string;
}

const hiddenKeys = new Set(['password', 'pw', 'remember_token', 'token', 'created_at', 'updated_at', 'deleted_at']);

function humanize(key: string) {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(displayValue).join(', ') || '-';
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const preferred = ['name', 'nama', 'title', 'kode', 'email', 'tahun']
      .filter((key) => record[key] !== undefined && record[key] !== null && record[key] !== '')
      .map((key) => String(record[key]));
    return preferred.length ? preferred.join(' · ') : Object.entries(record)
      .filter(([key, nested]) => !hiddenKeys.has(key) && nested !== null && typeof nested !== 'object')
      .map(([key, nested]) => `${humanize(key)}: ${displayValue(nested)}`).join(' · ') || '-';
  }
  return String(value);
}

export default function RecordDetailButton({ item, title }: RecordDetailButtonProps) {
  const [open, setOpen] = useState(false);
  const fields = Object.entries(item as Record<string, unknown>)
    .filter(([key]) => !hiddenKeys.has(key) && !key.endsWith('_id'));

  return <>
    <button type="button" onClick={() => setOpen(true)} title={`Lihat detail ${title.toLowerCase()}`} aria-label={`Lihat detail ${title.toLowerCase()}`} className="rounded-lg p-2 text-cyan-600 transition-colors hover:bg-cyan-50">
      <Eye className="h-4 w-4" />
    </button>
    {open && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-label={`Detail ${title}`} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
        <header className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div><h2 className="text-base font-bold text-slate-800">Detail {title}</h2><p className="mt-1 text-xs text-slate-500">Informasi lengkap data yang dipilih.</p></div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Tutup detail" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </header>
        <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          {fields.map(([key, value]) => <div key={key} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
            <dt className="mb-1 font-semibold text-slate-500">{humanize(key)}</dt>
            <dd className="whitespace-pre-wrap break-words text-slate-800">{displayValue(value)}</dd>
          </div>)}
        </dl>
      </section>
    </div>}
  </>;
}
