// Phase 1 of the Dec 14 2026 audit: stability and data integrity (game flow, saves, Hold, revive,
// Campaign power-ups and the obstacle counter).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readGameScreen } from './gameScreenSource';
import {
  buildSessionSnapshot,
  saveIsolatedSession,
  loadIsolatedSession,
  createUndoSnapshot,
  createEmptyGrid,
  createCampaignStageConfig,
  campaignGoalProgress,
  isCampaignGoalMet,
  countObstacles,
  countObstaclesCleared,
  executePowerUpAction,
  STONE_CELL_VALUE,
  VINE_CELL_VALUE,
  type BlockShape,
  type SessionSnapshotInput,
} from '../GameEngine';
import {
  isBoardActionLocked,
  hasAnyMoveLeft,
  isReviveAllowedInMode,
  reviveClearGrid,
  pressureAfterRevive,
  matchRewardTopUp,
  campaignPowerUpMoveCost,
  campaignMovesUsed,
} from '../game/gameFlow';

const read = (f: string) => f === 'GameBoard.tsx' ? readGameScreen() : fs.readFileSync(path.join(process.cwd(), 'src', f), 'utf8');

const piece = (id: string, grid: number[][]): BlockShape => ({ id, grid, color: 2, rarity: 'common', type: 'standard' } as BlockShape);
const single = piece('one', [[1]]);
const domino = piece('two', [[1, 1]]);

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    store,
  };
}

const idle = { isPaused: false, isGameOver: false, campaignWon: false, campaignOutOfMoves: false, clearingLines: { rows: [], cols: [] } };

// --- P0-1: Undo in the win window ------------------------------------------------------------

test('P0-1: Undo and power-ups are locked from the winning move until the stage-clear screen', () => {
  assert.equal(isBoardActionLocked(idle), false);
  assert.equal(isBoardActionLocked({ ...idle, campaignWon: true }), true, 'won, end screen on its way');
  assert.equal(isBoardActionLocked({ ...idle, campaignOutOfMoves: true }), true, 'out of moves, end screen on its way');
  assert.equal(isBoardActionLocked({ ...idle, clearingLines: { rows: [2], cols: [] } }), true, 'lines still clearing');
  assert.equal(isBoardActionLocked({ ...idle, isPaused: true }), true);
  assert.equal(isBoardActionLocked({ ...idle, isGameOver: true }), true);

  // Every way in goes through the lock: the power-up bar (Undo included), board-target taps and Hold
  const board = read('GameBoard.tsx');
  const slot = board.slice(board.indexOf('const handleActivatePowerUpSlot'));
  assert.match(slot.slice(0, 300), /if \(boardActionLocked\) return;/, 'power-up bar and Undo check the lock first');
  assert.ok(slot.indexOf('if (boardActionLocked) return;') < slot.indexOf("slotId === 'undo'"), 'the lock comes before Undo');
  assert.ok(board.includes('if (!activeTargetPowerUp || boardActionLocked) return;'), 'board-target power-ups check the lock');
  const hold = board.slice(board.indexOf('const handleHoldSwap'));
  assert.match(hold.slice(0, 200), /if \(boardActionLocked\) return;/, 'Hold checks the lock');
  assert.match(board, /campaignOutOfMoves: \(gameMode === 'level' \|\| gameMode === 'campaign'\) && campaignResult\.outOfMoves/);
});

// --- P0-3: Game over and the Hold slot -------------------------------------------------------

