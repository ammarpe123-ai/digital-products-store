import { sanitizeLines } from '@/lib/cart';
import type { CartLine } from '@/lib/types';

const STORAGE_KEY = 'dps_cart_v1';
const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();

let cachedRaw: string | null = null;
let cached: CartLine[] = EMPTY;
let hasCache = false;
let volatile = false;

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getCartSnapshot(): CartLine[] {
  if (typeof window === 'undefined') return EMPTY;
  if (volatile) return cached;

  const raw = readStorage();
  if (hasCache && raw === cachedRaw) return cached;

  cachedRaw = raw;
  hasCache = true;
  try {
    cached = raw ? sanitizeLines(JSON.parse(raw)) : EMPTY;
  } catch {
    cached = EMPTY;
  }
  return cached;
}

export function getServerCartSnapshot(): CartLine[] {
  return EMPTY;
}

function emit(): void {
  for (const listener of listeners) listener();
}

export function mutateCart(updater: (lines: CartLine[]) => CartLine[]): void {
  if (typeof window === 'undefined') return;
  const next = updater(getCartSnapshot());
  const raw = JSON.stringify(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
    volatile = false;
  } catch {
    // Keep working in memory when storage is unavailable (e.g. private mode).
    volatile = true;
  }
  cachedRaw = raw;
  cached = next;
  hasCache = true;
  emit();
}

export function subscribeCart(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

const noopUnsubscribe = () => undefined;

export function subscribeNoop(): () => void {
  return noopUnsubscribe;
}

export function getReadyClient(): boolean {
  return true;
}

export function getReadyServer(): boolean {
  return false;
}
