// Back up and restore progress with a local file. Nothing leaves the device: the backup is a
// JSON file the player saves, and restore reads a file the player picks.
const BACKUP_APP = 'block-forge';
/** Keys that hold progress: settings and economy (nx_*) and saved games (savedSession_*). */
export const isProgressKey = (k: string) => k.startsWith('nx_') || k.startsWith('savedSession_');

export interface BackupFile {
  app: string;
  exportedAt: string;
  data: Record<string, string>;
}

export function buildBackup(storage: Storage, now: Date = new Date()): BackupFile {
  const data: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && isProgressKey(k)) data[k] = storage.getItem(k) ?? '';
  }
  return { app: BACKUP_APP, exportedAt: now.toISOString(), data };
}

export type ParsedBackup = { ok: true; backup: BackupFile; keys: number } | { ok: false; reason: string };

/** Checks a backup file's text. Only progress keys with text values are kept. */
export function parseBackup(text: string): ParsedBackup {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'This file is not a Block Forge backup.' };
  }
  if (!raw || typeof raw !== 'object' || raw.app !== BACKUP_APP || !raw.data || typeof raw.data !== 'object' || Array.isArray(raw.data)) {
    return { ok: false, reason: 'This file is not a Block Forge backup.' };
  }
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw.data)) {
    if (isProgressKey(k) && typeof v === 'string' && k.length <= 200 && v.length <= 200_000) data[k] = v;
  }
  const keys = Object.keys(data).length;
  if (keys === 0) return { ok: false, reason: 'This backup has no progress in it.' };
  const exportedAt = typeof raw.exportedAt === 'string' && !Number.isNaN(Date.parse(raw.exportedAt)) ? raw.exportedAt : '';
  return { ok: true, backup: { app: BACKUP_APP, exportedAt, data }, keys };
}

/** Replaces all progress on this device with the backup. Returns false if storage refused. */
export function applyBackup(storage: Storage, backup: BackupFile): boolean {
  const old: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && isProgressKey(k)) old.push(k);
  }
  const previous: Record<string, string> = {};
  old.forEach(k => { previous[k] = storage.getItem(k) ?? ''; });
  try {
    old.forEach(k => storage.removeItem(k));
    for (const [k, v] of Object.entries(backup.data)) storage.setItem(k, v);
    return true;
  } catch {
    // Storage full or blocked: put the old progress back
    try {
      for (let i = storage.length - 1; i >= 0; i--) { const k = storage.key(i); if (k && isProgressKey(k)) storage.removeItem(k); }
      for (const [k, v] of Object.entries(previous)) storage.setItem(k, v);
    } catch { /* nothing more we can do */ }
    return false;
  }
}
