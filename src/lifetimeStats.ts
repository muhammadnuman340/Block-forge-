// Lifetime stats, stored on this device only. Recorded once per finished game.
export interface LifetimeStats {
  gamesPlayed: number;
  linesCleared: number;
  bestCombo: number;
  secondsPlayed: number;
  /** Longest single game, in seconds */
  longestGame: number;
}

const KEY = 'nx_lifetime_stats';
const EMPTY: LifetimeStats = { gamesPlayed: 0, linesCleared: 0, bestCombo: 0, secondsPlayed: 0, longestGame: 0 };
const defaultStorage = (): Storage | null => (typeof localStorage !== 'undefined' ? localStorage : null);

export function getLifetimeStats(storage: Storage | null = defaultStorage()): LifetimeStats {
  try {
    const raw = JSON.parse(storage?.getItem(KEY) || 'null');
    if (!raw || typeof raw !== 'object') return { ...EMPTY };
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    return { gamesPlayed: n(raw.gamesPlayed), linesCleared: n(raw.linesCleared), bestCombo: n(raw.bestCombo), secondsPlayed: n(raw.secondsPlayed), longestGame: n(raw.longestGame) };
  } catch {
    return { ...EMPTY };
  }
}

export function recordFinishedGame(
  game: { linesCleared: number; maxCombo: number; seconds: number },
  storage: Storage | null = defaultStorage()
): LifetimeStats {
  const s = getLifetimeStats(storage);
  const next: LifetimeStats = {
    gamesPlayed: s.gamesPlayed + 1,
    linesCleared: s.linesCleared + Math.max(0, Math.floor(game.linesCleared || 0)),
    bestCombo: Math.max(s.bestCombo, Math.floor(game.maxCombo || 0)),
    secondsPlayed: s.secondsPlayed + Math.max(0, Math.floor(game.seconds || 0)),
    longestGame: Math.max(s.longestGame, Math.floor(game.seconds || 0)),
  };
  try { storage?.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
  return next;
}

export interface RecentGame {
  mode: string;
  gridSize: number;
  score: number;
  linesCleared: number;
  maxCombo: number;
  seconds: number;
  /** ms since epoch */
  at: number;
  isNewBest: boolean;
}

const HISTORY_KEY = 'nx_recent_games';
export const HISTORY_MAX = 20;

export function getRecentGames(storage: Storage | null = defaultStorage()): RecentGame[] {
  try {
    const raw = JSON.parse(storage?.getItem(HISTORY_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter((g): g is RecentGame =>
      g && typeof g === 'object' && typeof g.mode === 'string' && Number.isFinite(g.score) && Number.isFinite(g.at)
    ).slice(0, HISTORY_MAX);
  } catch {
    return [];
  }
}

export function addRecentGame(game: RecentGame, storage: Storage | null = defaultStorage()): RecentGame[] {
  const next = [game, ...getRecentGames(storage)].slice(0, HISTORY_MAX);
  try { storage?.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
  return next;
}

export function formatPlayTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
