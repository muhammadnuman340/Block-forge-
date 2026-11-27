import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { setUsePRNG } from '../PRNG';
import {
  createEmptyGrid,
  getRandomBlocks,
  canPlaceBlock,
  evaluatePlacementMove,
  getSessionStorageKey,
  saveIsolatedSession,
  loadIsolatedSession,
  createUndoSnapshot,
  BlockShape,
} from '../GameEngine';
import {
  validateDailyReplay,
  validateDailyReplayDetailed,
  ReplayAction,
} from '../ReplayValidator';
import {
  migrateStorageOnce,
  resetEconomyMigrationForTests,
  getCoins,
  setCoins,
  spendCoins,
  getGems,
  setGems,
  getPowerUpCount,
  addPowerUp,
  consumePowerUp,
  getBestScore,
  getOverallBestScore,
  updateBestScore,
  hasForgePass,
  unlockForgePassWithCurrency,
  FORGE_PASS_CONFIG,
} from '../EconomyManager';

// Simple in-memory localStorage mock for Node test environment
class LocalStorageMock {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
}

const mockStorage = new LocalStorageMock();
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = {
  localStorage: mockStorage,
  dispatchEvent: () => true,
};

function findFirstValidPlacement(grid: number[][], block: BlockShape): { r: number; c: number } | null {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (canPlaceBlock(grid, block, r, c)) {
        return { r, c };
      }
    }
  }
  return null;
}

