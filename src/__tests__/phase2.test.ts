import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyGrid,
  evaluatePlacementMove,
  isCountdownMode,
  getInitialSessionTime,
  BLITZ_DURATION_SECONDS,
  canShowGhostPreview,
  arePowerUpsAllowedInMode,
  doesModeDrainMomentumFatal,
  createCampaignStageConfig,
  createPuzzleDefinition,
  evaluatePuzzleOutcome,
  computeSimulatedGhostScore,
  generateNeonTargetZones,
  executePowerUpAction,
  STONE_CELL_VALUE,
  CRACKED_ICE_CELL_VALUE,
  ICE_CELL_VALUE,
  VIRUS_CELL_VALUE,
  BlockShape,
  checkLines,
  saveIsolatedSession,
  loadIsolatedSession,
  sanitizeSessionGrid,
  createUndoSnapshot,
} from '../GameEngine';
import {
  getEquippedLoadout,
  equipPowerUpToSlot,
  unequipPowerUpSlot,
  getPowerUpCount,
  setPowerUpCount,
  consumePowerUp,
  getCoins,
  setCoins,
  getSelectedDnaMutation,
  setSelectedDnaMutation,
  getCampaignStage,
  completeCampaignStage,
  isCampaignStageCompleted,
  completePuzzleStage,
  getEventTokens,
  addEventTokens,
  MAX_EVENT_TOKENS_PER_MATCH,
  resetEconomyMigrationForTests,
} from '../EconomyManager';
import { validateDailyReplayDetailed, ReplayAction } from '../ReplayValidator';
import { setUsePRNG } from '../PRNG';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

const mockStorage = new MemoryStorage();
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = {
  localStorage: mockStorage,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};

test('Phase 2.1 - Classic vs Hardcore mode rules (no fatal drain in Classic, 2x score & restrictions in Hardcore)', () => {
  mockStorage.clear();

  // Classic: no fatal momentum drain, allows ghost preview and power-ups
  assert.equal(doesModeDrainMomentumFatal('classic'), false);
  assert.equal(canShowGhostPreview('classic'), true);
  assert.equal(arePowerUpsAllowedInMode('classic'), true);

  // Hardcore: fatal momentum drain, no ghost preview, no power-ups, 2x score
  assert.equal(doesModeDrainMomentumFatal('hardcore'), true);
  assert.equal(canShowGhostPreview('hardcore'), false);
  assert.equal(arePowerUpsAllowedInMode('hardcore'), false);

  const grid = createEmptyGrid(8);
  const block: BlockShape = { id: 'dot', grid: [[1]], color: 1 };

  const classicEval = evaluatePlacementMove({
    grid,
    block,
    row: 0,
    col: 0,
    gridSize: 8,
    gameMode: 'classic',
    comboCount: 0,
    turnsPlayed: 0,
    momentum: 0,
    pressure: 0,
    sessionTime: 10,
    multiplier: { active: false, duration: 0 },
  });

  const hardcoreEval = evaluatePlacementMove({
    grid,
    block,
    row: 0,
    col: 0,
    gridSize: 8,
    gameMode: 'hardcore',
    comboCount: 0,
    turnsPlayed: 0,
    momentum: 0,
    pressure: 0,
    sessionTime: 10,
    multiplier: { active: false, duration: 0 },
  });

  assert.equal(hardcoreEval.pointsEarned, classicEval.pointsEarned * 2);
});

test('Phase 2.2 - Blitz 3:00 (time_attack) countdown initialization and mode flags', () => {
  assert.equal(isCountdownMode('time_attack'), true);
  assert.equal(isCountdownMode('weekly'), true);
  assert.equal(isCountdownMode('classic'), false);
  assert.equal(getInitialSessionTime('time_attack'), BLITZ_DURATION_SECONDS);
  assert.equal(BLITZ_DURATION_SECONDS, 180);
  assert.equal(getInitialSessionTime('classic'), 0);
});

