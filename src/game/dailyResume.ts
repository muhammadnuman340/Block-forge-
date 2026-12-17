// A Daily run in progress, kept so that leaving the game (Back, the pause menu, or Android
// closing the app) does not throw away the day's only try. It keeps the board, the replay so far
// and where the seeded piece stream had got to, so the run carries on with exactly the pieces an
// unbroken run would have had. It never changes how pieces are dealt.

import { sanitizeSessionGrid, type SavedGameSession } from '../GameEngine';
import { normalizeDealVersion, type DealVersion } from '../PRNG';
import type { ReplayAction } from '../ReplayValidator';

export const DAILY_RESUME_KEY = 'nx_daily_in_progress';

export interface DailyInProgress {
  /** The day this run belongs to (YYYYMMDD, UTC). */
  seed: number;
  dealVersion: DealVersion;
  /** The seeded stream's state when the run was saved (PRNG getSeed()). */
  prngState: number;
  gridSize: number;
  session: SavedGameSession;
  replay: ReplayAction[];
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null | undefined;

export function saveDailyInProgress(storage: Store, run: DailyInProgress): boolean {
  if (!storage) return false;
  try {
    storage.setItem(DAILY_RESUME_KEY, JSON.stringify(run));
    return true;
  } catch {
    return false;
  }
}

export function clearDailyInProgress(storage: Store): void {
  if (!storage) return;
  try {
    storage.removeItem(DAILY_RESUME_KEY);
  } catch {
    // storage blocked
  }
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The saved run for this day and board size, or null. A run from another day is removed. */
export function loadDailyInProgress(storage: Store, seed: number, gridSize: number): DailyInProgress | null {
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(DAILY_RESUME_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    clearDailyInProgress(storage);
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || parsed.seed !== seed) {
    // Yesterday's run, or something unreadable: it can't be finished any more
    clearDailyInProgress(storage);
    return null;
  }
  if (parsed.gridSize !== gridSize) return null;
  const s = parsed.session;
  const grid = s ? sanitizeSessionGrid(s.grid, gridSize, 'daily') : null;
  if (
    !grid || !isNum(parsed.prngState) || !Array.isArray(parsed.replay) || !Array.isArray(s.blocksInTray) ||
    !isNum(s.score) || !isNum(s.turnsPlayed) || !isNum(s.comboCount) || !isNum(s.sessionTime) ||
    !s.stats || typeof s.stats !== 'object' || !s.multiplier || typeof s.multiplier !== 'object'
  ) {
    clearDailyInProgress(storage);
    return null;
  }
  return {
    seed,
    dealVersion: normalizeDealVersion(parsed.dealVersion),
    prngState: parsed.prngState,
    gridSize,
    session: { ...s, grid, gameMode: 'daily', gridSize },
    replay: parsed.replay,
  };
}

/** The board size of today's Daily run that can still be carried on, or null. */
export function dailyInProgressSize(storage: Store, seed: number): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(DAILY_RESUME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.seed === seed && isNum(parsed.gridSize) ? parsed.gridSize : null;
  } catch {
    return null;
  }
}