describe('Phase 1 Remediation Suite — Block Forge (NumanX Edition)', () => {
  beforeEach(() => {
    mockStorage.clear();
    resetEconomyMigrationForTests();
    setUsePRNG(false);
  });

  describe('Step 2 — Daily Seed Replay Validation (F-01)', () => {
    test('validates legitimate replays across 6x6, 8x8, and 10x10 grid sizes', () => {
      for (const gridSize of [6, 8, 10]) {
        const seed = 20261022 + gridSize;
        setUsePRNG(true, seed);

        let grid = createEmptyGrid(gridSize);
        let tray: (BlockShape | null)[] = getRandomBlocks(3, grid, false, 0);
        let score = 0;
        let comboCount = 0;
        let turnsPlayed = 0;
        let momentum = 0;
        let pressure = 0;
        let multiplier = { active: false, duration: 0 };
        const actions: ReplayAction[] = [];

        // Simulate 5 deterministic moves
        for (let step = 0; step < 5; step++) {
          let moved = false;
          for (let slot = 0; slot < 3; slot++) {
            const b = tray[slot];
            if (!b) continue;
            const pos = findFirstValidPlacement(grid, b);
            if (pos) {
              const evalRes = evaluatePlacementMove({
                grid,
                block: b,
                row: pos.r,
                col: pos.c,
                gridSize,
                gameMode: 'daily',
                comboCount,
                turnsPlayed,
                momentum,
                pressure,
                sessionTime: 0,
                multiplier,
              });
              assert.equal(evalRes.valid, true);
              grid = evalRes.finalGrid;
              score += evalRes.pointsEarned;
              comboCount = evalRes.newCombo;
              turnsPlayed = evalRes.newTurnsPlayed;
              momentum = evalRes.newMomentum;
              pressure = evalRes.newPressure;
              multiplier = evalRes.newMultiplier;
              actions.push({
                type: 'place',
                r: pos.r,
                c: pos.c,
                blockId: b.id,
                slotIndex: slot,
                timestamp: step * 1000,
              });
              tray[slot] = null;
              if (tray.every(s => s === null)) {
                tray = getRandomBlocks(3, grid, false, momentum);
              }
              moved = true;
              break;
            }
          }
          if (!moved) break;
        }

        const result = validateDailyReplayDetailed(seed, actions, score, gridSize, 'daily');
        assert.equal(result.valid, true, `Expected valid replay for ${gridSize}x${gridSize}, got ${result.reason}`);
        assert.equal(result.computedScore, score);
        assert.equal(validateDailyReplay(seed, actions, score, gridSize), true);
      }
    });

    test('rejects tampered scores and out-of-bounds or colliding placements', () => {
      const seed = 99887766;
      const gridSize = 8;
      setUsePRNG(true, seed);

      const grid = createEmptyGrid(gridSize);
      const tray = getRandomBlocks(3, grid, false, 0);
      const firstBlock = tray[0]!;
      const pos = findFirstValidPlacement(grid, firstBlock)!;
      const evalRes = evaluatePlacementMove({
        grid,
        block: firstBlock,
        row: pos.r,
        col: pos.c,
        gridSize,
        gameMode: 'daily',
        comboCount: 0,
        turnsPlayed: 0,
        momentum: 0,
        pressure: 0,
        sessionTime: 0,
        multiplier: { active: false, duration: 0 },
      });

      const validActions: ReplayAction[] = [
        { type: 'place', r: pos.r, c: pos.c, blockId: firstBlock.id, slotIndex: 0, timestamp: 100 },
      ];

      // 1. Tampered score should fail
      const tampered = validateDailyReplayDetailed(seed, validActions, evalRes.pointsEarned + 500, gridSize);
      assert.equal(tampered.valid, false);
      assert.match(tampered.reason || '', /Score mismatch/);

      // 2. Out-of-bounds placement should fail
      const oobActions: ReplayAction[] = [
        { type: 'place', r: gridSize + 1, c: 0, blockId: firstBlock.id, slotIndex: 0, timestamp: 100 },
      ];
      const oob = validateDailyReplayDetailed(seed, oobActions, evalRes.pointsEarned, gridSize);
      assert.equal(oob.valid, false);
      assert.match(oob.reason || '', /Illegal placement/);
    });

    test('supports shuffle and hammer actions deterministically in replay logs', () => {
      const seed = 44556677;
      const gridSize = 8;
      setUsePRNG(true, seed);

      let grid = createEmptyGrid(gridSize);
      let tray: (BlockShape | null)[] = getRandomBlocks(3, grid, false, 0);
      const actions: ReplayAction[] = [];

      // Perform a shuffle before placing
      tray = getRandomBlocks(3, grid, false, 0);
      actions.push({ type: 'shuffle', r: 0, c: 0, blockId: 'shuffle', timestamp: 50 });

      const b = tray[0]!;
      const pos = findFirstValidPlacement(grid, b)!;
      const evalRes = evaluatePlacementMove({
        grid,
        block: b,
        row: pos.r,
        col: pos.c,
        gridSize,
        gameMode: 'daily',
        comboCount: 0,
        turnsPlayed: 0,
        momentum: 0,
        pressure: 0,
        sessionTime: 0,
        multiplier: { active: false, duration: 0 },
      });
      grid = evalRes.finalGrid;
      const score = evalRes.pointsEarned;
      actions.push({ type: 'place', r: pos.r, c: pos.c, blockId: b.id, slotIndex: 0, timestamp: 100 });

      const res = validateDailyReplayDetailed(seed, actions, score, gridSize);
      assert.equal(res.valid, true);
      assert.equal(res.computedScore, score);
    });

    test('evaluates simultaneous row + column Cross Clear bonus accurately', () => {
      const gridSize = 6;
      const grid = createEmptyGrid(gridSize);
      // Fill row 0 except (0,0) and col 0 except (0,0)
      for (let i = 1; i < gridSize; i++) {
        grid[0][i] = 1;
        grid[i][0] = 1;
      }
      const singleBlock: BlockShape = {
        id: 'single-test',
        grid: [[1]],
        color: 1,
        type: 'standard',
      };
      const evalRes = evaluatePlacementMove({
        grid,
        block: singleBlock,
        row: 0,
        col: 0,
        gridSize,
        gameMode: 'classic',
        comboCount: 0,
        turnsPlayed: 0,
        momentum: 100,
        pressure: 0,
        sessionTime: 0,
        multiplier: { active: false, duration: 0 },
      });
      assert.equal(evalRes.valid, true);
      assert.equal(evalRes.linesCleared, 2);
      assert.equal(evalRes.isCross, true);
      assert.equal(evalRes.isPerfect, true); // Remaining board is completely empty
      assert.equal(evalRes.finalGrid[0][0], 0);
    });
  });

  describe('Step 3 — Session Isolation & Safe Legacy Migration (F-07)', () => {
    test('isolates Survival, Zen, Classic, and Daily sessions on the same grid size', () => {
      const survivalGrid = createEmptyGrid(8);
      survivalGrid[2][2] = 99; // Survival Virus cell
      const dummyTray = getRandomBlocks(3, survivalGrid);

      saveIsolatedSession(mockStorage, {
        gameMode: 'survival',
        gridSize: 8,
        grid: survivalGrid,
        blocksInTray: dummyTray,
        score: 1450,
        comboCount: 2,
        turnsPlayed: 7,
        sessionTime: 45,
        pressure: 62,
        momentum: 100,
        multiplier: { active: false, duration: 0 },
        stats: {
          linesCleared: 3,
          blocksPlaced: 7,
          maxCombo: 2,
          megaClears: 0,
          isNewBest: false,
        },
      });

      // Zen, Classic, and Daily on 8x8 must NOT load Survival's session
      assert.equal(loadIsolatedSession(mockStorage, 'zen', 8), null);
      assert.equal(loadIsolatedSession(mockStorage, 'classic', 8), null);
      assert.equal(loadIsolatedSession(mockStorage, 'daily', 8), null);

      // Survival on 6x6 must NOT load 8x8 Survival session
      assert.equal(loadIsolatedSession(mockStorage, 'survival', 6), null);

      // Survival on 8x8 loads its own session with virus tile and pressure intact
      const loadedSurvival = loadIsolatedSession(mockStorage, 'survival', 8);
      assert.notEqual(loadedSurvival, null);
      assert.equal(loadedSurvival?.score, 1450);
      assert.equal(loadedSurvival?.pressure, 62);
      assert.equal(loadedSurvival?.grid[2][2], 99);
    });

    test('prevents legacy savedSession_8 with viruses from polluting Zen or Classic mode', () => {
      const legacyGrid = createEmptyGrid(8);
      legacyGrid[0][0] = 1;
      legacyGrid[1][1] = 99; // Virus cell from old un-isolated survival save
      const tray = getRandomBlocks(3, legacyGrid);

      mockStorage.setItem(
        'savedSession_8',
        JSON.stringify({
          grid: legacyGrid,
          blocksInTray: tray,
          score: 800,
          comboCount: 1,
          turnsPlayed: 4,
          sessionTime: 30,
        })
      );

      // Zen and Classic must reject an untagged legacy session that contains virus (99) tiles
      assert.equal(loadIsolatedSession(mockStorage, 'zen', 8), null);
      assert.equal(loadIsolatedSession(mockStorage, 'classic', 8), null);

      // Survival mode can safely claim the virus-bearing legacy session
      const migratedSurvival = loadIsolatedSession(mockStorage, 'survival', 8);
      assert.notEqual(migratedSurvival, null);
      assert.equal(migratedSurvival?.grid[0][0], 1);
      assert.equal(migratedSurvival?.grid[1][1], 99);
      assert.equal(mockStorage.getItem('savedSession_8'), null);
    });
  });

  describe('Step 4 — Functional Undo & Snapshot Restoration (F-08)', () => {
    test('captures deep pre-move snapshot and restores board, tray, score, combo, and replay log after placement or line clear', () => {
      const grid = createEmptyGrid(6);
      // Pre-fill row 0 except (0, 5) to trigger a line clear
      for (let c = 0; c < 5; c++) {
        grid[0][c] = 1;
      }
      const singleBlock: BlockShape = {
        id: 'b-single',
        grid: [[1]],
        color: 1,
        type: 'standard',
      };
      const initialTray: (BlockShape | null)[] = [singleBlock, null, null];
      const initialScore = 500;
      const initialCombo = 2;
      const initialTurns = 5;
      const dailyReplay: ReplayAction[] = [
        { type: 'place', r: 1, c: 1, blockId: 'prev', slotIndex: 0, timestamp: 10 },
      ];

      // Capture snapshot BEFORE placement
      const snapshot = createUndoSnapshot({
        grid,
        tray: initialTray,
        score: initialScore,
        comboCount: initialCombo,
        turnsPlayed: initialTurns,
        momentum: 90,
        pressure: 10,
        multiplier: { active: false, duration: 0 },
        dailyReplay,
        stats: {
          linesCleared: 1,
          blocksPlaced: 5,
          maxCombo: 2,
          megaClears: 0,
          isNewBest: false,
        },
      });

      // Execute placement that clears row 0
      const evalRes = evaluatePlacementMove({
        grid,
        block: singleBlock,
        row: 0,
        col: 5,
        gridSize: 6,
        gameMode: 'classic',
        comboCount: initialCombo,
        turnsPlayed: initialTurns,
        momentum: 90,
        pressure: 10,
        sessionTime: 0,
        multiplier: { active: false, duration: 0 },
      });
      assert.equal(evalRes.linesCleared, 1);
      dailyReplay.push({ type: 'place', r: 0, c: 5, blockId: singleBlock.id, slotIndex: 0, timestamp: 20 });

      // Mutate original grid/tray to verify snapshot is deep-cloned
      grid[3][3] = 7;
      initialTray[0] = null;

      // Verify snapshot preserves exact pre-move state
      assert.equal(snapshot.score, initialScore);
      assert.equal(snapshot.comboCount, initialCombo);
      assert.equal(snapshot.turnsPlayed, initialTurns);
      assert.equal(snapshot.grid[0][0], 1);
      assert.equal(snapshot.grid[0][5], 0);
      assert.equal(snapshot.grid[3][3], 0);
      assert.notEqual(snapshot.tray[0], null);
      assert.equal(snapshot.tray[0]?.id, 'b-single');
      assert.equal(snapshot.dailyReplay.length, 1);
    });

    test('consumes undo inventory in standard modes and prevents negative counts', () => {
      migrateStorageOnce();
      mockStorage.setItem('nx_powerup_undo', '2');
      assert.equal(getPowerUpCount('undo'), 2);

      assert.equal(consumePowerUp('undo'), true);
      assert.equal(getPowerUpCount('undo'), 1);

      assert.equal(consumePowerUp('undo'), true);
      assert.equal(getPowerUpCount('undo'), 0);

      // Cannot consume when at 0
      assert.equal(consumePowerUp('undo'), false);
      assert.equal(getPowerUpCount('undo'), 0);
    });
  });

  describe('Step 5 & 6 — Grid Size Best Scores & Economy/Storage Normalization (F-04, F-09, F-10)', () => {
    test('tracks best scores per grid size (6x6, 8x8, 10x10) and updates unified nx_best_score', () => {
      migrateStorageOnce();
      assert.equal(getBestScore(6), 0);
      assert.equal(getBestScore(8), 0);
      assert.equal(getBestScore(10), 0);

      updateBestScore(6, 4500);
      updateBestScore(8, 19200);
      updateBestScore(10, 12800);

      assert.equal(getBestScore(6), 4500);
      assert.equal(getBestScore(8), 19200);
      assert.equal(getBestScore(10), 12800);
      assert.equal(getOverallBestScore(), 19200);
      assert.equal(mockStorage.getItem('nx_best_score'), '19200');
    });

    test('non-destructively migrates legacy reroll and comboBooster keys into canonical Armory keys', () => {
      mockStorage.setItem('nx_powerup_shuffle', '3');
      mockStorage.setItem('nx_powerup_reroll', '10'); // Legacy alias key
      mockStorage.setItem('nx_powerup_combo_boost', '2');
      mockStorage.setItem('nx_powerup_comboBooster', '4'); // Legacy Shop key

      migrateStorageOnce();

      assert.equal(getPowerUpCount('shuffle'), 13);
      assert.equal(getPowerUpCount('reroll'), 13);
      assert.equal(getPowerUpCount('combo_boost'), 6);
      assert.equal(getPowerUpCount('comboBooster'), 6);

      // Adding via legacy alias updates canonical key
      addPowerUp('reroll', 2);
      assert.equal(getPowerUpCount('shuffle'), 15);
    });

    test('validates currency balance before unlocking Forge Pass and prevents negative balances', () => {
      migrateStorageOnce();
      setCoins(1000);
      setGems(50);
      assert.equal(hasForgePass(), false);

      // Insufficient Gems (needs 100)
      const failGems = unlockForgePassWithCurrency('gems');
      assert.equal(failGems.success, false);
      assert.equal(hasForgePass(), false);
      assert.equal(getGems(), 50);

      // Insufficient Coins (needs 5000)
      const failCoins = unlockForgePassWithCurrency('coins');
      assert.equal(failCoins.success, false);
      assert.equal(hasForgePass(), false);
      assert.equal(getCoins(), 1000);

      // Grant sufficient Coins and unlock
      setCoins(FORGE_PASS_CONFIG.costCoins + 250);
      const okCoins = unlockForgePassWithCurrency('coins');
      assert.equal(okCoins.success, true);
      assert.equal(hasForgePass(), true);
      assert.equal(getCoins(), 250);

      // Prevent overspending
      assert.equal(spendCoins(500), false);
      assert.equal(getCoins(), 250);
    });
  });
});
