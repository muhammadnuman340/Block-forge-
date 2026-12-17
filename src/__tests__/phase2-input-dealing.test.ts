// Phase 2 of the Dec 14 2026 audit: input, dealing and saves.
// Multi-touch drag (P0-4), fair trays (P1-1, P1-7), the Daily seed fixed at game start (P1-5),
// a stronger seeded PRNG with old Daily replays still valid, storage that never throws, and
// save upgrades instead of deletes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  setUsePRNG,
  getPRNGState,
  gameRandom,
  PRNG,
  DEAL_VERSION,
  DEAL_VERSION_LEGACY,
} from '../PRNG';
import {
  createEmptyGrid,
  getRandomBlocks,
  canPlaceBlock,
  placeBlock,
  checkLines,
  trayVerdict,
  MAX_SAME_SHAPE_PER_TRAY,
  migrateSessionSave,
  loadIsolatedSession,
  saveIsolatedSession,
  getSessionStorageKey,
  SESSION_SCHEMA_VERSION,
  type BlockShape,
} from '../GameEngine';
import {
  validateDailyReplayDetailed,
  validateStoredDailyReplay,
  packDailyReplay,
  unpackDailyReplay,
  type ReplayAction,
} from '../ReplayValidator';
import { isTrayPlayable, toFairnessPiece } from '../game/trayFairness';
import { canStartPointerDrag, isDragPointer, shouldCancelOnLostCapture } from '../game/pointerGate';
import { safeGetItem, safeSetItem, safeRemoveItem, safeGetJson } from '../safeStorage';

class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  throwOnRead = false;
  throwOnWrite = false;
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { if (this.throwOnRead) throw new Error('read blocked'); return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { if (this.throwOnWrite) throw new Error('QuotaExceededError'); this.m.set(k, String(v)); }
  removeItem(k: string) { if (this.throwOnWrite) throw new Error('write blocked'); this.m.delete(k); }
}

const shapeKey = (b: BlockShape | null) => (b ? `${b.type ?? 'standard'}:${JSON.stringify(b.grid)}` : 'empty');

// ---------- PRNG ----------

test('PRNG version 1 is the original LCG, number for number', () => {
  const seed = 20261214;
  let state = seed % 233280;
  const expected = Array.from({ length: 20 }, () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  });
  setUsePRNG(true, seed, DEAL_VERSION_LEGACY);
  const got = expected.map(() => gameRandom());
  setUsePRNG(false);
  assert.deepEqual(got, expected);
});

test('PRNG version 2: repeatable, gives the seed back, nearby dates give unrelated streams', () => {
  const run = (seed: number) => {
    setUsePRNG(true, seed);
    const out = Array.from({ length: 50 }, () => gameRandom());
    setUsePRNG(false);
    return out;
  };
  assert.deepEqual(run(20261214), run(20261214));
  setUsePRNG(false, 98765);
  assert.equal(getPRNGState().seed, 98765);
  assert.equal(getPRNGState().dealVersion, DEAL_VERSION);

  const a = run(20261214), b = run(20261215);
  assert.notDeepEqual(a.slice(0, 5), b.slice(0, 5));
  // Well spread: 10,000 draws land in all ten tenths, none badly over- or under-filled
  const p = new PRNG(20261214);
  const bins = new Array(10).fill(0);
  for (let i = 0; i < 10000; i++) {
    const v = p.next();
    assert.ok(v >= 0 && v < 1);
    bins[Math.floor(v * 10)]++;
  }
  for (const n of bins) assert.ok(n > 850 && n < 1150, `bin ${n}`);
});

// ---------- Daily replays across the version change ----------

function recordLegacyDaily(seed: number): { actions: ReplayAction[]; score: number } {
  // A short Daily as 1.6.0 played it: version 1 dealing, first piece placed in the first spot it fits
  setUsePRNG(true, seed, DEAL_VERSION_LEGACY);
  const grid = createEmptyGrid(8);
  const tray = getRandomBlocks(3, grid, false, 0);
  setUsePRNG(false);
  const actions: ReplayAction[] = [];
  let t = 100;
  let g = grid;
  tray.forEach((b, slot) => {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if (actions.length === slot && canPlaceBlock(g, b, r, c)) {
        actions.push({ type: 'place', r, c, blockId: b.id, slotIndex: slot, timestamp: (t += 100) });
        g = checkLines(placeBlock(g, b, r, c)).grid;
      }
    }
  });
  const probe = validateDailyReplayDetailed(seed, actions, 0, 8, 'daily', undefined, DEAL_VERSION_LEGACY);
  return { actions, score: probe.computedScore };
}

