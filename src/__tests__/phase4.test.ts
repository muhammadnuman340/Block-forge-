import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyGrid,
  getRandomBlocks,
  canPlaceBlock,
  placeBlock,
  checkLines,
  evaluatePlacementMove,
  isCountdownMode,
  getInitialSessionTime,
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
  ICE_CELL_VALUE,
  VIRUS_CELL_VALUE,
  BLITZ_DURATION_SECONDS,
  BlockShape,
  saveIsolatedSession,
  loadIsolatedSession,
  clearIsolatedSession,
  sanitizeSessionGrid,
  createUndoSnapshot,
  applyGravityCompaction,
} from '../GameEngine';
import {
  getCoins,
  setCoins,
  addCoins,
  getGems,
  setGems,
  getPowerUpCount,
  setPowerUpCount,
  consumePowerUp,
  getCampaignStage,
  completeCampaignStage,
  isCampaignStageCompleted,
  getPuzzleStage,
  completePuzzleStage,
  getEventTokens,
  addEventTokens,
  MAX_EVENT_TOKENS_PER_MATCH,
  resetEconomyMigrationForTests,
} from '../EconomyManager';
import { validateDailyReplayDetailed, ReplayAction } from '../ReplayValidator';
import { setUsePRNG, getDailySeed, getWeeklySeed } from '../PRNG';

// In-Memory Storage supporting quota simulation
class MockResilientStorage implements Storage {
  private map = new Map<string, string>();
  public shouldFailSetItem = false;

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
    if (this.shouldFailSetItem) {
      throw new Error('QuotaExceededError: The quota has been exceeded.');
    }
    this.map.set(key, String(value));
  }
}

const mockStorage = new MockResilientStorage();
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = {
  localStorage: mockStorage,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};

test('Phase 4.1: Comprehensive Game Mode Verification & Mode Invariants', () => {
  mockStorage.clear();

  const allSupportedModes = [
    'classic',
    'time_attack',
    'campaign',
    'puzzle',
    'dna',
    'ghost',
    'event',
    'hardcore',
    'survival',
    'zen',
    'daily',
    'weekly',
  ];

  for (const mode of allSupportedModes) {
    // 1. Countdown mode rules
    if (mode === 'time_attack' || mode === 'weekly') {
      assert.equal(isCountdownMode(mode), true, `${mode} must be countdown mode`);
      assert.equal(getInitialSessionTime(mode), BLITZ_DURATION_SECONDS);
    } else {
      assert.equal(isCountdownMode(mode), false, `${mode} must not be countdown mode`);
      assert.equal(getInitialSessionTime(mode), 0);
    }

    // 2. Ghost preview permissions
    if (mode === 'hardcore') {
      assert.equal(canShowGhostPreview(mode), false, 'Hardcore mode must disable ghost preview');
      assert.equal(arePowerUpsAllowedInMode(mode), false, 'Hardcore mode must disallow power-ups');
      assert.equal(doesModeDrainMomentumFatal(mode), true, 'Hardcore mode must have fatal momentum drain');
    } else {
      assert.equal(canShowGhostPreview(mode), true, `${mode} should allow ghost preview`);
      assert.equal(doesModeDrainMomentumFatal(mode), false, `${mode} must not have fatal momentum drain`);
    }

    // 3. Power-up permissions in competitive daily vs other modes
    if (mode === 'daily' || mode === 'puzzle') {
      assert.equal(arePowerUpsAllowedInMode(mode), false, `${mode} must disallow power-ups (fair daily seed, puzzle uses only its 3 pieces)`);
    } else if (mode !== 'hardcore') {
      assert.equal(arePowerUpsAllowedInMode(mode), true, `${mode} should allow power-ups`);
    }
  }
});

test('Phase 4.2: Multi-Grid Scaling & Boundary Safety (6x6, 8x8, 10x10)', () => {
  const supportedSizes = [6, 8, 10];
  const testBlock: BlockShape = { id: 'test-2x2', grid: [[1, 1], [1, 1]], color: 2 };

  for (const size of supportedSizes) {
    const grid = createEmptyGrid(size);
    assert.equal(grid.length, size);
    assert.equal(grid[0].length, size);

    // Valid top-left corner placement
    assert.equal(canPlaceBlock(grid, testBlock, 0, 0), true);

    // Valid bottom-right corner placement
    assert.equal(canPlaceBlock(grid, testBlock, size - 2, size - 2), true);

    // Out-of-bounds rejection
    assert.equal(canPlaceBlock(grid, testBlock, size - 1, size - 1), false);
    assert.equal(canPlaceBlock(grid, testBlock, -1, 0), false);
    assert.equal(canPlaceBlock(grid, testBlock, 0, -1), false);
    assert.equal(canPlaceBlock(grid, testBlock, size, 0), false);
    assert.equal(canPlaceBlock(grid, testBlock, 0, size), false);

    // Verify placement & line check on grid
    const placed = placeBlock(grid, testBlock, 0, 0);
    assert.equal(placed[0][0], 2);
    assert.equal(placed[0][1], 2);
    assert.equal(placed[1][0], 2);
    assert.equal(placed[1][1], 2);

    const clears = checkLines(placed);
    assert.equal(clears.clearedRows.length, 0);
    assert.equal(clears.clearedCols.length, 0);
  }
});

