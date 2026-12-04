import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 text-center">
      <h2 className="text-4xl font-extrabold text-slate-800 mb-2">404</h2>
      <p className="text-sm text-slate-500 mb-6">Halaman yang Anda cari tidak ditemukan.</p>
      <Link
        href="/dashboard"
        className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md shadow-emerald-600/20 transition-all"
      >
        Kembali ke Dashboard
      </Link>
    </div>
  );
}