test('A Daily replay saved by 1.6.0 (a bare array) still validates with the old dealer', () => {
  const seed = 20261101;
  const { actions, score } = recordLegacyDaily(seed);
  assert.equal(actions.length, 3);
  assert.ok(score > 0);
  const oldFormat = JSON.stringify(actions);
  assert.equal(validateStoredDailyReplay(seed, oldFormat, score).valid, true);
  assert.equal(unpackDailyReplay(JSON.parse(oldFormat))?.dealVersion, DEAL_VERSION_LEGACY);
  // A wrong score is still caught
  assert.equal(validateStoredDailyReplay(seed, oldFormat, score + 1).valid, false);
});

test('A new Daily replay is saved with its deal version and validates', () => {
  const seed = 20261214;
  setUsePRNG(true, seed);
  const tray = getRandomBlocks(3, createEmptyGrid(8), false, 0);
  setUsePRNG(false);
  const b = tray[0];
  let spot: { r: number; c: number } | null = null;
  for (let r = 0; r < 8 && !spot; r++) for (let c = 0; c < 8 && !spot; c++) if (canPlaceBlock(createEmptyGrid(8), b, r, c)) spot = { r, c };
  const actions: ReplayAction[] = [{ type: 'place', r: spot!.r, c: spot!.c, blockId: b.id, slotIndex: 0, timestamp: 100 }];
  const { computedScore } = validateDailyReplayDetailed(seed, actions, 0, 8, 'daily');
  const stored = JSON.stringify(packDailyReplay(actions, DEAL_VERSION));
  assert.equal(JSON.parse(stored).dealVersion, DEAL_VERSION);
  assert.equal(validateStoredDailyReplay(seed, stored, computedScore).valid, true);
  assert.equal(unpackDailyReplay('not a replay'), null);
});

test('Version 1 dealing is unchanged: the same trays as 1.6.0 for a fixed seed', () => {
  // Recorded from the Phase 1 branch (266b47a) with the same calls
  const expected = [
    'standard:[[0,1],[1,1]]|standard:[[1]]|standard:[[0,0,1],[0,0,1],[1,1,1]]',
    'standard:[[1,1,1,1,1]]|standard:[[0,1,0],[1,1,1]]|standard:[[1,1,1]]',
    'standard:[[1],[1]]|standard:[[0,1,0],[1,1,1],[0,1,0]]|standard:[[1,1,1,1]]',
  ];
  setUsePRNG(true, 20260101, DEAL_VERSION_LEGACY);
  const g = createEmptyGrid(8);
  const got: string[] = [];
  for (let t = 0; t < 3; t++) {
    got.push(getRandomBlocks(3, g, false, t * 7).map(shapeKey).join('|'));
    const r = (20260101 * 31 + t * 17) % 8, c = (20260101 * 7 + t * 5) % 8;
    for (let k = 0; k < 6; k++) g[(r + k) % 8][(c + k * 3) % 8] = 1;
  }
  setUsePRNG(false);
  assert.deepEqual(got, expected);
});

test('The Daily seed is fixed when the run starts, not read again at game over (P1-5)', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src', 'GameBoard.tsx'), 'utf8');
  const gameOver = src.slice(src.indexOf('// GAME OVER'), src.indexOf('// Economy rewards via EconomyManager'));
  assert.ok(gameOver.includes('dailyRunRef.current'), 'game over uses the seed stored at start');
  assert.ok(!gameOver.includes('getDailySeed()'), 'game over must not read the date again');
  assert.ok(gameOver.includes('packDailyReplay('), 'the replay is saved with its deal version');
  // The only places that read the date are the run start, the ref's first value and the
  // check for a saved run of today's Daily when the game opens
  const reads = src.split('getDailySeed()').length - 1;
  assert.equal(reads, 3);
  assert.ok(src.includes("loadDailyInProgress(localStorage, getDailySeed(), gridSize)"));
});

