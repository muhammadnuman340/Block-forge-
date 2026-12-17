import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPlaceBlock,
  createEmptyGrid,
  evaluatePlacementMove,
  getRandomBlocks,
  SEEDED_BIG_AREA,
  SEEDED_MAX_BIG_PER_TRAY,
  type BlockShape,
} from '../GameEngine';
import { DEAL_VERSION, DEAL_VERSION_LEGACY, DEAL_VERSION_V2, normalizeDealVersion, setUsePRNG, type DealVersion } from '../PRNG';
import { validateDailyReplayDetailed, type ReplayAction } from '../ReplayValidator';
import { loadDailyInProgress, DAILY_RESUME_KEY } from '../game/dailyResume';

const area = (b: { grid: number[][] }) => b.grid.flat().filter(Boolean).length;
const isSolidSquare = (b: { grid: number[][] }) =>
  b.grid.length >= 3 && b.grid.length === b.grid[0].length && b.grid.every(r => r.every(Boolean));

function seededTrays(seed: number, version: DealVersion, size: number, trays: number, grid?: number[][]): BlockShape[][] {
  setUsePRNG(true, seed, version);
  const out: BlockShape[][] = [];
  try {
    for (let i = 0; i < trays; i++) out.push(getRandomBlocks(3, grid ?? createEmptyGrid(size), false, 0));
  } finally {
    setUsePRNG(false);
  }
  return out;
}

/** FNV-1a over the shapes of the first 40 trays, so a change to an old deal version shows up. */
function streamSignature(seed: number, version: DealVersion, size: number): string {
  const s = seededTrays(seed, version, size, 40)
    .map(t => t.map(b => b.grid.map(r => r.join('')).join('/') + (b.type === 'standard' ? '' : b.type)).join(','))
    .join(';');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16);
}

test('deal version 3 is current, and saved versions 1 and 2 are kept as they are', () => {
  assert.equal(DEAL_VERSION, 3);
  assert.equal(normalizeDealVersion(DEAL_VERSION_LEGACY), DEAL_VERSION_LEGACY);
  assert.equal(normalizeDealVersion(DEAL_VERSION_V2), DEAL_VERSION_V2);
  assert.equal(normalizeDealVersion(3), DEAL_VERSION);
  assert.equal(normalizeDealVersion(undefined), DEAL_VERSION);
});

test('deal version 2 deals exactly as in 1.7.0 before this change', () => {
  // Signatures taken from main at 9207dc8, before the seeded tray limits were added
  assert.equal(streamSignature(20261217, DEAL_VERSION_V2, 6), 'd1260440');
  assert.equal(streamSignature(20261217, DEAL_VERSION_V2, 8), '7a802ebe');
  assert.equal(streamSignature(20261217, DEAL_VERSION_V2, 10), '390beb8a');
});

test('a seeded tray holds at most one big piece (version 3), where version 2 often held two or three', () => {
  for (const size of [6, 8, 10]) {
    let v2Over = 0;
    for (let seed = 0; seed < 20; seed++) {
      for (const tray of seededTrays(20270000 + seed, DEAL_VERSION, size, 100)) {
        assert.ok(tray.filter(b => area(b) >= SEEDED_BIG_AREA).length <= SEEDED_MAX_BIG_PER_TRAY, `size ${size} seed ${seed}`);
      }
      v2Over += seededTrays(20270000 + seed, DEAL_VERSION_V2, size, 100)
        .filter(t => t.filter(b => area(b) >= SEEDED_BIG_AREA).length > SEEDED_MAX_BIG_PER_TRAY).length;
    }
    assert.ok(v2Over > 100, `version 2 on ${size}x${size} had ${v2Over} trays with two or more big pieces`);
  }
});

