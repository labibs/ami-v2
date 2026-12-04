'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AudityRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/master/auditee');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <p className="text-xs text-slate-400">Mengalihkan ke /master/auditee...</p>
    </div>
  );
}