// ---------- Fair trays ----------

test('The 3-piece check lets lines clear between pieces', () => {
  // Full board but for the top four squares of the right-hand column
  const g = createEmptyGrid(8).map(row => row.map(() => 1));
  for (let r = 0; r < 4; r++) g[r][7] = 0;
  const bar4 = toFairnessPiece([[1], [1], [1], [1]]);
  const bar5 = toFairnessPiece([[1], [1], [1], [1], [1]]);
  const dot = toFairnessPiece([[1]]);
  // The 5-bar fits only after the 4-bar fills the column and clears it
  const res = isTrayPlayable(g, [bar5, dot, bar4]);
  assert.equal(res.playable, true);
  assert.equal(res.unknown, false);
  // Two dots get there too: one clears row 0, the other then fills and clears column 0
  assert.equal(isTrayPlayable(g, [bar5, dot, dot]).playable, true);
  // With nothing that fits the 1-wide gap there is no way in
  const square = toFairnessPiece([[1, 1], [1, 1]]);
  assert.equal(isTrayPlayable(g, [bar5, square, square]).playable, false);
});

test('A dead board is reported dead; a search that runs out of budget says it is unsure', () => {
  const g = createEmptyGrid(8).map(row => row.map(() => 1));
  g[0][0] = 0;
  const domino = toFairnessPiece([[1, 1]]);
  assert.equal(isTrayPlayable(g, [domino, domino, domino]).playable, false);
  const open = createEmptyGrid(8);
  const small = toFairnessPiece([[1]]);
  const res = isTrayPlayable(open, [small, toFairnessPiece([[1, 1]]), toFairnessPiece([[1], [1]])], { budget: 1 });
  assert.equal(res.unknown, true);
  assert.equal(res.playable, true);
});

function crowdedBoard(seed: number, size = 8): number[][] {
  // Random play until about 70% full, with its own small generator (does not touch the game's)
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  let g = createEmptyGrid(size);
  const shapes = [[[1]], [[1, 1]], [[1], [1]], [[1, 1], [1, 1]], [[1, 1, 1]], [[1, 0], [1, 1]]];
  for (let n = 0; n < 400; n++) {
    const filled = g.flat().filter(v => v !== 0).length;
    if (filled >= size * size * 0.7) break;
    const b = { id: 'x', grid: shapes[Math.floor(rnd() * shapes.length)], color: 1 } as BlockShape;
    const r = Math.floor(rnd() * size), c = Math.floor(rnd() * size);
    if (canPlaceBlock(g, b, r, c)) g = checkLines(placeBlock(g, b, r, c)).grid;
  }
  return g;
}

test('Trays on crowded boards can always be played in some order (unseeded modes)', () => {
  for (let i = 0; i < 150; i++) {
    const g = crowdedBoard(1000 + i);
    const tray = getRandomBlocks(3, g, false, 0);
    assert.notEqual(trayVerdict(g, tray), 'dead', `board ${i}`);
  }
});

test('Daily trays are the same for every player, whatever their board', () => {
  const deal = (board: (i: number) => number[][]) => {
    setUsePRNG(true, 20261214);
    const out = [0, 1, 2, 3, 4, 5].map(i => getRandomBlocks(3, board(i), false, 0).map(shapeKey).join('|'));
    setUsePRNG(false);
    return out;
  };
  const empty = deal(() => createEmptyGrid(8));
  assert.deepEqual(deal(i => crowdedBoard(50 + i)), empty);
  assert.deepEqual(deal(i => crowdedBoard(900 + i)), empty);
});

test(`No tray holds more than ${MAX_SAME_SHAPE_PER_TRAY} of one shape`, () => {
  const g = createEmptyGrid(8);
  for (let i = 0; i < 3000; i++) {
    const tray = getRandomBlocks(3, g, false, 0);
    const counts = new Map<string, number>();
    for (const b of tray) counts.set(shapeKey(b), (counts.get(shapeKey(b)) ?? 0) + 1);
    assert.ok(Math.max(...counts.values()) <= MAX_SAME_SHAPE_PER_TRAY, tray.map(shapeKey).join(' '));
  }
  setUsePRNG(true, 20261214);
  for (let i = 0; i < 3000; i++) {
    const tray = getRandomBlocks(3, g, false, 0);
    const counts = new Map<string, number>();
    for (const b of tray) counts.set(shapeKey(b), (counts.get(shapeKey(b)) ?? 0) + 1);
    assert.ok(Math.max(...counts.values()) <= MAX_SAME_SHAPE_PER_TRAY);
  }
  setUsePRNG(false);
});