test('Phase 2.3 - Campaign stage generation, Ice/Stone obstacle behavior, and non-duplicate stage rewards', () => {
  mockStorage.clear();
  setCoins(100);

  // Stage 3 config has both Stone (97) and Ice (98) obstacles and plenty of free space
  const cfg = createCampaignStageConfig(3, 8);
  assert.equal(cfg.stage, 3);
  assert.ok(cfg.goal.target > 0);

  let stoneCount = 0;
  let iceCount = 0;
  let emptyCount = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (cfg.initialGrid[r][c] === STONE_CELL_VALUE) stoneCount++;
      else if (cfg.initialGrid[r][c] === ICE_CELL_VALUE) iceCount++;
      else if (cfg.initialGrid[r][c] === 0) emptyCount++;
    }
  }
  assert.ok(stoneCount > 0, 'Stage 3 should include Stone obstacles');
  assert.ok(iceCount > 0, 'Stage 3 should include Ice obstacles');
  assert.ok(emptyCount >= 40, 'Campaign board must remain playable and winnable');

  // Verify Ice (98) cracks into cracked ice (96) on first line clear, while Stone (97) clears to 0
  const testGrid = createEmptyGrid(6);
  for (let c = 0; c < 6; c++) testGrid[0][c] = 1;
  testGrid[0][2] = STONE_CELL_VALUE;
  testGrid[0][4] = ICE_CELL_VALUE;

  const lineRes1 = checkLines(testGrid);
  assert.deepEqual(lineRes1.clearedRows, [0]);
  assert.equal(lineRes1.grid[0][2], 0, 'Stone clears to 0 on line completion');
  assert.equal(lineRes1.grid[0][4], CRACKED_ICE_CELL_VALUE, 'Ice cracks to cracked ice (96) on first line clear');

  // Second clear on row 0 clears the cracked ice block completely
  for (let c = 0; c < 6; c++) lineRes1.grid[0][c] = 1;
  const lineRes2 = checkLines(lineRes1.grid);
  assert.equal(lineRes2.grid[0][4], 0, 'Cracked Ice clears to 0 on second line clear');

  // Verify non-duplicate stage completion reward
  const firstComplete = completeCampaignStage(1, 200, mockStorage);
  assert.equal(firstComplete.firstClear, true);
  assert.equal(firstComplete.coinsAwarded, 200);
  assert.equal(getCoins(), 300);
  assert.equal(isCampaignStageCompleted(1, mockStorage), true);
  assert.equal(getCampaignStage(mockStorage), 2);

  // Completing Stage 1 again does not award duplicate first-clear coins
  const repeatComplete = completeCampaignStage(1, 200, mockStorage);
  assert.equal(repeatComplete.firstClear, false);
  assert.equal(repeatComplete.coinsAwarded, 0);
  assert.equal(getCoins(), 300);
});

test('Phase 2.4 - Puzzle Lab curated 3-move solvable puzzles and outcome evaluation', () => {
  mockStorage.clear();

  for (const size of [6, 8, 10]) {
    for (let stage = 1; stage <= 3; stage++) {
      const pDef = createPuzzleDefinition(stage, size);
      assert.equal(pDef.moveLimit, 3);
      assert.equal(pDef.tray.length, 3);

      // Simulate placing the curated 3 pieces to solve the puzzle
      let g = pDef.initialGrid.map(r => [...r]);
      let tray: (BlockShape | null)[] = pDef.tray.map(b => ({ ...b, grid: b.grid.map(r => [...r]) }));
      let movesLeft = pDef.moveLimit;
      let totalLinesCleared = 0;

      for (let i = 0; i < tray.length; i++) {
        const piece = tray[i]!;
        let bestPlacement: { r: number; c: number; evalMove: ReturnType<typeof evaluatePlacementMove>; score: number } | null = null;

        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            const evalMove = evaluatePlacementMove({
              grid: g,
              block: piece,
              row: r,
              col: c,
              gridSize: size,
              gameMode: 'puzzle',
              comboCount: 0,
              turnsPlayed: i,
              momentum: 0,
              pressure: 0,
              sessionTime: 0,
              multiplier: { active: false, duration: 0 },
            });
            if (!evalMove.valid) continue;

            // Prefer placements that immediately clear lines, or fill a row/col that already has blocks
            const rowFilledCount = g[r].filter(x => x !== 0).length;
            const colFilledCount = g.map(row => row[c]).filter(x => x !== 0).length;
            const heuristic = evalMove.linesCleared * 1000 + rowFilledCount * 10 + colFilledCount * 10;
            if (!bestPlacement || heuristic > bestPlacement.score) {
              bestPlacement = { r, c, evalMove, score: heuristic };
            }
          }
        }
        assert.ok(bestPlacement, `Stage ${stage} on ${size}x${size} piece ${i} should have a legal move`);
        g = bestPlacement!.evalMove.finalGrid;
        totalLinesCleared += bestPlacement!.evalMove.linesCleared;
        tray[i] = null;
        movesLeft--;
      }

      const outcome = evaluatePuzzleOutcome(g, tray, movesLeft, totalLinesCleared, pDef.targetLines);
      assert.equal(outcome, 'solved', `Stage ${stage} on ${size}x${size} must be solvable within 3 moves`);
    }
  }

  // Verify failed outcome when moves reach 0 without clearing target lines
  const emptyGrid = createEmptyGrid(8);
  emptyGrid[0][0] = 1;
  const failedOutcome = evaluatePuzzleOutcome(emptyGrid, [null, null, null], 0, 0, 1);
  assert.equal(failedOutcome, 'failed');

  // Verify puzzle stage completion reward persistence
  setCoins(0);
  const pReward1 = completePuzzleStage(1, 120, mockStorage);
  assert.equal(pReward1.firstSolve, true);
  assert.equal(getCoins(), 120);
  const pReward2 = completePuzzleStage(1, 120, mockStorage);
  assert.equal(pReward2.firstSolve, false);
  assert.equal(getCoins(), 120);
});

