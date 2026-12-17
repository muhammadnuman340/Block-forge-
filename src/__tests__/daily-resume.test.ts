import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyGrid } from '../GameEngine';
import { gameRandom, getPRNGState, restorePRNGState, setUsePRNG, DEAL_VERSION } from '../PRNG';
import {
  DAILY_RESUME_KEY,
  clearDailyInProgress,
  dailyInProgressSize,
  loadDailyInProgress,
  saveDailyInProgress,
  type DailyInProgress,
} from '../game/dailyResume';

const memoryStore = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    has: (k: string) => m.has(k),
  };
};

const run = (seed: number, gridSize = 8): DailyInProgress => ({
  seed,
  dealVersion: DEAL_VERSION,
  prngState: 12345,
  gridSize,
  session: {
    gameMode: 'daily',
    gridSize,
    grid: createEmptyGrid(gridSize),
    score: 120,
    blocksInTray: [null, null, null],
    comboCount: 2,
    turnsPlayed: 4,
    momentum: 0,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    stats: { linesCleared: 1, blocksPlaced: 4, maxCombo: 2, megaClears: 0, isNewBest: false },
    sessionTime: 40,
  },
  replay: [],
});

test('a saved Daily run comes back for the same day and board size', () => {
  const s = memoryStore();
  assert.equal(saveDailyInProgress(s, run(20261217)), true);
  const back = loadDailyInProgress(s, 20261217, 8);
  assert.ok(back);
  assert.equal(back.session.score, 120);
  assert.equal(back.session.gameMode, 'daily');
  assert.equal(back.prngState, 12345);
  assert.equal(dailyInProgressSize(s, 20261217), 8);
});

test("yesterday's Daily run is dropped", () => {
  const s = memoryStore();
  saveDailyInProgress(s, run(20261216));
  assert.equal(loadDailyInProgress(s, 20261217, 8), null);
  assert.equal(s.has(DAILY_RESUME_KEY), false);
  assert.equal(dailyInProgressSize(s, 20261217), null);
});

test('a run for another board size is kept but not loaded', () => {
  const s = memoryStore();
  saveDailyInProgress(s, run(20261217, 10));
  assert.equal(loadDailyInProgress(s, 20261217, 8), null);
  assert.equal(s.has(DAILY_RESUME_KEY), true);
  assert.equal(dailyInProgressSize(s, 20261217), 10);
});

test('an unreadable save is removed', () => {
  const s = memoryStore();
  s.setItem(DAILY_RESUME_KEY, '{not json');
  assert.equal(loadDailyInProgress(s, 20261217, 8), null);
  assert.equal(s.has(DAILY_RESUME_KEY), false);
  clearDailyInProgress(s);
});

test('a resumed run draws the same pieces as an unbroken run', () => {
  setUsePRNG(true, 20261217);
  for (let i = 0; i < 7; i++) gameRandom();
  const saved = getPRNGState();
  const unbroken = Array.from({ length: 10 }, () => gameRandom());
  setUsePRNG(true, 999);
  gameRandom();
  restorePRNGState({ usePRNG: true, seed: saved.seed, dealVersion: saved.dealVersion });
  const resumed = Array.from({ length: 10 }, () => gameRandom());
  assert.deepEqual(resumed, unbroken);
  setUsePRNG(false);
});
