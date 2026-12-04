'use client';

import { useEffect } from 'react';

/**
 * Komponen ini otomatis menghapus Service Worker dan Cache lama dari browser
 * yang mungkin pernah terdaftar di origin http://localhost:3000 oleh project lain.
 * Menghilangkan error "500 Internal Server Error (from service worker)".
 */
export default function ServiceWorkerCleanup() {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // 1. Unregister any service workers
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const registration of registrations) {
            registration.unregister().then((success) => {
              if (success) {
                console.log('[SW Cleanup] Stale service worker unregistered successfully:', registration.scope);
              }
            });
          }
        }).catch((err) => {
          console.warn('[SW Cleanup] Error getting registrations:', err);
        });
      }

      // 2. Clear old browser caches for localhost:3000
      if ('caches' in window) {
        caches.keys().then((names) => {
          for (const name of names) {
            caches.delete(name);
            console.log('[SW Cleanup] Deleted old cache:', name);
          }
        }).catch(() => {});
      }
    }
  }, []);

  return null;
}