test('P0-3: the run is not over while the held piece fits and the swap is free', () => {
  // A full 4x4 board with one free square: the domino in the tray can't go anywhere, the held 1x1 can
  const grid = [
    [1, 1, 1, 1],
    [1, 1, 1, 1],
    [1, 1, 0, 1],
    [1, 1, 1, 1],
  ];
  const tray = [domino, null, null];
  assert.equal(hasAnyMoveLeft(grid, tray, { heldBlock: null, canSwap: true }), false, 'nothing held: game over');
  assert.equal(hasAnyMoveLeft(grid, tray, { heldBlock: single, canSwap: true }), true, 'held piece fits: keep playing');
  assert.equal(hasAnyMoveLeft(grid, tray, { heldBlock: single, canSwap: false }), false, 'swap already used this turn');
  assert.equal(hasAnyMoveLeft(grid, [single, null, null], { heldBlock: null, canSwap: false }), true, 'a tray piece fits');
  const full = grid.map(r => r.map(() => 1));
  const bomb = { ...single, id: 'b', type: 'bomb' } as BlockShape;
  assert.equal(hasAnyMoveLeft(full, [bomb, null, null], { heldBlock: null, canSwap: false }), true, 'special pieces always play');

  const board = read('GameBoard.tsx');
  assert.ok(board.includes('const canMove = hasAnyMoveLeft(grid, blocksInTray, {'), 'the game-over scan uses the Hold-aware check');
  assert.match(board, /freezeTimeRemaining, heldBlock, holdUsedThisTurn, holdAllowed\]\);/, 'the scan reruns when Hold changes');
});

// --- P1-6: Undo and the Hold slot ------------------------------------------------------------

test('P1-6: the undo snapshot keeps the Hold slot, so Undo after Hold cannot duplicate a piece', () => {
  const snap = createUndoSnapshot({
    grid: createEmptyGrid(4),
    tray: [domino, null, null],
    score: 0, comboCount: 0, turnsPlayed: 1, momentum: 0, pressure: 0,
    multiplier: { active: false, duration: 0 },
    dailyReplay: [],
    stats: { linesCleared: 0, blocksPlaced: 1, maxCombo: 0, megaClears: 0, isNewBest: false },
    heldBlock: null,
    holdUsedThisTurn: false,
    powerUpMoves: 2,
    obstaclesBroken: 5,
  });
  assert.equal(snap.heldBlock, null, 'nothing was held when the move was made');
  assert.equal(snap.holdUsedThisTurn, false);
  assert.equal(snap.powerUpMoves, 2);
  assert.equal(snap.obstaclesBroken, 5);

  const held = createUndoSnapshot({ ...snap, heldBlock: single, holdUsedThisTurn: true });
  assert.deepEqual(held.heldBlock, single);
  assert.notEqual(held.heldBlock, single, 'a copy, not the live piece');

  const board = read('GameBoard.tsx');
  assert.ok(board.includes('if (history.heldBlock !== undefined) setHeldBlock(history.heldBlock);'), 'Undo puts the Hold slot back');
  assert.ok(board.includes("if (typeof history.holdUsedThisTurn === 'boolean') setHoldUsedThisTurn(history.holdUsedThisTurn);"));
  const snaps = board.match(/createUndoSnapshot\(\{[\s\S]*?\}\)/g) ?? [];
  assert.ok(snaps.length >= 5);
  for (const s of snaps) {
    for (const key of ['heldBlock', 'holdUsedThisTurn', 'powerUpMoves', 'obstaclesBroken']) {
      assert.ok(s.includes(key), `every undo snapshot records ${key}`);
    }
  }
});

// --- P0-2: one save for every path ---------------------------------------------------------

const easierReplay = (): SessionSnapshotInput => ({
  gameMode: 'level',
  gridSize: 8,
  grid: createCampaignStageConfig(12, 8, { easier: true }).initialGrid.map(r => [...r]),
  score: 340,
  blocksInTray: [domino, null, single],
  comboCount: 1,
  turnsPlayed: 3,
  momentum: 40,
  pressure: 0,
  multiplier: { active: false, duration: 0 },
  stats: { linesCleared: 2, blocksPlaced: 3, maxCombo: 1, megaClears: 0, isNewBest: false },
  sessionTime: 75,
  neonStep: 0,
  campaignStage: 12,
  campaignEasier: true,
  vineMoves: 1,
  movesBack: 2,
  powerUpMoves: 1,
  obstaclesBroken: 4,
  heldBlock: single,
  holdUsedThisTurn: true,
  overdrive: { charge: 60, activeMovesLeft: 2, activations: 1 },
  freezeTimeRemaining: 7,
  continuesUsed: 1,
});