test('the solid 3x3 and 4x4 squares come less often in version 3 seeded trays', () => {
  const count = (v: DealVersion) => {
    let n = 0;
    for (let seed = 0; seed < 20; seed++) for (const t of seededTrays(20270500 + seed, v, 10, 100)) n += t.filter(isSolidSquare).length;
    return n;
  };
  const v2 = count(DEAL_VERSION_V2);
  const v3 = count(DEAL_VERSION);
  assert.ok(v3 < v2 * 0.75, `solid squares: version 2 ${v2}, version 3 ${v3}`);
});

test('version 3 seeded trays never depend on the board', () => {
  const crowded = createEmptyGrid(8);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r * 3 + c) % 4 !== 0 && r !== 7 && c !== 7) crowded[r][c] = 1;
  const shapes = (ts: BlockShape[][]) => ts.map(t => t.map(b => `${b.id}:${JSON.stringify(b.grid)}:${b.type}`));
  for (const seed of [20261217, 20270101, 7_002_900]) {
    assert.deepEqual(shapes(seededTrays(seed, DEAL_VERSION, 8, 30, crowded)), shapes(seededTrays(seed, DEAL_VERSION, 8, 30)));
  }
});

/** Plays a short Daily run (first piece that fits, first spot) and returns its replay and score. */
function playShortRun(seed: number, version: DealVersion, size: number) {
  setUsePRNG(true, seed, version);
  let grid = createEmptyGrid(size);
  let tray: (BlockShape | null)[] = getRandomBlocks(3, grid, false, 0);
  let score = 0, combo = 0, turns = 0, momentum = 0, pressure = 0;
  let multiplier = { active: false, duration: 0 };
  const actions: ReplayAction[] = [];
  try {
    for (let step = 0; step < 60; step++) {
      let move: { i: number; r: number; c: number } | null = null;
      for (let i = 0; i < tray.length && !move; i++) {
        const b = tray[i];
        if (!b) continue;
        for (let r = 0; r < size && !move; r++) for (let c = 0; c < size && !move; c++) {
          if (canPlaceBlock(grid, b, r, c)) move = { i, r, c };
        }
      }
      if (!move) break;
      const b = tray[move.i]!;
      const ev = evaluatePlacementMove({ grid, block: b, row: move.r, col: move.c, gridSize: size, gameMode: 'daily', comboCount: combo, turnsPlayed: turns, momentum, pressure, sessionTime: 0, multiplier });
      actions.push({ r: move.r, c: move.c, blockId: b.id, slotIndex: move.i, timestamp: step, scoreDelta: ev.pointsEarned });
      tray[move.i] = null;
      grid = ev.finalGrid; score += ev.pointsEarned; combo = ev.newCombo; turns = ev.newTurnsPlayed;
      momentum = ev.newMomentum; pressure = ev.newPressure; multiplier = ev.newMultiplier;
      if (tray.every(x => x === null)) tray = getRandomBlocks(3, grid, false, momentum);
    }
  } finally {
    setUsePRNG(false);
  }
  return { actions, score };
}

test('Daily replays check out under the deal version they were played with', () => {
  for (const version of [DEAL_VERSION, DEAL_VERSION_V2] as DealVersion[]) {
    for (const size of [6, 8, 10]) {
      const run = playShortRun(20261217, version, size);
      assert.ok(run.actions.length > 6);
      const outcome = validateDailyReplayDetailed(20261217, run.actions, run.score, size, 'daily', undefined, version);
      assert.equal(outcome.valid, true, `version ${version} ${size}x${size}: ${outcome.reason}`);
    }
  }
});

test('a Daily saved mid-run by the previous version carries on with deal version 2', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  storage.setItem(DAILY_RESUME_KEY, JSON.stringify({
    seed: 20261217,
    dealVersion: 2,
    prngState: 12345,
    gridSize: 8,
    session: {
      grid: createEmptyGrid(8), blocksInTray: [null, null, null], score: 0, turnsPlayed: 0, comboCount: 0,
      sessionTime: 0, stats: {}, multiplier: { active: false, duration: 0 },
    },
    replay: [],
  }));
  assert.equal(loadDailyInProgress(storage, 20261217, 8)?.dealVersion, DEAL_VERSION_V2);
});
