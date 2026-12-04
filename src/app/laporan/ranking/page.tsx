'use client';

import React, { useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Award, Trophy, Medal, Star } from 'lucide-react';

export default function RankingPage() {
  const [rankings] = useState([
    { rank: 1, unit: 'LPPM Universitas', fakultas: 'Lembaga', skor: 3.92, predikat: 'Unggul (A+)', badge: 'gold' },
    { rank: 2, unit: 'S1 Teknik Informatika', fakultas: 'FTIK', skor: 3.88, predikat: 'Sangat Baik (A)', badge: 'silver' },
    { rank: 3, unit: 'S1 Sistem Informasi', fakultas: 'FTIK', skor: 3.70, predikat: 'Baik (B)', badge: 'bronze' },
    { rank: 4, unit: 'S1 PGMI', fakultas: 'FKIP', skor: 3.60, predikat: 'Baik (B)', badge: 'default' },
    { rank: 5, unit: 'S1 Ekonomi Syariah', fakultas: 'FEB', skor: 3.55, predikat: 'Baik (B)', badge: 'default' },
  ]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Peringkat & Kinerja Mutu Unit</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Peringkat capaian skor audit mutu internal seluruh program studi dan lembaga
          </p>
        </div>

        {/* Top 3 podium cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden flex flex-col justify-between order-2 md:order-1">
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-sm">
                #2
              </span>
              <Medal className="w-6 h-6 text-slate-400" />
            </div>
            <div className="my-4">
              <h3 className="font-bold text-sm text-slate-800">S1 Teknik Informatika</h3>
              <p className="text-xs text-slate-400">FTIK UNUGHA</p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">Skor Mutu</span>
              <span className="text-base font-extrabold text-slate-800">3.88</span>
            </div>
          </div>

          <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white p-6 rounded-3xl shadow-lg shadow-amber-500/20 relative overflow-hidden flex flex-col justify-between order-1 md:order-2">
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center font-bold text-sm">
                #1
              </span>
              <Trophy className="w-8 h-8 text-amber-200" />
            </div>
            <div className="my-4">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                Terbaik Pertama
              </span>
              <h3 className="font-extrabold text-lg mt-1 text-white">LPPM Universitas</h3>
              <p className="text-xs text-amber-100">Lembaga Penelitian & PkM</p>
            </div>
            <div className="pt-3 border-t border-white/20 flex items-center justify-between">
              <span className="text-xs text-amber-100">Skor Mutu</span>
              <span className="text-xl font-black text-white">3.92</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden flex flex-col justify-between order-3">
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-full bg-amber-50 text-amber-800 flex items-center justify-center font-bold text-sm">
                #3
              </span>
              <Medal className="w-6 h-6 text-amber-700" />
            </div>
            <div className="my-4">
              <h3 className="font-bold text-sm text-slate-800">S1 Sistem Informasi</h3>
              <p className="text-xs text-slate-400">FTIK UNUGHA</p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">Skor Mutu</span>
              <span className="text-base font-extrabold text-slate-800">3.70</span>
            </div>
          </div>
        </div>

        {/* Full table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 w-16 text-center">Peringkat</th>
                <th className="py-3.5 px-4">Nama Program Studi / Lembaga</th>
                <th className="py-3.5 px-4">Fakultas</th>
                <th className="py-3.5 px-4 text-center">Skor Akhir Mutu</th>
                <th className="py-3.5 px-4 text-center">Predikat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankings.map((item) => (
                <tr key={item.rank} className="hover:bg-slate-50/50">
                  <td className="py-3.5 px-4 text-center font-bold text-slate-700">#{item.rank}</td>
                  <td className="py-3.5 px-4 font-bold text-slate-800">{item.unit}</td>
                  <td className="py-3.5 px-4 text-slate-600">{item.fakultas}</td>
                  <td className="py-3.5 px-4 text-center font-black text-emerald-600 text-sm">{item.skor}</td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {item.predikat}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}