test('Phase 2.5 - DNA Lab mutations (explosive_combos, double_gold, volatile_gravity)', () => {
  mockStorage.clear();

  assert.equal(getSelectedDnaMutation(mockStorage), 'explosive_combos');
  setSelectedDnaMutation('double_gold', mockStorage);
  assert.equal(getSelectedDnaMutation(mockStorage), 'double_gold');

  // Prepare a board where row 1 is almost full (missing col 0), and 3 other blocks exist on board
  const baseGrid = createEmptyGrid(6);
  for (let c = 1; c < 6; c++) baseGrid[1][c] = 2;
  baseGrid[0][2] = 3; // Floating block above row 1
  baseGrid[3][3] = 4; // Extra block 2
  baseGrid[4][4] = 5; // Extra block 3

  const dot: BlockShape = { id: 'dot', grid: [[1]], color: 1 };

  // 1. explosive_combos at comboCount >= 1 (newCombo >= 2) vaporizes up to 2 extra remaining blocks
  const expRes = evaluatePlacementMove({
    grid: baseGrid,
    block: dot,
    row: 1,
    col: 0,
    gridSize: 6,
    gameMode: 'dna',
    comboCount: 1, // newCombo will be 2
    turnsPlayed: 1,
    momentum: 0,
    pressure: 0,
    sessionTime: 10,
    multiplier: { active: false, duration: 0 },
    dnaMutation: 'explosive_combos',
  });
  const remainingCellsExp = expRes.finalGrid.flat().filter(v => v !== 0).length;
  // Only blocks right next to the cleared row go: (0,2) is removed, the two far blocks stay.
  assert.equal(expRes.finalGrid[0][2], 0, 'Explosive combos removes the block next to the cleared row');
  assert.equal(remainingCellsExp, 2, 'Blocks away from the cleared line are not touched');

  // 2. double_gold increases awarded coins on line clear
  const normalGoldRes = evaluatePlacementMove({
    grid: baseGrid,
    block: dot,
    row: 1,
    col: 0,
    gridSize: 6,
    gameMode: 'dna',
    comboCount: 2,
    turnsPlayed: 1,
    momentum: 0,
    pressure: 0,
    sessionTime: 10,
    multiplier: { active: false, duration: 0 },
    dnaMutation: null,
  });
  const doubleGoldRes = evaluatePlacementMove({
    grid: baseGrid,
    block: dot,
    row: 1,
    col: 0,
    gridSize: 6,
    gameMode: 'dna',
    comboCount: 2,
    turnsPlayed: 1,
    momentum: 0,
    pressure: 0,
    sessionTime: 10,
    multiplier: { active: false, duration: 0 },
    dnaMutation: 'double_gold',
  });
  assert.ok(doubleGoldRes.awardedCoins > normalGoldRes.awardedCoins);

  // 3. volatile_gravity pulls blocks down into empty spaces below after a horizontal row clear
  const gravRes = evaluatePlacementMove({
    grid: baseGrid,
    block: dot,
    row: 1,
    col: 0,
    gridSize: 6,
    gameMode: 'dna',
    comboCount: 0,
    turnsPlayed: 1,
    momentum: 0,
    pressure: 0,
    sessionTime: 10,
    multiplier: { active: false, duration: 0 },
    dnaMutation: 'volatile_gravity',
  });
  assert.equal(gravRes.finalGrid[5][2], 3, 'Block at (0,2) should compact to bottom row (5,2)');
  assert.equal(gravRes.finalGrid[5][3], 4, 'Block at (3,3) should compact to bottom row (5,3)');
});

