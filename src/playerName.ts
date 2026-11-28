// One place for the player's display name. Stored on this device only.
export const PLAYER_NAME_KEY = 'nx_opt_username';
export const DEFAULT_PLAYER_NAME = 'Player';
export const PLAYER_NAME_MAX = 14;
const defaultStorage = (): Storage | null => (typeof localStorage !== 'undefined' ? localStorage : null);

export function getPlayerName(storage: Storage | null = defaultStorage()): string {
  try {
    const v = (storage?.getItem(PLAYER_NAME_KEY) || '').trim();
    return v || DEFAULT_PLAYER_NAME;
  } catch {
    return DEFAULT_PLAYER_NAME;
  }
}

export function setPlayerName(name: string, storage: Storage | null = defaultStorage()): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, PLAYER_NAME_MAX) || DEFAULT_PLAYER_NAME;
  try {
    storage?.setItem(PLAYER_NAME_KEY, clean);
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('nx_settings_updated'));
  } catch {
    /* storage blocked */
  }
  return clean;
}

export function playerInitials(name: string = getPlayerName()): string {
  const parts = name.split(/[\s_\-.]+/).filter(Boolean);
  const s = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return s.toUpperCase();
}
