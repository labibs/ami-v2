'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function KategoriRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/master/modul');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <p className="text-xs text-slate-400">Mengalihkan ke /master/modul...</p>
    </div>
  );
}