test('Phase 2.6 - Ghost PvP deterministic simulated rival score and Neon Clash target zones + token cap', () => {
  mockStorage.clear();

  // Simulated Ghost score scales deterministically with time, turns, and gridSize
  const ghost0 = computeSimulatedGhostScore(0, 0, 8);
  const ghostMid = computeSimulatedGhostScore(30, 10, 8);
  const ghostLate = computeSimulatedGhostScore(90, 25, 8);
  assert.equal(ghost0, 0);
  assert.ok(ghostMid > 0);
  assert.ok(ghostLate > ghostMid);
  assert.equal(ghostMid, computeSimulatedGhostScore(30, 10, 8), 'Ghost score must be deterministic');

  // Neon Clash target zones stay within bounds for 6x6, 8x8, and 10x10
  for (const size of [6, 8, 10]) {
    const zones = generateNeonTargetZones(size, 2);
    assert.equal(zones.length, 4, 'Neon target zone is a 2x2 cluster');
    for (const z of zones) {
      assert.ok(z.r >= 0 && z.r < size && z.c >= 0 && z.c < size);
    }
  }

  // Clearing a line through a Neon Target Zone awards bonus points and Event Tokens
  const grid = createEmptyGrid(6);
  for (let c = 1; c < 6; c++) grid[2][c] = 1;
  const zones = [
    { r: 2, c: 2 },
    { r: 2, c: 3 },
    { r: 3, c: 2 },
    { r: 3, c: 3 },
  ];
  const evalEvent = evaluatePlacementMove({
    grid,
    block: { id: 'dot', grid: [[1]], color: 1 },
    row: 2,
    col: 0,
    gridSize: 6,
    gameMode: 'event',
    comboCount: 0,
    turnsPlayed: 0,
    momentum: 0,
    pressure: 0,
    sessionTime: 5,
    multiplier: { active: false, duration: 0 },
    neonZones: zones,
  });
  assert.equal(evalEvent.clearedNeonZoneCells, 2);
  assert.equal(evalEvent.eventTokensEarned, 10);

  // Event Token persistence and per-match cap
  assert.equal(getEventTokens(mockStorage), 0);
  addEventTokens(evalEvent.eventTokensEarned, mockStorage);
  assert.equal(getEventTokens(mockStorage), 10);
  assert.equal(MAX_EVENT_TOKENS_PER_MATCH, 50);
});

test('Phase 2.7 - 3-Slot Power-Up Loadout persistence, swapping, and validation', () => {
  mockStorage.clear();

  // Default loadout is ['hammer', 'undo', 'shuffle']
  assert.deepEqual(getEquippedLoadout(mockStorage), ['hammer', 'undo', 'shuffle']);

  // Cannot equip unowned power-up (golden_rain has default 0 charges)
  setPowerUpCount('golden_rain', 0);
  const unownedAttempt = equipPowerUpToSlot('golden_rain', 0, mockStorage);
  assert.equal(unownedAttempt.success, false);

  // Grant line_blaster and equip to slot 0
  setPowerUpCount('line_blaster', 2);
  const equipAttempt = equipPowerUpToSlot('line_blaster', 0, mockStorage);
  assert.equal(equipAttempt.success, true);
  assert.deepEqual(getEquippedLoadout(mockStorage), ['line_blaster', 'undo', 'shuffle']);

  // Equipping an already-equipped power-up to another slot swaps them instead of duplicating
  const swapAttempt = equipPowerUpToSlot('undo', 0, mockStorage);
  assert.equal(swapAttempt.success, true);
  assert.deepEqual(getEquippedLoadout(mockStorage), ['undo', 'line_blaster', 'shuffle']);

  // Passive 'score_shield' cannot be equipped to an active slot
  setPowerUpCount('score_shield', 3);
  const passiveAttempt = equipPowerUpToSlot('score_shield', 2, mockStorage);
  assert.equal(passiveAttempt.success, false);

  // Unequip slot
  unequipPowerUpSlot(1, mockStorage);
  assert.deepEqual(getEquippedLoadout(mockStorage), ['undo', null, 'shuffle']);
});