test('Seeded trays are repeatable', () => {
  const deal = () => {
    setUsePRNG(true, 20261214);
    const out = [0, 1, 2, 3, 4].map(i => getRandomBlocks(3, crowdedBoard(50 + i), false, 0).map(shapeKey).join('|'));
    setUsePRNG(false);
    return out;
  };
  assert.deepEqual(deal(), deal());
});

// ---------- Multi-touch ----------

test('Only the finger that picked a piece up can move or drop it (P0-4)', () => {
  // Nothing held: a primary touch or a left click starts a drag
  assert.equal(canStartPointerDrag({ pointerId: 1, isPrimary: true, button: 0 }, null), true);
  // A second finger, a right click, or a second touch on the tray while a piece is held does not
  assert.equal(canStartPointerDrag({ pointerId: 2, isPrimary: false, button: 0 }, null), false);
  assert.equal(canStartPointerDrag({ pointerId: 1, isPrimary: true, button: 2 }, null), false);
  assert.equal(canStartPointerDrag({ pointerId: 3, isPrimary: true, button: 0 }, 1), false);

  // While finger 1 drags, finger 2's moves and lift are ignored
  assert.equal(isDragPointer({ pointerId: 1 }, 1), true);
  assert.equal(isDragPointer({ pointerId: 2 }, 1), false);
  // A keyboard pick-up has no finger: its synthetic pointerup still drops the piece
  assert.equal(isDragPointer({ pointerId: 0, isPrimary: false }, null), true);
});

test('Losing pointer capture cancels only when the tray loses the dragging finger', () => {
  assert.equal(shouldCancelOnLostCapture({ pointerId: 1 }, 1, true), true);
  // The browser's own touch capture moving off the piece is not a cancel
  assert.equal(shouldCancelOnLostCapture({ pointerId: 1 }, 1, false), false);
  // Another finger, or the normal release after pointerup (drag already ended)
  assert.equal(shouldCancelOnLostCapture({ pointerId: 2 }, 1, true), false);
  assert.equal(shouldCancelOnLostCapture({ pointerId: 1 }, null, true), false);
});

test('GameBoard wires the pointer gate into the drag', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src', 'GameBoard.tsx'), 'utf8');
  assert.ok(src.includes('canStartPointerDrag(e, activePointerIdRef.current)'));
  assert.ok(src.includes('setPointerCapture(e.pointerId)'));
  // Phase 4: the window listeners live in game/useDragPointer.ts and call the drag's handlers
  const hook = fs.readFileSync(path.join(process.cwd(), 'src', 'game', 'useDragPointer.ts'), 'utf8');
  assert.ok(src.includes('lostCapture: handleLostCapture'));
  assert.ok(hook.includes("window.addEventListener('lostpointercapture', lost)"));
  assert.ok(hook.includes("window.removeEventListener('lostpointercapture', lost)"));
  const moveStart = src.indexOf('const handlePointerMove = (e: PointerEvent) => {');
  assert.ok(src.slice(moveStart, moveStart + 200).includes('isDragPointer(e, activePointerIdRef.current)'));
  // Pausing mid-drag puts the piece back, so a stale finger cannot block the next touch
  assert.ok(src.includes('if ((isPaused || isGameOver) && activePointerIdRef.current !== null)'));
  const upStart = src.indexOf('const handlePointerUp = (e: PointerEvent) => {');
  assert.ok(src.slice(upStart, upStart + 200).includes('isDragPointer(e, activePointerIdRef.current)'));
});

// ---------- Storage ----------