test('P0-2: a background save of an Easier replay stage comes back as the same stage and run', () => {
  const storage = memoryStorage();
  assert.equal(saveIsolatedSession(storage, buildSessionSnapshot(easierReplay())), true);
  const back = loadIsolatedSession(storage, 'level', 8);
  assert.ok(back, 'the save loads');
  assert.equal(back!.campaignStage, 12, 'same stage, not the saved pointer');
  assert.equal(back!.campaignEasier, true, 'still the Easier version');
  assert.equal(back!.vineMoves, 1);
  assert.equal(back!.movesBack, 2);
  assert.equal(back!.powerUpMoves, 1);
  assert.equal(back!.obstaclesBroken, 4);
  assert.deepEqual(back!.heldBlock, single, 'Hold slot kept');
  assert.equal(back!.holdUsedThisTurn, true);
  assert.deepEqual(back!.overdrive, { charge: 60, activeMovesLeft: 2, activations: 1 }, 'Power meter kept');
  assert.equal(back!.freezeTimeRemaining, 7, 'Freeze kept');
  assert.equal(back!.continuesUsed, 1, 'revives used kept');
  assert.equal(back!.score, 340);
  assert.equal(back!.stats.blocksPlaced, 3);
});

test('P0-2: saves from 1.6.0 (without the new fields) still load with safe defaults', () => {
  const storage = memoryStorage();
  const old = buildSessionSnapshot(easierReplay()) as unknown as Record<string, unknown>;
  for (const k of ['powerUpMoves', 'obstaclesBroken', 'heldBlock', 'holdUsedThisTurn', 'overdrive', 'freezeTimeRemaining', 'continuesUsed']) delete old[k];
  saveIsolatedSession(storage, old as any);
  const back = loadIsolatedSession(storage, 'level', 8)!;
  assert.equal(back.campaignStage, 12);
  assert.equal(back.powerUpMoves, 0);
  assert.equal(back.obstaclesBroken, undefined, 'no count: the board decides the progress');
  assert.equal(back.heldBlock, null);
  assert.equal(back.holdUsedThisTurn, false);
  assert.deepEqual(back.overdrive, { charge: 0, activeMovesLeft: 0, activations: 0 });
  assert.equal(back.freezeTimeRemaining, 0);
  assert.equal(back.continuesUsed, 0);
});

test('P0-2: bad values in a save are cleaned, and Hold is dropped in modes without it', () => {
  const storage = memoryStorage();
  const bad = { ...buildSessionSnapshot(easierReplay()), heldBlock: { id: 'x' }, overdrive: { charge: 900, activeMovesLeft: -3, activations: 'a' }, freezeTimeRemaining: -5, continuesUsed: 99 };
  saveIsolatedSession(storage, bad as any);
  const back = loadIsolatedSession(storage, 'level', 8)!;
  assert.equal(back.heldBlock, null);
  assert.deepEqual(back.overdrive, { charge: 100, activeMovesLeft: 0, activations: 0 });
  assert.equal(back.freezeTimeRemaining, 0);
  assert.equal(back.continuesUsed, 5);

  const hardcore = buildSessionSnapshot({ ...easierReplay(), gameMode: 'hardcore', grid: createEmptyGrid(8) });
  saveIsolatedSession(storage, hardcore);
  const hc = loadIsolatedSession(storage, 'hardcore', 8)!;
  assert.equal(hc.heldBlock, null, 'Hardcore has no Hold slot');
  assert.equal(hc.campaignStage, undefined, 'Campaign fields only in Campaign');
});

test('P0-2: autosave, Save and Exit and the background save all write the same full snapshot', () => {
  const board = read('GameBoard.tsx');
  const calls = board.match(/saveIsolatedSession\(localStorage, [^)]*\)/g) ?? [];
  assert.equal(calls.length, 3, 'three save paths');
  for (const c of calls) assert.match(c, /currentSessionSnapshot\(\)|sessionSnapshotRef\.current\(\)/);
  const bg = board.slice(board.indexOf('const handleLifecycleBackground'));
  assert.ok(bg.slice(0, 600).includes('saveIsolatedSession(localStorage, sessionSnapshotRef.current());'), 'background save reads the latest full snapshot');
  assert.ok(board.includes('setHeldBlock(restored.heldBlock ?? null);'), 'restore brings Hold back');
  assert.ok(board.includes('setContinuesUsed(restored.continuesUsed ?? 0);'), 'restore brings revives used back');
});

