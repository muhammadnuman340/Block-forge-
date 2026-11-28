// One place for the player's display name. Stored on this device only.
export const PLAYER_NAME_KEY = 'nx_opt_username';
export const DEFAULT_PLAYER_NAME = 'Player';
export const PLAYER_NAME_MAX = 14;

export function getPlayerName(): string {
  try {
    const v = (localStorage.getItem(PLAYER_NAME_KEY) || '').trim();
    return v || DEFAULT_PLAYER_NAME;
  } catch {
    return DEFAULT_PLAYER_NAME;
  }
}

export function setPlayerName(name: string): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, PLAYER_NAME_MAX) || DEFAULT_PLAYER_NAME;
  try {
    localStorage.setItem(PLAYER_NAME_KEY, clean);
    window.dispatchEvent(new Event('nx_settings_updated'));
  } catch {
    /* storage blocked */
  }
  return clean;
}

export function playerInitials(name = getPlayerName()): string {
  const parts = name.split(/[\s_\-.]+/).filter(Boolean);
  const s = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return s.toUpperCase();
}
