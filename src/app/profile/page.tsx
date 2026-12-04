'use client';

import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { User, Mail, Shield, Key, BookOpen, Download, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { User as UserType } from '@/types';

export default function ProfilePage() {
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setCurrentUser(api.getCurrentUser());
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Profil Pengguna & Buku Panduan</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Informasi akun dan akses unduh pedoman operasional baku (POB) AMI
          </p>
        </div>

        {saved && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Profil berhasil diperbarui.</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Profile Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-2xl shadow-lg shadow-emerald-500/20 mb-4">
              {currentUser?.name?.charAt(0) || 'A'}
            </div>
            <h3 className="text-base font-bold text-slate-800">{currentUser?.name || 'Administrator AMI'}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{currentUser?.email || 'admin@unugha.ac.id'}</p>

            <span className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Shield className="w-3.5 h-3.5" />
              Role: {currentUser?.hak_akses || 'Admin'}
            </span>

            <div className="w-full mt-6 pt-6 border-t border-slate-100 text-left space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Status Akun:</span>
                <span className="font-bold text-emerald-600">Aktif</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Instansi / Unit:</span>
                <span className="font-semibold text-slate-700">LPM Universitas</span>
              </div>
            </div>
          </div>

          {/* Edit Form & Pedoman */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-4">Perbarui Informasi Akun</h3>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                    <input
                      type="text"
                      defaultValue={currentUser?.name || 'Administrator AMI'}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      defaultValue={currentUser?.email || 'admin@unugha.ac.id'}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi Baru</label>
                    <input
                      type="password"
                      placeholder="Kosongkan jika tidak diubah"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Konfirmasi Kata Sandi</label>
                    <input
                      type="password"
                      placeholder="Ulangi kata sandi baru"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            </div>

            {/* Buku Panduan Card */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 rounded-3xl shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                  <BookOpen className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">Buku Pedoman & Panduan Sistem AMI UNUGHA</h4>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Panduan lengkap tata cara pengisian borang, desk evaluasi, dan visitasi lapangan bagi Auditor & Auditee.
                  </p>
                </div>
              </div>

              <a href={`${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api').replace(/\/$/, '')}/panduan/pdf`} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shrink-0 shadow transition-colors">
                <Download className="w-4 h-4" />
                <span>Unduh PDF</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