// --- P1-3 and P1-4: revive rules -----------------------------------------------------------

test('P1-3 and P1-4: no revive in Weekly; Survival pressure resets; Campaign obstacles survive a revive', () => {
  assert.equal(isReviveAllowedInMode('weekly'), false);
  assert.equal(isReviveAllowedInMode('daily'), false);
  assert.equal(isReviveAllowedInMode('puzzle'), false);
  assert.equal(isReviveAllowedInMode('hardcore'), false);
  assert.equal(isReviveAllowedInMode('classic'), true);
  assert.equal(isReviveAllowedInMode('survival'), true);
  assert.equal(isReviveAllowedInMode('level'), true);

  assert.equal(pressureAfterRevive('survival', 100), 0);
  assert.equal(pressureAfterRevive('classic', 30), 30);

  const grid = createEmptyGrid(8).map(r => r.map(() => 3));
  grid[3][3] = STONE_CELL_VALUE;
  const campaign = reviveClearGrid(grid, 'level');
  assert.equal(campaign[3][3], STONE_CELL_VALUE, 'the stone stays');
  assert.equal(campaign[4][4], 0, 'blocks in the middle are cleared');
  assert.equal(campaign[0][0], 3, 'the edge is untouched');
  const classic = reviveClearGrid(grid, 'classic');
  assert.equal(classic[3][3], 0);
  assert.equal(grid[4][4], 3, 'the input board is not changed');

  const overlays = read('game/GameOverlays.tsx');
  assert.ok(overlays.includes('isReviveAllowedInMode(gameMode)'), 'the Continue button follows the same rule');
  const board = read('GameBoard.tsx');
  assert.ok(board.includes('if (!isReviveAllowedInMode(gameMode)) return;'));
  assert.ok(board.includes('setPressure(p => pressureAfterRevive(gameMode, p));'));
});

test('P1-4: a revived run is paid for its new score when it ends again, and never twice', () => {
  const opts = { baseBonus: 10, coinBoost: false, pointScale: 1 };
  const first = matchRewardTopUp(500, { score: 0, coins: 0 }, opts);
  assert.deepEqual(first, { xp: 500, coins: 60, paid: { score: 500, coins: 60 } });
  const again = matchRewardTopUp(500, first.paid, opts);
  assert.equal(again.xp, 0, 'a re-render pays nothing more');
  assert.equal(again.coins, 0);
  const afterRevive = matchRewardTopUp(800, first.paid, opts);
  assert.deepEqual(afterRevive, { xp: 300, coins: 30, paid: { score: 800, coins: 90 } }, 'only the 300 new points');
  assert.equal(first.coins + afterRevive.coins, matchRewardTopUp(800, { score: 0, coins: 0 }, opts).coins, 'same total as one run to 800');
  assert.equal(matchRewardTopUp(0, { score: 0, coins: 0 }, opts).coins, 0, 'no score, no pay');
  const boosted = matchRewardTopUp(500, { score: 0, coins: 0 }, { ...opts, coinBoost: true });
  assert.equal(boosted.coins, Math.ceil(60 * 1.05));
});

// --- P1-2: power-ups in Campaign -----------------------------------------------------------

const base = {
  tray: [single, null, null] as (BlockShape | null)[],
  score: 0, comboCount: 0, momentum: 0, pressure: 0,
  multiplier: { active: false, duration: 0 }, freezeTimeRemaining: 0,
};

