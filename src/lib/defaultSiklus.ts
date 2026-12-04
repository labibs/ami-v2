export const DEFAULT_SIKLUS_KEY = 'ami-default-siklus-id';
const DEFAULT_SIKLUS_EVENT = 'ami-default-siklus-change';

export function getDefaultSiklusId(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(DEFAULT_SIKLUS_KEY) || '';
}

export function setDefaultSiklusId(id: string): void {
  if (typeof window === 'undefined') return;
  if (id) window.localStorage.setItem(DEFAULT_SIKLUS_KEY, id);
  else window.localStorage.removeItem(DEFAULT_SIKLUS_KEY);
  window.dispatchEvent(new Event(DEFAULT_SIKLUS_EVENT));
}

export function subscribeDefaultSiklus(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(DEFAULT_SIKLUS_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(DEFAULT_SIKLUS_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
