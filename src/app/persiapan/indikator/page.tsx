'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function IndikatorRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/persiapan/instrumen');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <p className="text-xs text-slate-400">Mengalihkan ke /persiapan/instrumen...</p>
    </div>
  );
}
