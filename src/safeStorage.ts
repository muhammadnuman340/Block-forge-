/**
 * Storage that never throws.
 *
 * localStorage can throw on any call: private browsing, a full quota, a
 * WebView with storage switched off, or a page that blocks it. A throw inside
 * a React render or effect takes the whole screen down, so every read and
 * write that is not already guarded goes through these helpers instead.
 *
 * Reads give null when storage is missing or throws; writes give false.
 * Pass a Storage to use another store (tests use an in-memory one).
 */

export function defaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function safeGetItem(key: string, storage: Storage | null = defaultStorage()): string | null {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/** Saves a value. Returns false when it could not be saved (full, blocked or missing). */
export function safeSetItem(key: string, value: string, storage: Storage | null = defaultStorage()): boolean {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveItem(key: string, storage: Storage | null = defaultStorage()): void {
  if (!storage || typeof storage.removeItem !== 'function') return;
  try {
    storage.removeItem(key);
  } catch {
    /* storage blocked: nothing to remove */
  }
}

/** Reads and parses JSON. Gives the fallback when the value is missing, unreadable or not valid JSON. */
export function safeGetJson<T>(key: string, fallback: T, storage: Storage | null = defaultStorage()): T {
  const raw = safeGetItem(key, storage);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