test('P1-2: Board wipe is off in Campaign, and breaking obstacles with a power-up uses a move', () => {
  const grid = createEmptyGrid(8);
  grid[0][0] = STONE_CELL_VALUE;
  grid[7][7] = 3;
  const wipe = executePowerUpAction({ ...base, powerUpId: 'reality_reset', grid, gameMode: 'level' });
  assert.equal(wipe.valid, false, 'no wipe in Campaign');
  assert.equal(executePowerUpAction({ ...base, powerUpId: 'reality_reset', grid, gameMode: 'classic' }).valid, true, 'still fine elsewhere');

  const onStone = executePowerUpAction({ ...base, powerUpId: 'hammer', grid, gameMode: 'level', targetRow: 0, targetCol: 0 });
  assert.equal(onStone.valid, true);
  assert.equal(campaignPowerUpMoveCost('level', grid, onStone.grid), 1, 'Hammer on a stone uses a move');
  const onBlock = executePowerUpAction({ ...base, powerUpId: 'hammer', grid, gameMode: 'level', targetRow: 7, targetCol: 7 });
  assert.equal(campaignPowerUpMoveCost('level', grid, onBlock.grid), 0, 'Hammer on a placed block is free');
  assert.equal(campaignPowerUpMoveCost('classic', grid, onStone.grid), 0, 'only Campaign counts moves');
  assert.equal(campaignMovesUsed(10, 2, 1), 9);

  // Phoenix is a rescue: it clears the middle but leaves obstacles, like a revive
  const mid = createEmptyGrid(8).map(r => r.map(() => 3));
  mid[4][4] = STONE_CELL_VALUE;
  const phoenix = executePowerUpAction({ ...base, powerUpId: 'phoenix', grid: mid, gameMode: 'level' });
  assert.equal(phoenix.valid, true);
  assert.equal(phoenix.grid[4][4], STONE_CELL_VALUE);
  assert.equal(phoenix.grid[3][3], 0);

  const board = read('GameBoard.tsx');
  assert.equal((board.match(/const powerUpMoveCost = campaignPowerUpMoveCost\(gameMode, grid, res\.grid\);/g) ?? []).length, 2, 'both power-up paths count the move');
  assert.ok(board.includes('campaignConfig.moveLimit - campaignMovesUsed(stats.blocksPlaced, movesBack, powerUpMoves)'), 'moves left on the HUD include power-up moves');
});

// --- P1-9: the obstacle counter ------------------------------------------------------------

test('P1-9: the obstacle goal counts broken obstacles, so a growing vine cannot push it back', () => {
  const cfg = createCampaignStageConfig(3, 8);
  assert.equal(cfg.goal.kind, 'obstacles');
  const target = cfg.goal.target;
  const p = { score: 0, lines: 0, bestCombo: 0 };

  // Break 3, then a vine grows on an empty square: the board has as many left as after 2 breaks
  const board = cfg.initialGrid.map(r => [...r]);
  let broken = 0;
  outer: for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (countObstacles([[board[r][c]]]) === 1) { board[r][c] = 0; broken++; if (broken === 3) break outer; }
  }
  const before = campaignGoalProgress(cfg, { ...p, grid: board, obstaclesBroken: 3 });
  assert.equal(before.current, 3);
  const grown = board.map(r => [...r]);
  outer2: for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (grown[r][c] === 0) { grown[r][c] = VINE_CELL_VALUE; break outer2; }
  assert.equal(countObstacles(grown), countObstacles(board) + 1);
  assert.equal(campaignGoalProgress(cfg, { ...p, grid: grown, obstaclesBroken: 3 }).current, 3, 'the counter holds');
  assert.equal(campaignGoalProgress(cfg, { ...p, grid: grown }).current, 2, 'old behaviour, for comparison');

  assert.equal(isCampaignGoalMet(cfg, { ...p, grid: grown, obstaclesBroken: target }), true, 'breaking as many as the goal wins');
  assert.equal(isCampaignGoalMet(cfg, { ...p, grid: createEmptyGrid(8), obstaclesBroken: 0 }), true, 'a clear board always wins');

  // A break is an obstacle square that stopped being one; new stone or vines are not breaks
  const a = createEmptyGrid(4); a[0][0] = STONE_CELL_VALUE; a[1][1] = VINE_CELL_VALUE;
  const b = createEmptyGrid(4); b[1][1] = VINE_CELL_VALUE; b[2][2] = VINE_CELL_VALUE;
  assert.equal(countObstaclesCleared(a, b), 1, 'the stone went; the new vine is not a break');

  const gb = read('GameBoard.tsx');
  assert.ok(gb.includes('if (cleared > 0) setObstaclesBroken(n => n + cleared);'), 'every break adds to the count');
});