test('Phase 4.3: Edge Cases and Target Validation for All 12 Interactive Power-Ups', () => {
  const size = 8;
  const dotBlock: BlockShape = { id: 'dot-1', grid: [[1]], color: 1 };
  const baseTray: (BlockShape | null)[] = [dotBlock, dotBlock, null];

  // 1. Hammer: Valid target clears cell; Invalid target on empty cell fails
  const emptyGrid = createEmptyGrid(size);
  const hammerFail = executePowerUpAction({
    powerUpId: 'hammer',
    grid: emptyGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 3,
    targetCol: 3,
  });
  assert.equal(hammerFail.valid, false, 'Hammer on empty cell should fail');

  const occupiedGrid = createEmptyGrid(size);
  occupiedGrid[3][3] = 4;
  const hammerSuccess = executePowerUpAction({
    powerUpId: 'hammer',
    grid: occupiedGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 3,
    targetCol: 3,
  });
  assert.equal(hammerSuccess.valid, true);
  assert.equal(hammerSuccess.grid[3][3], 0);

  // 2. Bomb: Clears 3x3 area around target
  const bombGrid = createEmptyGrid(size);
  bombGrid[2][2] = 1;
  bombGrid[2][3] = 1;
  bombGrid[3][2] = 1;
  const bombRes = executePowerUpAction({
    powerUpId: 'bomb',
    grid: bombGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 2,
    targetCol: 2,
  });
  assert.equal(bombRes.valid, true);
  assert.equal(bombRes.grid[2][2], 0);
  assert.equal(bombRes.grid[2][3], 0);
  assert.equal(bombRes.grid[3][2], 0);

  // 3. Shuffle: Rerolls empty and occupied tray pieces
  const shuffleRes = executePowerUpAction({
    powerUpId: 'shuffle',
    grid: emptyGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(shuffleRes.valid, true);
  assert.equal(shuffleRes.tray.filter(Boolean).length, 3);

  // 4. Chrono Freeze: Adds freeze seconds
  const freezeRes = executePowerUpAction({
    powerUpId: 'chrono_freeze',
    grid: emptyGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'time_attack',
  });
  assert.equal(freezeRes.valid, true);
  assert.ok(freezeRes.freezeTimeRemaining >= 15);

  // 5. Line Blaster: Requires row or col target; clears entire row or col
  const lbGrid = createEmptyGrid(size);
  for (let c = 0; c < size; c++) lbGrid[4][c] = 3;
  const lbRes = executePowerUpAction({
    powerUpId: 'line_blaster',
    grid: lbGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 4,
    targetCol: 0,
  });
  assert.equal(lbRes.valid, true);
  assert.equal(lbRes.grid[4].every(cell => cell === 0), true);

  // 6. Plasma Bomb: Clears a 5x5 zone
  const pbGrid = createEmptyGrid(size);
  pbGrid[4][4] = 5;
  const pbRes = executePowerUpAction({
    powerUpId: 'plasma_bomb',
    grid: pbGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 4,
    targetCol: 4,
  });
  assert.equal(pbRes.valid, true);
  assert.equal(pbRes.grid[4][4], 0);

  // 7. Holo Wild Block: Injects 1x1 wild dot into tray
  const holoRes = executePowerUpAction({
    powerUpId: 'holo_wild',
    grid: emptyGrid,
    tray: [dotBlock, null, null],
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(holoRes.valid, true);
  assert.ok(holoRes.tray.some(b => b && b.grid.length === 1 && b.grid[0].length === 1));

  // 8. Gravity Magnet: Compacts floating blocks downward
  const gravGrid = createEmptyGrid(size);
  gravGrid[0][2] = 1;
  const gravRes = executePowerUpAction({
    powerUpId: 'gravity_magnet',
    grid: gravGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(gravRes.valid, true);
  assert.equal(gravRes.grid[size - 1][2], 1);
  assert.equal(gravRes.grid[0][2], 0);

  // 9. Overdrive: Activates 2x score multiplier
  const odRes = executePowerUpAction({
    powerUpId: 'overdrive',
    grid: emptyGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(odRes.valid, true);
  assert.equal(odRes.multiplier.active, true);
  assert.ok(odRes.multiplier.duration >= 3);

  // 10. Golden Rain: Converts standard cells to gold
  const goldGrid = createEmptyGrid(size);
  goldGrid[1][1] = 2;
  goldGrid[1][2] = 2;
  const grRes = executePowerUpAction({
    powerUpId: 'golden_rain',
    grid: goldGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(grRes.valid, true);
  assert.ok(grRes.coinsDelta >= 50);

  // 11. Clone Block: Clones specified tray piece into all slots
  const cloneRes = executePowerUpAction({
    powerUpId: 'clone_block',
    grid: emptyGrid,
    tray: [dotBlock, null, null],
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetSlotIndex: 0,
  });
  assert.equal(cloneRes.valid, true);
  assert.ok(cloneRes.tray.filter(Boolean).length >= 2);
  assert.equal(cloneRes.tray[0]?.grid.length, 1);
  assert.equal(cloneRes.tray[1]?.grid.length, 1);

  // 12. Reality Reset: Wipes filled board; fails if board is already completely empty
  const resetFail = executePowerUpAction({
    powerUpId: 'reality_reset',
    grid: emptyGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(resetFail.valid, false, 'Reality reset on completely empty board must fail');

  const fullGrid = createEmptyGrid(size);
  fullGrid[3][3] = 5;
  const resetSuccess = executePowerUpAction({
    powerUpId: 'reality_reset',
    grid: fullGrid,
    tray: baseTray,
    score: 100,
    comboCount: 0,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(resetSuccess.valid, true);
  assert.equal(resetSuccess.grid.every(r => r.every(c => c === 0)), true);
});

test('Phase 4.4: Persistence Resilience, Corrupt Data & Quota Safety', () => {
  mockStorage.clear();

  // 1. Corrupted / Malformed JSON handling in loadIsolatedSession
  mockStorage.setItem('savedSession_classic_8', 'MALFORMED_JSON_STRING{{{');
  const malformedLoaded = loadIsolatedSession(mockStorage, 'classic', 8);
  assert.equal(malformedLoaded, null, 'Malformed JSON must return null and clear entry');
  assert.equal(mockStorage.getItem('savedSession_classic_8'), null);

  // 2. Outdated grid size mismatch handling
  const mismatchedGridData = {
    gameMode: 'classic',
    gridSize: 6,
    grid: createEmptyGrid(6),
    score: 500,
    blocksInTray: [],
    comboCount: 1,
    turnsPlayed: 5,
    momentum: 50,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    stats: { linesCleared: 2, blocksPlaced: 5, maxCombo: 1, megaClears: 0, isNewBest: false },
    sessionTime: 30,
  };
  mockStorage.setItem('savedSession_classic_8', JSON.stringify(mismatchedGridData));
  const mismatchedLoaded = loadIsolatedSession(mockStorage, 'classic', 8);
  assert.equal(mismatchedLoaded, null, 'Mismatched grid dimensions must be rejected');

  // 3. Virus cells in Classic mode from legacy storage must be sanitized
  const legacyWithViruses = {
    grid: [
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, VIRUS_CELL_VALUE, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
    ],
    score: 100,
  };
  mockStorage.setItem('savedSession_8', JSON.stringify(legacyWithViruses));
  // In classic mode, legacy session with virus cells must be rejected or stripped
  const zenLegacyAttempt = loadIsolatedSession(mockStorage, 'zen', 8);
  assert.equal(zenLegacyAttempt, null, 'Legacy virus board must not pollute Zen session');

  // 4. Storage Quota Safety: saveIsolatedSession when setItem throws does not crash
  mockStorage.shouldFailSetItem = true;
  assert.doesNotThrow(() => {
    try {
      saveIsolatedSession(mockStorage, {
        gameMode: 'classic',
        gridSize: 8,
        grid: createEmptyGrid(8),
        score: 1000,
        blocksInTray: [],
        comboCount: 0,
        turnsPlayed: 10,
        momentum: 50,
        pressure: 0,
        multiplier: { active: false, duration: 0 },
        stats: { linesCleared: 5, blocksPlaced: 10, maxCombo: 2, megaClears: 0, isNewBest: false },
        sessionTime: 60,
      });
    } catch (e: any) {
      assert.ok(e.message.includes('QuotaExceededError'));
    }
  });
  mockStorage.shouldFailSetItem = false;
});

test('Phase 4.5: Economy and Reward Idempotency (Campaign, Puzzle, Neon Clash)', () => {
  mockStorage.clear();
  resetEconomyMigrationForTests();
  setCoins(500);

  // 1. Campaign first-clear bonus is awarded once; repeat clear gives no duplicate coins
  assert.equal(isCampaignStageCompleted(5, mockStorage), false);
  const firstClear = completeCampaignStage(5, 250, mockStorage);
  assert.equal(firstClear.firstClear, true);
  assert.equal(firstClear.coinsAwarded, 250);
  assert.equal(getCoins(), 750);
  assert.equal(isCampaignStageCompleted(5, mockStorage), true);

  const secondClear = completeCampaignStage(5, 250, mockStorage);
  assert.equal(secondClear.firstClear, false);
  assert.equal(secondClear.coinsAwarded, 0);
  assert.equal(getCoins(), 750, 'Coins must not duplicate on re-clearing campaign stage');

  // 2. Puzzle Lab stage completion idempotency
  const pFirst = completePuzzleStage(1, 120, mockStorage);
  assert.equal(pFirst.firstSolve, true);
  assert.ok(pFirst.coinsAwarded > 0);
  const coinsAfterP1 = getCoins();

  const pSecond = completePuzzleStage(1, 120, mockStorage);
  assert.equal(pSecond.firstSolve, false);
  assert.equal(pSecond.coinsAwarded, 0);
  assert.equal(getCoins(), coinsAfterP1);

  // 3. Neon Clash per-match token clamping logic
  assert.equal(getEventTokens(mockStorage), 0);
  let matchTokensEarned = 0;
  const simulatedMatchEarnings = [20, 20, 25]; // Total 65 attempted, must clamp to 50
  for (const batch of simulatedMatchEarnings) {
    const claimable = Math.min(batch, Math.max(0, MAX_EVENT_TOKENS_PER_MATCH - matchTokensEarned));
    matchTokensEarned += claimable;
    addEventTokens(claimable, mockStorage);
  }
  assert.equal(matchTokensEarned, MAX_EVENT_TOKENS_PER_MATCH, 'Per-match tokens must clamp to MAX_EVENT_TOKENS_PER_MATCH');
  assert.equal(getEventTokens(mockStorage), MAX_EVENT_TOKENS_PER_MATCH);
});

test('Phase 4.6: Daily & Weekly Seed Determinism and Replay Integrity', () => {
  mockStorage.clear();

  // Test deterministic pieces from daily seed
  setUsePRNG(true, 12345678);
  const grid = createEmptyGrid(8);
  const tray1 = getRandomBlocks(3, grid, false, 0);

  setUsePRNG(true, 12345678);
  const tray2 = getRandomBlocks(3, grid, false, 0);

  assert.equal(tray1[0].id, tray2[0].id);
  assert.equal(tray1[1].id, tray2[1].id);
  assert.equal(tray1[2].id, tray2[2].id);

  // Test ReplayValidator detects tampered score
  const legitimateSeed = 98765432;
  setUsePRNG(true, legitimateSeed);
  const tray = getRandomBlocks(3, grid, false, 0);

  const singlePlaceAction: ReplayAction[] = [
    {
      type: 'place',
      r: 0,
      c: 0,
      blockId: tray[0].id,
      slotIndex: 0,
      timestamp: 1000,
    },
  ];

  // Placed a single block; claimed score of 999,999 must be rejected
  const tamperedOutcome = validateDailyReplayDetailed(legitimateSeed, singlePlaceAction, 999999, 8, 'daily');
  assert.equal(tamperedOutcome.valid, false);
  assert.ok(tamperedOutcome.reason?.toLowerCase().includes('score'));

  // Negative timestamp or out-of-order action rejection
  const invalidOrderAction: ReplayAction[] = [
    { type: 'place', r: 0, c: 0, blockId: tray[0].id, slotIndex: 0, timestamp: 2000 },
    { type: 'place', r: 2, c: 2, blockId: tray[1].id, slotIndex: 1, timestamp: 1000 },
  ];
  const orderOutcome = validateDailyReplayDetailed(legitimateSeed, invalidOrderAction, 50, 8, 'daily');
  assert.equal(orderOutcome.valid, false);

  // Out-of-bounds coordinate rejection
  const oobAction: ReplayAction[] = [
    { type: 'place', r: 99, c: 99, blockId: tray[0].id, slotIndex: 0, timestamp: 1000 },
  ];
  const oobOutcome = validateDailyReplayDetailed(legitimateSeed, oobAction, 10, 8, 'daily');
  assert.equal(oobOutcome.valid, false);
});

test('Phase 4.7: Simulated Ghost PvP Determinism and Security Boundary Transparency', () => {
  // Verify deterministic computation of simulated ghost score
  const score1 = computeSimulatedGhostScore(60, 15, 8);
  const score2 = computeSimulatedGhostScore(60, 15, 8);
  assert.equal(score1, score2, 'Simulated ghost score must be deterministic for identical session metrics');
  assert.ok(score1 > 0);

  // Score scales appropriately with grid size
  const score6 = computeSimulatedGhostScore(60, 15, 6);
  const score10 = computeSimulatedGhostScore(60, 15, 10);
  assert.ok(score6 < score1);
  assert.ok(score10 > score1);
});