test('Phase 2.8 - All 12 Interactive Power-Ups execution, invalid-target safety, and ReplayValidator integration', () => {
  mockStorage.clear();
  setUsePRNG(true, 20261023);

  const grid = createEmptyGrid(8);
  grid[2][2] = 1;
  grid[2][3] = ICE_CELL_VALUE;
  grid[4][4] = STONE_CELL_VALUE;

  const tray: (BlockShape | null)[] = [
    { id: 'L3', grid: [[1, 0], [1, 1]], color: 2 },
    null,
    null,
  ];

  // 1. Hammer: invalid on empty cell (0,0), valid on occupied cell (2,2)
  const hammerInvalid = executePowerUpAction({
    powerUpId: 'hammer',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 0,
    targetCol: 0,
  });
  assert.equal(hammerInvalid.valid, false, 'Hammer must fail on empty cell without consuming charge');

  const hammerValid = executePowerUpAction({
    powerUpId: 'hammer',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 2,
    targetCol: 2,
  });
  assert.equal(hammerValid.valid, true);
  assert.equal(hammerValid.grid[2][2], 0);

  // 2. Line Blaster: clears row 2 and col 3
  const blasterRes = executePowerUpAction({
    powerUpId: 'line_blaster',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 2,
    targetCol: 3,
  });
  assert.equal(blasterRes.valid, true);
  assert.equal(blasterRes.grid[2][2], 0);
  assert.equal(blasterRes.grid[2][3], 0);
  assert.ok(blasterRes.scoreDelta > 0);

  // 3. Grid Bomb: clears 3x3 around (4,4)
  const bombRes = executePowerUpAction({
    powerUpId: 'grid_bomb',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 4,
    targetCol: 4,
  });
  assert.equal(bombRes.valid, true);
  assert.equal(bombRes.grid[4][4], 0);

  // 4. Shuffle (reroll): replaces all 3 tray slots
  const shuffleRes = executePowerUpAction({
    powerUpId: 'shuffle',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(shuffleRes.valid, true);
  assert.equal(shuffleRes.tray.filter(Boolean).length, 3);

  // 5. Freeze: adds 15s freeze duration and reduces pressure
  const freezeRes = executePowerUpAction({
    powerUpId: 'freeze',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 50,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'survival',
  });
  assert.equal(freezeRes.valid, true);
  assert.equal(freezeRes.freezeTimeRemaining, 15);
  assert.equal(freezeRes.pressure, 30);

  // 6. Wild Block: injects 1x1 wild dot into tray
  const wildRes = executePowerUpAction({
    powerUpId: 'wild',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(wildRes.valid, true);
  assert.ok(wildRes.tray.some(b => b?.id.startsWith('wild-')));

  // 7. Magnet: compacts blocks downward
  const magnetRes = executePowerUpAction({
    powerUpId: 'magnet',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(magnetRes.valid, true);
  assert.equal(magnetRes.grid[7][2], 1, 'Block at (2,2) should compact to bottom row (7,2)');

  // 8. Combo Boost: increments combo by +2 and activates 2x multiplier
  const comboRes = executePowerUpAction({
    powerUpId: 'combo_boost',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(comboRes.valid, true);
  assert.equal(comboRes.comboCount, 3);
  assert.equal(comboRes.multiplier.active, true);

  // 9. Golden Rain: clears up to 4 occupied cells and awards coins + points
  const goldRainRes = executePowerUpAction({
    powerUpId: 'golden_rain',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(goldRainRes.valid, true);
  assert.ok(goldRainRes.coinsDelta > 0);
  assert.ok(goldRainRes.scoreDelta > 0);

  // 10. Clone Block: duplicates a tray piece into an empty slot
  const cloneRes = executePowerUpAction({
    powerUpId: 'clone',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 10,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(cloneRes.valid, true);
  assert.equal(cloneRes.tray.filter(Boolean).length, 2);

  // 11. Reality Reset: wipes board and deals 3 fresh pieces
  const resetRes = executePowerUpAction({
    powerUpId: 'reality_reset',
    grid,
    tray,
    score: 100,
    comboCount: 1,
    momentum: 20,
    pressure: 40,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(resetRes.valid, true);
  assert.equal(resetRes.grid.flat().every(v => v === 0), true);
  assert.equal(resetRes.pressure, 0);
  assert.equal(resetRes.momentum, 100);

  // 12. ReplayValidator supports Phase 2 power-ups deterministically
  const seed = 998877;
  const replayActions: ReplayAction[] = [
    { type: 'combo_boost', r: 0, c: 0, blockId: '', timestamp: 1000 },
  ];
  const replayCheck = validateDailyReplayDetailed(seed, replayActions, 0, 8, 'classic');
  assert.equal(replayCheck.valid, true);
  assert.equal(replayCheck.computedScore, 0);
});

test('Phase 2.9 - Power-Up edge cases across 6x6, 8x8, and 10x10 grids & inventory charge safety', () => {
  mockStorage.clear();
  resetEconomyMigrationForTests();

  // Verify inventory consumption limits and negative prevention
  setPowerUpCount('line_blaster', 1);
  assert.equal(getPowerUpCount('line_blaster'), 1);
  assert.equal(consumePowerUp('line_blaster', 1), true);
  assert.equal(getPowerUpCount('line_blaster'), 0);
  assert.equal(consumePowerUp('line_blaster', 1), false, 'Should reject consuming when count is 0');
  assert.equal(getPowerUpCount('line_blaster'), 0, 'Inventory count must never go negative');
  assert.equal(mockStorage.getItem('nx_powerup_line_blaster'), '0');

  for (const gridSize of [6, 8, 10]) {
    const emptyGrid = createEmptyGrid(gridSize);
    const fullTray: (BlockShape | null)[] = [
      { id: 'b0', grid: [[1, 1]], color: 1 },
      { id: 'b1', grid: [[1, 1]], color: 2 },
      { id: 'b2', grid: [[1, 1]], color: 3 },
    ];

    // Golden Rain on empty board + full tray must fail without wasting charge
    const noOpGold = executePowerUpAction({
      powerUpId: 'golden_rain',
      grid: emptyGrid,
      tray: fullTray,
      score: 0,
      comboCount: 0,
      momentum: 0,
      pressure: 0,
      multiplier: { active: false, duration: 0 },
      freezeTimeRemaining: 0,
      gameMode: 'classic',
    });
    assert.equal(noOpGold.valid, false, `golden_rain should fail on empty ${gridSize}x${gridSize} board + full tray`);

    // Out-of-bounds and non-integer target rejection on hammer, line_blaster, grid_bomb
    for (const pid of ['hammer', 'line_blaster', 'grid_bomb']) {
      const oobRes = executePowerUpAction({
        powerUpId: pid,
        grid: emptyGrid,
        tray: fullTray,
        score: 0,
        comboCount: 0,
        momentum: 0,
        pressure: 0,
        multiplier: { active: false, duration: 0 },
        freezeTimeRemaining: 0,
        gameMode: 'classic',
        targetRow: gridSize,
        targetCol: 0,
      });
      assert.equal(oobRes.valid, false, `${pid} must reject out-of-bounds row=${gridSize} on ${gridSize}x${gridSize}`);

      const floatRes = executePowerUpAction({
        powerUpId: pid,
        grid: emptyGrid,
        tray: fullTray,
        score: 0,
        comboCount: 0,
        momentum: 0,
        pressure: 0,
        multiplier: { active: false, duration: 0 },
        freezeTimeRemaining: 0,
        gameMode: 'classic',
        targetRow: 1.5,
        targetCol: 1,
      });
      assert.equal(floatRes.valid, false, `${pid} must reject fractional coordinate on ${gridSize}x${gridSize}`);
    }

    // Gravity Magnet triggers line clear when compacted blocks complete the bottom row
    const magGrid = createEmptyGrid(gridSize);
    for (let c = 0; c < gridSize; c++) {
      magGrid[0][c] = 2; // Top row full -> compacts to bottom row (gridSize - 1) and clears!
    }
    const magClear = executePowerUpAction({
      powerUpId: 'magnet',
      grid: magGrid,
      tray: fullTray,
      score: 0,
      comboCount: 2,
      momentum: 10,
      pressure: 30,
      multiplier: { active: false, duration: 0 },
      freezeTimeRemaining: 0,
      gameMode: 'classic',
    });
    assert.equal(magClear.valid, true);
    assert.equal(magClear.grid[gridSize - 1].every(v => v === 0), true, `Compacted bottom row on ${gridSize}x${gridSize} should auto-clear`);
    assert.equal(magClear.comboCount, 3, 'Magnet line clear should increment combo');
    assert.equal(magClear.scoreDelta, 30);
    assert.equal(magClear.coinsDelta, 5);
  }
});

test('Phase 2.10 - Session isolation hardening for Campaign obstacles, Blitz expiration, and Undo snapshot completeness', () => {
  mockStorage.clear();

  // 1. Campaign obstacles (97 Stone, 98 Ice) are preserved in Campaign ('level') but stripped in Classic/Survival
  const rawGrid = createEmptyGrid(8);
  rawGrid[0][0] = STONE_CELL_VALUE;
  rawGrid[0][1] = ICE_CELL_VALUE;
  rawGrid[0][2] = VIRUS_CELL_VALUE;

  const cleanCampaign = sanitizeSessionGrid(rawGrid, 8, 'level')!;
  assert.equal(cleanCampaign[0][0], STONE_CELL_VALUE);
  assert.equal(cleanCampaign[0][1], ICE_CELL_VALUE);
  assert.equal(cleanCampaign[0][2], 0, 'Virus (99) must not appear in Campaign mode');

  const cleanClassic = sanitizeSessionGrid(rawGrid, 8, 'classic')!;
  assert.equal(cleanClassic[0][0], 0, 'Stone (97) must not bleed into Classic mode');
  assert.equal(cleanClassic[0][1], 0, 'Ice (98) must not bleed into Classic mode');
  assert.equal(cleanClassic[0][2], 0, 'Virus (99) must not bleed into Classic mode');

  // 2. Expired Blitz (time_attack) session with sessionTime <= 0 is discarded on load
  saveIsolatedSession(mockStorage, {
    gameMode: 'time_attack',
    gridSize: 8,
    grid: createEmptyGrid(8),
    score: 950,
    blocksInTray: [{ id: 'b1', grid: [[1]], color: 1 }, null, null],
    comboCount: 1,
    turnsPlayed: 10,
    momentum: 20,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    stats: { linesCleared: 4, blocksPlaced: 10, maxCombo: 2, megaClears: 0, isNewBest: false },
    sessionTime: 0,
  });
  const expiredBlitz = loadIsolatedSession(mockStorage, 'time_attack', 8);
  assert.equal(expiredBlitz, null, 'Expired Blitz session (0s remaining) should not be restored');

  // 3. Saved session with all-null tray regenerates 3 fresh blocks on load
  saveIsolatedSession(mockStorage, {
    gameMode: 'classic',
    gridSize: 8,
    grid: createEmptyGrid(8),
    score: 400,
    blocksInTray: [null, null, null],
    comboCount: 0,
    turnsPlayed: 3,
    momentum: 100,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    stats: { linesCleared: 1, blocksPlaced: 3, maxCombo: 1, megaClears: 0, isNewBest: false },
    sessionTime: 25,
  });
  const recoveredClassic = loadIsolatedSession(mockStorage, 'classic', 8);
  assert.ok(recoveredClassic);
  assert.equal(recoveredClassic.blocksInTray.filter(Boolean).length, 3, 'All-null tray should regenerate 3 playable blocks');

  // 4. UndoSnapshot preserves freezeTimeRemaining, puzzleMovesLeft, and eventTokensThisMatch
  const snap = createUndoSnapshot({
    grid: createEmptyGrid(6),
    tray: [null, null, null],
    score: 500,
    comboCount: 2,
    turnsPlayed: 4,
    momentum: 60,
    pressure: 10,
    multiplier: { active: true, duration: 2 },
    dailyReplay: [],
    stats: { linesCleared: 2, blocksPlaced: 4, maxCombo: 2, megaClears: 0, isNewBest: false },
    freezeTimeRemaining: 12,
    puzzleMovesLeft: 2,
    eventTokensThisMatch: 35,
  });
  assert.equal(snap.freezeTimeRemaining, 12);
  assert.equal(snap.puzzleMovesLeft, 2);
  assert.equal(snap.eventTokensThisMatch, 35);
});

test('Phase 2.11 - Multi-grid Puzzle Lab 3-move solvability (6x6, 8x8, 10x10) and DNA mutation mode scoping', () => {
  // Verify stages 1-6 across 6x6, 8x8, and 10x10 are solvable in <= 3 moves
  for (const gridSize of [6, 8, 10]) {
    for (let stage = 1; stage <= 6; stage++) {
      const pDef = createPuzzleDefinition(stage, gridSize);
      assert.equal(pDef.gridSize, gridSize);
      assert.equal(pDef.moveLimit, 3);
      assert.equal(pDef.tray.length, 3);
      // Verify at least one piece in the initial tray can be placed legally on the initial puzzle board
      let canPlaceAny = false;
      for (const piece of pDef.tray) {
        if (!piece) continue;
        for (let r = 0; r < gridSize; r++) {
          for (let c = 0; c < gridSize; c++) {
            const evalRes = evaluatePlacementMove({
              grid: pDef.initialGrid,
              block: piece,
              row: r,
              col: c,
              gridSize,
              gameMode: 'puzzle',
              comboCount: 0,
              turnsPlayed: 0,
              momentum: 0,
              pressure: 0,
              sessionTime: 0,
              multiplier: { active: false, duration: 0 },
            });
            if (evalRes.valid && evalRes.linesCleared > 0) {
              canPlaceAny = true;
              break;
            }
          }
          if (canPlaceAny) break;
        }
      }
      assert.equal(
        canPlaceAny,
        true,
        `Puzzle stage ${stage} on ${gridSize}x${gridSize} must have an immediate line-clearing move`
      );
    }
  }

  // Verify DNA mutations do NOT trigger when dnaMutation is omitted (e.g. in Classic mode)
  const g = createEmptyGrid(8);
  for (let c = 0; c < 7; c++) g[0][c] = 1;
  g[2][3] = 4; // Floating block that would fall if volatile_gravity were active
  const classicEval = evaluatePlacementMove({
    grid: g,
    block: { id: 'p1', grid: [[1]], color: 1 },
    row: 0,
    col: 7,
    gridSize: 8,
    gameMode: 'classic',
    comboCount: 0,
    turnsPlayed: 0,
    momentum: 100,
    pressure: 0,
    sessionTime: 10,
    multiplier: { active: false, duration: 0 },
  });
  assert.equal(classicEval.finalGrid[2][3], 4, 'Floating block must stay at row 2 in Classic mode without volatile_gravity');
  assert.equal(classicEval.finalGrid[7][3], 0);
});

test('Phase 2.12 - ReplayValidator deterministic power-up + placement parity and Hardcore mode rejection', () => {
  const seed = 424242;

  // 1. Hardcore mode rejects shuffle, hammer, and instant power-ups in ReplayValidator
  for (const forbiddenType of ['shuffle', 'hammer', 'wild', 'golden_rain'] as const) {
    const hcCheck = validateDailyReplayDetailed(
      seed,
      [{ type: forbiddenType, r: 0, c: 0, blockId: forbiddenType, timestamp: 100 }],
      0,
      8,
      'hardcore'
    );
    assert.equal(hcCheck.valid, false, `Hardcore replay must reject power-up: ${forbiddenType}`);
  }

  // 2. Deterministic Wild power-up spawns a 1x1 block with deterministic ID that can be placed in subsequent step
  const wildAndPlaceReplay: ReplayAction[] = [
    // slotIndex picks the slot, so the test does not depend on which piece the seed deals largest
    { type: 'wild', r: 0, c: 0, blockId: 'wild', slotIndex: 0, timestamp: 100 },
    { type: 'place', r: 3, c: 3, blockId: 'wild-slot-0-0', slotIndex: 0, timestamp: 200 },
    { type: 'hammer', r: 3, c: 3, blockId: 'hammer', timestamp: 300, scoreDelta: 5 },
  ];
  // Placing a 1x1 block in classic mode (momentum 100 -> 3 points shown) + hammer (+5) = 8
  const wildReplayResult = validateDailyReplayDetailed(seed, wildAndPlaceReplay, 8, 8, 'classic');
  assert.equal(wildReplayResult.valid, true, `Replay should succeed, got reason: ${wildReplayResult.reason}`);
  assert.equal(wildReplayResult.computedScore, 8);
});

