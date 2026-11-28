// Lifetime stats, stored on this device only. Recorded once per finished game.
export interface LifetimeStats {
  gamesPlayed: number;
  linesCleared: number;
  bestCombo: number;
  secondsPlayed: number;
}

const KEY = 'nx_lifetime_stats';
const EMPTY: LifetimeStats = { gamesPlayed: 0, linesCleared: 0, bestCombo: 0, secondsPlayed: 0 };

export function getLifetimeStats(): LifetimeStats {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || typeof raw !== 'object') return { ...EMPTY };
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    return { gamesPlayed: n(raw.gamesPlayed), linesCleared: n(raw.linesCleared), bestCombo: n(raw.bestCombo), secondsPlayed: n(raw.secondsPlayed) };
  } catch {
    return { ...EMPTY };
  }
}

export function recordFinishedGame(game: { linesCleared: number; maxCombo: number; seconds: number }): LifetimeStats {
  const s = getLifetimeStats();
  const next: LifetimeStats = {
    gamesPlayed: s.gamesPlayed + 1,
    linesCleared: s.linesCleared + Math.max(0, Math.floor(game.linesCleared || 0)),
    bestCombo: Math.max(s.bestCombo, Math.floor(game.maxCombo || 0)),
    secondsPlayed: s.secondsPlayed + Math.max(0, Math.floor(game.seconds || 0)),
  };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
  return next;
}

export function formatPlayTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
