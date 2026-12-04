'use client';

import { useEffect, useState } from 'react';
import { getDefaultSiklusId, subscribeDefaultSiklus } from '@/lib/defaultSiklus';

export function useDefaultSiklus() {
  const [defaultSiklusId, setDefaultSiklusId] = useState('');

  useEffect(() => {
    const sync = () => setDefaultSiklusId(getDefaultSiklusId());
    sync();
    return subscribeDefaultSiklus(sync);
  }, []);

  return defaultSiklusId;
}