test('Storage helpers never throw', () => {
  const st = new MemoryStorage();
  assert.equal(safeSetItem('a', '1', st), true);
  assert.equal(safeGetItem('a', st), '1');
  assert.deepEqual(safeGetJson('missing', { x: 1 }, st), { x: 1 });
  st.setItem('bad', '{not json');
  assert.deepEqual(safeGetJson('bad', [], st), []);
  st.throwOnWrite = true;
  assert.equal(safeSetItem('a', '2', st), false);
  assert.doesNotThrow(() => safeRemoveItem('a', st));
  st.throwOnRead = true;
  assert.equal(safeGetItem('a', st), null);
  assert.equal(safeSetItem('a', '1', null), false);
  assert.equal(safeGetItem('a', null), null);
});

test('Settings, theme equip and Daily/Weekly results write through the safe helpers', () => {
  const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'src', f), 'utf8');
  assert.equal(/localStorage\.(get|set)Item/.test(read('SettingsSystem.tsx')), false);
  const themes = read('ThemesSystem.tsx');
  assert.ok(themes.includes("safeSetItem('nx_active_theme', theme.id)"));
  const board = read('GameBoard.tsx');
  assert.equal(board.includes('localStorage.setItem('), false);
});

// ---------- Save upgrades ----------

test('Saves are upgraded, not deleted; a save from a newer game is kept', () => {
  assert.deepEqual(migrateSessionSave({ score: 5 }), { status: 'ok', save: { score: 5, schemaVersion: 1 } });
  assert.equal(migrateSessionSave({ schemaVersion: SESSION_SCHEMA_VERSION }).status, 'ok');
  assert.equal(migrateSessionSave({ schemaVersion: SESSION_SCHEMA_VERSION + 1 }).status, 'future');
  assert.equal(migrateSessionSave({ schemaVersion: 'abc' }).status, 'invalid');
  assert.equal(migrateSessionSave({ schemaVersion: -1 }).status, 'invalid');

  // A two-step chain (as when the format next changes) runs in order
  const chain = { 0: (s: any) => ({ ...s, schemaVersion: 1 }), 1: (s: any) => ({ ...s, schemaVersion: 2, added: true }) };
  const up = migrateSessionSave({ score: 1 }, chain, 2);
  assert.equal(up.status, 'ok');
  assert.deepEqual(up.status === 'ok' && up.save, { score: 1, schemaVersion: 2, added: true });
  // A missing step or a step that does not move the version forward is refused
  assert.equal(migrateSessionSave({ schemaVersion: 1 }, { 0: chain[0] }, 2).status, 'invalid');
  assert.equal(migrateSessionSave({ schemaVersion: 1 }, { 1: (s: any) => s }, 2).status, 'invalid');
});

test('Loading: an old save without a version loads, a newer one stays on disk, junk is removed', () => {
  const st = new MemoryStorage();
  const key = getSessionStorageKey('classic', 8);
  const base = {
    gameMode: 'classic', gridSize: 8, grid: createEmptyGrid(8), score: 321,
    blocksInTray: [{ id: 'b1', grid: [[1]], color: 1 }, null, null],
  };
  st.setItem(key, JSON.stringify(base));
  const loaded = loadIsolatedSession(st, 'classic', 8);
  assert.equal(loaded?.score, 321);
  assert.equal(loaded?.schemaVersion, SESSION_SCHEMA_VERSION);

  st.setItem(key, JSON.stringify({ ...base, schemaVersion: SESSION_SCHEMA_VERSION + 5 }));
  assert.equal(loadIsolatedSession(st, 'classic', 8), null);
  assert.notEqual(st.getItem(key), null);

  st.setItem(key, JSON.stringify({ ...base, schemaVersion: 'x' }));
  assert.equal(loadIsolatedSession(st, 'classic', 8), null);
  assert.equal(st.getItem(key), null);

  // Saving still writes the current version
  assert.equal(saveIsolatedSession(st, { ...base, blocksInTray: base.blocksInTray as any, comboCount: 0, turnsPlayed: 0, momentum: 0, pressure: 0, multiplier: { active: false, duration: 0 }, stats: { linesCleared: 0, blocksPlaced: 0, maxCombo: 0, megaClears: 0, isNewBest: false }, sessionTime: 0 }), true);
  assert.equal(JSON.parse(st.getItem(key)!).schemaVersion, SESSION_SCHEMA_VERSION);
});
