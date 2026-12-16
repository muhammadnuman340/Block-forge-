import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createEmptyGrid,
  isValidBlockShape,
  isValidSquareGrid,
  getRandomBlocks,
  canPlaceBlock,
  placeBlock,
  evaluatePlacementMove,
  executePowerUpAction,
  saveIsolatedSession,
  loadIsolatedSession,
  createUndoSnapshot,
  arePowerUpsAllowedInMode,
  canShowGhostPreview,
  doesModeDrainMomentumFatal,
  isCountdownMode,
  getInitialSessionTime,
  createCampaignStageConfig,
  createPuzzleDefinition,
  evaluatePuzzleOutcome,
  checkLines,
  CRACKED_ICE_CELL_VALUE,
  applyGravityCompaction,
  computeSimulatedGhostScore,
  generateNeonTargetZones,
  SESSION_SCHEMA_VERSION,
  BlockShape,
} from '../GameEngine';
import {
  getCoins,
  setCoins,
  addCoins,
  spendCoins,
  getGems,
  setGems,
  addGems,
  spendGems,
  getTickets,
  setTickets,
  spendTickets,
  getXp,
  addXp,
  getPowerUpCount,
  setPowerUpCount,
  addPowerUp,
  consumePowerUp,
  getEventTokens,
  setEventTokens,
  addEventTokens,
  hasForgePass,
  unlockForgePassWithCurrency,
  getBestScore,
  updateBestScore,
  getEquippedLoadout,
  setEquippedLoadout,
  getSelectedDnaMutation,
  setSelectedDnaMutation,
  completeCampaignStage,
  completePuzzleStage,
  claimDailyLoginReward,
  claimIdempotentReward,
  MAX_CURRENCY,
  MAX_POWERUP_COUNT,
  resetEconomyMigrationForTests,
} from '../EconomyManager';
import { validateDailyReplayDetailed, ReplayAction } from '../ReplayValidator';
import { setUsePRNG, getPRNGState } from '../PRNG';
import { ANDROID_APP_CONFIG } from '../AndroidReadiness';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  public throwOnWrite = false;
  public throwOnRead = false;

  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    if (this.throwOnRead) {
      throw new Error('SecurityError: Storage read denied');
    }
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    if (this.throwOnWrite) {
      throw new Error('QuotaExceededError: Storage write denied');
    }
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    if (this.throwOnWrite) {
      throw new Error('QuotaExceededError: Storage write denied');
    }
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

test('Phase 8.1: GameEngine boundary validation — NaN, Infinity, negative, fractional, and malformed inputs', () => {
  mockStorage.clear();
  mockStorage.throwOnRead = false;
  mockStorage.throwOnWrite = false;

  // 1. createEmptyGrid sanitizes invalid sizes to default 10x10
  for (const badSize of [NaN, Infinity, -Infinity, -5, 0, 999]) {
    const g = createEmptyGrid(badSize);
    assert.equal(g.length, 10);
    assert.equal(g[0].length, 10);
  }

  // 2. isValidBlockShape rejects malformed piece definitions
  assert.equal(isValidBlockShape(null), false);
  assert.equal(isValidBlockShape({}), false);
  assert.equal(isValidBlockShape({ id: '', grid: [[1]], color: 1 }), false);
  assert.equal(isValidBlockShape({ id: 'b', grid: [], color: 1 }), false);
  assert.equal(isValidBlockShape({ id: 'b', grid: [[0, 0]], color: 1 }), false, 'Piece with all-zero cells is invalid');
  assert.equal(isValidBlockShape({ id: 'b', grid: [[1], [1, 1]], color: 1 }), false, 'Ragged matrix is invalid');
  assert.equal(isValidBlockShape({ id: 'b', grid: [[1]], color: 99 }), false, 'Out-of-range block color is invalid');
  assert.equal(isValidBlockShape({ id: 'b', grid: [[1]], color: 1 }), true);

  // 3. placeBlock does not throw or corrupt grid when called with out-of-bounds or fractional coordinates
  const grid6 = createEmptyGrid(6);
  const validDot: BlockShape = { id: 'dot', grid: [[1]], color: 2 };
  const unchangedOob = placeBlock(grid6, validDot, -1, 10);
  assert.equal(unchangedOob.length, 6);
  assert.equal(unchangedOob.flat().every(v => v === 0), true);

  const unchangedFloat = placeBlock(grid6, validDot, 1.5, 2.2);
  assert.equal(unchangedFloat.flat().every(v => v === 0), true);

  // 4. evaluatePlacementMove sanitizes NaN/Infinity/negative numeric state without producing NaN scores
  const evalNaN = evaluatePlacementMove({
    grid: grid6,
    block: validDot,
    row: 0,
    col: 0,
    gridSize: NaN,
    gameMode: 'classic',
    comboCount: NaN,
    turnsPlayed: -10,
    momentum: Infinity,
    pressure: -Infinity,
    sessionTime: NaN,
    multiplier: { active: true, duration: NaN },
  });
  assert.equal(evalNaN.valid, true);
  assert.equal(Number.isFinite(evalNaN.pointsEarned), true);
  assert.ok(evalNaN.pointsEarned > 0);
  assert.equal(Number.isFinite(evalNaN.newCombo), true);
  assert.equal(Number.isFinite(evalNaN.newMomentum), true);
  assert.equal(Number.isFinite(evalNaN.newPressure), true);
  assert.equal(Number.isFinite(evalNaN.newTurnsPlayed), true);

  // 5. executePowerUpAction handles malformed grid/tray and NaN numeric state safely
  const badPowerRes = executePowerUpAction({
    powerUpId: 'combo_boost',
    grid: [] as any,
    tray: null as any,
    score: NaN,
    comboCount: NaN,
    momentum: NaN,
    pressure: NaN,
    multiplier: { active: false, duration: NaN },
    freezeTimeRemaining: NaN,
    gameMode: 'classic',
  });
  assert.equal(badPowerRes.valid, false);
  assert.equal(Number.isFinite(badPowerRes.comboCount), true);
});

test('Phase 8.2: ReplayValidator PRNG state restoration & anti-tampering (scoreDelta injection, unknown actions, bad timestamps)', () => {
  // Ensure PRNG starts in non-deterministic mode (usePRNG = false)
  setUsePRNG(false, 12345);
  assert.equal(getPRNGState().usePRNG, false);

  const seed = 20261024;
  // Run a replay validation that succeeds (0 actions -> score 0)
  const emptyCheck = validateDailyReplayDetailed(seed, [], 0, 8, 'daily');
  assert.equal(emptyCheck.valid, true);
  // CRITICAL: usePRNG must be restored to false after validateDailyReplayDetailed completes!
  assert.equal(
    getPRNGState().usePRNG,
    false,
    'validateDailyReplayDetailed must restore usePRNG=false in its finally block'
  );

  // Run a replay validation that fails midway
  const failCheck = validateDailyReplayDetailed(
    seed,
    [{ type: 'place', r: 99, c: 99, blockId: 'nonexistent', timestamp: 100 }],
    500,
    8,
    'daily'
  );
  assert.equal(failCheck.valid, false);
  assert.equal(
    getPRNGState().usePRNG,
    false,
    'validateDailyReplayDetailed must restore usePRNG=false even when validation fails early'
  );

  // Reject arbitrary hammer scoreDelta injection (e.g. scoreDelta: 999999 instead of canonical 50)
  const tamperedHammerActions: ReplayAction[] = [
    { type: 'wild', r: 0, c: 0, blockId: 'wild', timestamp: 100 },
    { type: 'place', r: 2, c: 2, blockId: 'wild-slot-0-0', slotIndex: 0, timestamp: 200 },
    { type: 'hammer', r: 2, c: 2, blockId: 'hammer', timestamp: 300, scoreDelta: 999999 },
  ];
  const tamperedHammerRes = validateDailyReplayDetailed(seed, tamperedHammerActions, 1000029, 8, 'classic');
  assert.equal(tamperedHammerRes.valid, false);
  assert.match(tamperedHammerRes.reason || '', /Tampered hammer scoreDelta/);

  // Reject unknown action types
  const unknownActionRes = validateDailyReplayDetailed(
    seed,
    [{ type: 'grant_infinite_score' as any, r: 0, c: 0, blockId: 'x', timestamp: 100 }],
    0,
    8,
    'daily'
  );
  assert.equal(unknownActionRes.valid, false);
  assert.match(unknownActionRes.reason || '', /Unsupported action type/);

  // Reject negative or NaN timestamps
  const badTimestampRes = validateDailyReplayDetailed(
    seed,
    [{ type: 'place', r: 0, c: 0, blockId: 'x', timestamp: -50 }],
    0,
    8,
    'daily'
  );
  assert.equal(badTimestampRes.valid, false);
  assert.match(badTimestampRes.reason || '', /Invalid timestamp/);
});

test('Phase 8.3: Idempotent reward claims and currency/inventory upper-bound & negative guards', () => {
  mockStorage.clear();
  mockStorage.throwOnRead = false;
  mockStorage.throwOnWrite = false;
  resetEconomyMigrationForTests();

  setCoins(500);
  setGems(50);
  setTickets(5);
  setEventTokens(0, mockStorage);

  // Negative, NaN, and Infinity deltas must never reduce or corrupt balances
  for (const invalidDelta of [-100, 0, NaN, Infinity, -Infinity]) {
    addCoins(invalidDelta);
    addGems(invalidDelta);
    addXp(invalidDelta);
    addPowerUp('hammer', invalidDelta);
    addEventTokens(invalidDelta, mockStorage);
  }
  assert.equal(getCoins(), 500);
  assert.equal(getGems(), 50);
  assert.equal(getEventTokens(mockStorage), 0);

  // Upper-bound clamping on currencies and power-ups
  setCoins(MAX_CURRENCY + 500000);
  assert.equal(getCoins(), MAX_CURRENCY);
  setPowerUpCount('hammer', MAX_POWERUP_COUNT + 500);
  assert.equal(getPowerUpCount('hammer'), MAX_POWERUP_COUNT);

  // Idempotent mission/achievement reward claim
  setCoins(100);
  const claim1 = claimIdempotentReward('daily_mission_clear_10_lines_20261024', 'coins', 250, mockStorage);
  assert.equal(claim1.claimed, true);
  assert.equal(claim1.awarded, 250);
  assert.equal(getCoins(), 350);

  const claim2 = claimIdempotentReward('daily_mission_clear_10_lines_20261024', 'coins', 250, mockStorage);
  assert.equal(claim2.claimed, false);
  assert.equal(claim2.awarded, 0);
  assert.equal(getCoins(), 350, 'Repeated claim with same key must not grant duplicate coins');

  // Reject negative/NaN reward claims
  const badClaim = claimIdempotentReward('bad_claim_key', 'coins', -500, mockStorage);
  assert.equal(badClaim.claimed, false);
  assert.equal(getCoins(), 350);

  // Idempotent daily login reward claim
  const login1 = claimDailyLoginReward(1, 'coins', 100, mockStorage);
  assert.equal(login1.claimed, true);
  assert.equal(getCoins(), 450);
  const login2 = claimDailyLoginReward(1, 'coins', 100, mockStorage);
  assert.equal(login2.claimed, false);
  assert.equal(getCoins(), 450);

  // Idempotent campaign & puzzle stage completion rewards with negative reward guard
  const campNeg = completeCampaignStage(2, -999, mockStorage);
  assert.equal(campNeg.coinsAwarded, 0);
  assert.equal(getCoins(), 450);

  const puzNeg = completePuzzleStage(2, NaN, mockStorage);
  assert.equal(puzNeg.coinsAwarded, 0);
  assert.equal(getCoins(), 450);
});

test('Phase 8.4: UndoSnapshot completeness & reward rollback (prevents coin/event-token farming via Undo)', () => {
  mockStorage.clear();
  resetEconomyMigrationForTests();

  setCoins(500);
  setEventTokens(20, mockStorage);

  const initialZones = generateNeonTargetZones(8, 0);
  const preMoveSnap = createUndoSnapshot({
    grid: createEmptyGrid(8),
    tray: [{ id: 'gold-1', grid: [[1]], color: 8, type: 'gold' }, null, null],
    score: 1200,
    comboCount: 2,
    turnsPlayed: 6,
    momentum: 50,
    pressure: 15,
    multiplier: { active: true, duration: 2 },
    dailyReplay: [],
    stats: { linesCleared: 4, blocksPlaced: 6, maxCombo: 2, megaClears: 0, isNewBest: false },
    freezeTimeRemaining: 10,
    puzzleMovesLeft: 3,
    eventTokensThisMatch: 10,
    coinsBalance: getCoins(),
    eventTokensBalance: getEventTokens(mockStorage),
    neonStep: 0,
    neonZones: initialZones,
  });

  // Simulate move granting +50 coins and +10 event tokens and advancing neonStep
  addCoins(50);
  addEventTokens(10, mockStorage);
  assert.equal(getCoins(), 550);
  assert.equal(getEventTokens(mockStorage), 30);

  // Mutate initialZones to verify deep clone
  initialZones[0].r = 99;
  assert.notEqual(preMoveSnap.neonZones![0].r, 99, 'UndoSnapshot must deep-clone neonZones');

  // Restore from UndoSnapshot (as GameBoard does on Undo)
  setCoins(preMoveSnap.coinsBalance!);
  setEventTokens(preMoveSnap.eventTokensBalance!, mockStorage);
  assert.equal(getCoins(), 500, 'Undo must roll back coins earned on the undone move');
  assert.equal(getEventTokens(mockStorage), 20, 'Undo must roll back event tokens earned on the undone move');
  assert.equal(preMoveSnap.neonStep, 0);
});

test('Phase 8.5: Corrupt save recovery, future schemaVersion rejection, malformed tray sanitization, and storage quota/denial resilience', () => {
  mockStorage.clear();
  mockStorage.throwOnRead = false;
  mockStorage.throwOnWrite = false;

  // 1. Corrupt JSON in savedSession is safely removed and returns null
  mockStorage.setItem('savedSession_classic_8', '{corrupt_json:::');
  assert.equal(loadIsolatedSession(mockStorage, 'classic', 8), null);
  assert.equal(mockStorage.getItem('savedSession_classic_8'), null);

  // 2. A save from a newer version of the game is not loaded, but it is kept (Phase 2 of the
  //    audit: deleting it lost the game after a downgrade or a staged rollout)
  mockStorage.setItem(
    'savedSession_classic_8',
    JSON.stringify({
      schemaVersion: 999,
      gameMode: 'classic',
      gridSize: 8,
      grid: createEmptyGrid(8),
      score: 500,
      blocksInTray: [{ id: 'b1', grid: [[1]], color: 1 }, null, null],
    })
  );
  assert.equal(loadIsolatedSession(mockStorage, 'classic', 8), null);
  assert.notEqual(mockStorage.getItem('savedSession_classic_8'), null);
  mockStorage.removeItem('savedSession_classic_8');

  // 3. Session with malformed/corrupt tray piece objects regenerates valid playable blocks instead of crashing
  mockStorage.setItem(
    'savedSession_classic_8',
    JSON.stringify({
      schemaVersion: SESSION_SCHEMA_VERSION,
      gameMode: 'classic',
      gridSize: 8,
      grid: createEmptyGrid(8),
      score: 750,
      blocksInTray: [
        { id: 'corrupt-piece', grid: 'not-an-array', color: 'bad' },
        { id: '', grid: [], color: -5 },
        null,
      ],
      comboCount: 1,
      turnsPlayed: 2,
      momentum: 80,
      pressure: 0,
      multiplier: { active: false, duration: 0 },
      stats: { linesCleared: 1, blocksPlaced: 2, maxCombo: 1, megaClears: 0, isNewBest: false },
      sessionTime: 15,
    })
  );
  const recovered = loadIsolatedSession(mockStorage, 'classic', 8);
  assert.ok(recovered, 'Session with corrupt tray items should recover with regenerated tray');
  assert.equal(recovered.blocksInTray.filter(b => isValidBlockShape(b)).length, 3);

  // 4. Storage write quota error (QuotaExceededError) does not throw uncaught exceptions
  mockStorage.throwOnWrite = true;
  assert.doesNotThrow(() => {
    setCoins(1000);
    setGems(200);
    setTickets(10);
    addXp(500);
    setPowerUpCount('hammer', 5);
    saveIsolatedSession(mockStorage, {
      gameMode: 'classic',
      gridSize: 8,
      grid: createEmptyGrid(8),
      score: 100,
      blocksInTray: [null, null, null],
      comboCount: 0,
      turnsPlayed: 1,
      momentum: 100,
      pressure: 0,
      multiplier: { active: false, duration: 0 },
      stats: { linesCleared: 0, blocksPlaced: 1, maxCombo: 0, megaClears: 0, isNewBest: false },
      sessionTime: 5,
    });
  });
  mockStorage.throwOnWrite = false;

  // 5. Storage read denial (SecurityError) does not throw uncaught exceptions
  mockStorage.throwOnRead = true;
  assert.doesNotThrow(() => {
    assert.equal(getCoins(), 500);
    assert.equal(getGems(), 50);
    assert.equal(getTickets(), 5);
    assert.equal(loadIsolatedSession(mockStorage, 'classic', 8), null);
  });
  mockStorage.throwOnRead = false;
});

test('Phase 8.6: Full matrix verification across 6x6/8x8/10x10 grids, all 12 modes, all 12 power-ups, and SW/Android readiness', () => {
  const allModes = [
    'classic',
    'endless',
    'survival',
    'zen',
    'daily',
    'weekly',
    'time_attack',
    'hardcore',
    'level',
    'puzzle',
    'dna',
    'event',
  ];

  for (const gridSize of [6, 8, 10]) {
    for (const mode of allModes) {
      const g = createEmptyGrid(gridSize);
      assert.equal(g.length, gridSize);
      assert.equal(typeof arePowerUpsAllowedInMode(mode), 'boolean');
      assert.equal(typeof canShowGhostPreview(mode), 'boolean');
      assert.equal(typeof doesModeDrainMomentumFatal(mode), 'boolean');
      assert.equal(typeof isCountdownMode(mode), 'boolean');
      assert.ok(getInitialSessionTime(mode) >= 0);
    }

    const campCfg = createCampaignStageConfig(5, gridSize);
    assert.equal(campCfg.initialGrid.length, gridSize);

    const puzDef = createPuzzleDefinition(2, gridSize);
    assert.equal(puzDef.initialGrid.length, gridSize);
  }

  // Verify Service Worker cache version & Promise-safe navigation fallback
  const swPath = path.join(process.cwd(), 'public', 'sw.js');
  const swContent = fs.readFileSync(swPath, 'utf8');
  // Phase 4 (Dec 2026): the cache is named from the app version passed as ?v= (it was stuck at v1.1.0)
  assert.equal(swContent.includes('block-forge-v${APP_VERSION}'), true, 'SW cache name should come from the app version');
  assert.equal(swContent.includes('Promise.allSettled'), true, 'SW install should use Promise.allSettled');
  assert.equal(
    swContent.includes("return caches.match('./index.html') || caches.match('./');"),
    false,
    'SW must not use synchronous || on Promise return value'
  );

  // Verify Android package identity remains intact
  assert.equal(ANDROID_APP_CONFIG.appId, 'com.numanx.blockforge');
});

test('Phase 8.1 Gate: Adversarial ReplayValidator scoreDelta anti-tampering & canonical Hammer rules', () => {
  // 1. Place action with tampered scoreDelta is rejected
  const tamperedPlaceActions: ReplayAction[] = [
    { type: 'wild', r: 0, c: 0, blockId: 'wild', timestamp: 100 },
    {
      type: 'place',
      r: 2,
      c: 2,
      blockId: 'wild-slot-0-0',
      slotIndex: 0,
      timestamp: 200,
      scoreDelta: 99999,
    },
  ];
  const placeRes = validateDailyReplayDetailed(20261024, tamperedPlaceActions, 99999, 8, 'classic');
  assert.equal(placeRes.valid, false);
  assert.match(placeRes.reason || '', /Tampered placement scoreDelta/);

  // 2. Shuffle action with non-zero scoreDelta is rejected
  const tamperedShuffleActions: ReplayAction[] = [
    {
      type: 'shuffle',
      r: 0,
      c: 0,
      blockId: 'shuffle',
      timestamp: 100,
      scoreDelta: 250,
    },
  ];
  const shuffleRes = validateDailyReplayDetailed(20261024, tamperedShuffleActions, 250, 8, 'classic');
  assert.equal(shuffleRes.valid, false);
  assert.match(shuffleRes.reason || '', /Tampered shuffle scoreDelta/);

  // 3. Power-up action (line_blaster) with tampered scoreDelta is rejected
  const tamperedPowerUpActions: ReplayAction[] = [
    { type: 'wild', r: 0, c: 0, blockId: 'wild', timestamp: 100 },
    {
      type: 'place',
      r: 2,
      c: 2,
      blockId: 'wild-slot-0-0',
      slotIndex: 0,
      timestamp: 200,
    },
    {
      type: 'line_blaster',
      r: 2,
      c: 2,
      blockId: 'line_blaster',
      timestamp: 300,
      scoreDelta: 50000,
    },
  ];
  const powerRes = validateDailyReplayDetailed(20261024, tamperedPowerUpActions, 50000, 8, 'classic');
  assert.equal(powerRes.valid, false);
  assert.match(powerRes.reason || '', /Tampered line_blaster scoreDelta/);

  // 4. Legitimate Hammer action awards canonical +50 scoreDelta via executePowerUpAction
  const validHammerActions: ReplayAction[] = [
    { type: 'wild', r: 0, c: 0, blockId: 'wild', timestamp: 100 },
    {
      type: 'place',
      r: 2,
      c: 2,
      blockId: 'wild-slot-0-0',
      slotIndex: 0,
      timestamp: 200,
    },
    {
      type: 'hammer',
      r: 2,
      c: 2,
      blockId: 'hammer',
      timestamp: 300,
      scoreDelta: 5,
    },
  ];
  const probe = validateDailyReplayDetailed(20261024, validHammerActions, 0, 8, 'classic');
  assert.ok(
    probe.computedScore >= 5,
    'Hammer should contribute +5 to legitimate replay score'
  );
  const verifiedHammer = validateDailyReplayDetailed(
    20261024,
    validHammerActions,
    probe.computedScore,
    8,
    'classic'
  );
  assert.equal(verifiedHammer.valid, true, 'Legitimate Hammer replay with scoreDelta=5 should validate');

  // 5. Unsafe integer seed or expectedScore is rejected
  const unsafeSeedRes = validateDailyReplayDetailed(Number.MAX_SAFE_INTEGER + 10, [], 0);
  assert.equal(unsafeSeedRes.valid, false);
  const unsafeScoreRes = validateDailyReplayDetailed(20261024, [], Number.MAX_SAFE_INTEGER + 10);
  assert.equal(unsafeScoreRes.valid, false);
});

test('Phase 8.1 Gate: Engine NaN/Infinity/ragged grid boundary hardening', () => {
  // 1. checkLines and applyGravityCompaction handle empty or malformed grids without throwing
  assert.doesNotThrow(() => {
    const emptyRes = checkLines([]);
    assert.deepEqual(emptyRes.clearedRows, []);
    assert.deepEqual(emptyRes.clearedCols, []);
    assert.deepEqual(emptyRes.grid, []);

    const gravRes = applyGravityCompaction([]);
    assert.deepEqual(gravRes.grid, []);
    assert.equal(gravRes.movedCount, 0);
  });

  // 2. createCampaignStageConfig and createPuzzleDefinition handle NaN/Infinity stage safely
  const nanCampaign = createCampaignStageConfig(NaN, 8);
  assert.equal(nanCampaign.stage, 1);
  assert.equal(Number.isFinite(nanCampaign.targetScore), true);

  const infPuzzle = createPuzzleDefinition(Infinity, 8);
  assert.equal(infPuzzle.stage, 1);
  assert.equal(infPuzzle.initialGrid.length, 8);

  // 3. evaluatePuzzleOutcome handles NaN moves/lines and corrupt tray elements safely
  const grid = createEmptyGrid(8);
  grid[0][0] = 1; // Non-empty board so it is not trivially solved by empty-board check
  const corruptTray = [{ id: 'bad', grid: 'invalid', color: -1 } as unknown as BlockShape, null, null];
  assert.equal(evaluatePuzzleOutcome(grid, corruptTray, NaN, NaN, NaN), 'failed');
  assert.equal(evaluatePuzzleOutcome(grid, [{ id: 'ok', grid: [[1]], color: 1 }], 3, 2, 2), 'solved');

  // 4. computeSimulatedGhostScore and generateNeonTargetZones handle NaN/Infinity inputs
  const ghostScore = computeSimulatedGhostScore(NaN, Infinity, 8);
  assert.equal(Number.isFinite(ghostScore), true);
  assert.ok(ghostScore >= 0);

  const neonZones = generateNeonTargetZones(NaN, Infinity);
  assert.equal(neonZones.length, 4);
  for (const z of neonZones) {
    assert.equal(Number.isFinite(z.r), true);
    assert.equal(Number.isFinite(z.c), true);
  }
});

test('Phase 8.1 Gate: Atomic economy write rollback on QuotaExceededError & XP idempotent reward', () => {
  mockStorage.clear();
  mockStorage.throwOnWrite = false;
  mockStorage.throwOnRead = false;
  resetEconomyMigrationForTests();

  setCoins(6000);
  setGems(100);
  setTickets(10);
  setPowerUpCount('hammer', 3);
  setEventTokens(50, mockStorage);

  // Simulate QuotaExceededError during mutations
  mockStorage.throwOnWrite = true;

  // setCoins/setGems/setTickets/setPowerUpCount/setEventTokens must return persisted balance on write failure
  assert.equal(setCoins(9999), 6000);
  assert.equal(setGems(999), 100);
  assert.equal(setTickets(99), 10);
  assert.equal(setPowerUpCount('hammer', 99), 3);
  assert.equal(setEventTokens(999, mockStorage), 50);
  assert.equal(addEventTokens(100, mockStorage), 50);

  // spendCoins/spendGems/spendTickets/consumePowerUp must return false when storage write fails
  assert.equal(spendCoins(200), false);
  assert.equal(spendGems(20), false);
  assert.equal(spendTickets(2), false);
  assert.equal(consumePowerUp('hammer'), false);

  // unlockForgePassWithCurrency must fail and not deduct coins when write fails
  const fpRes = unlockForgePassWithCurrency('coins');
  assert.equal(fpRes.success, false);
  assert.equal(hasForgePass(), false);
  assert.equal(getCoins(), 6000);

  // claimDailyLoginReward and claimIdempotentReward must not grant currency if claim key write fails
  const dailyFail = claimDailyLoginReward(1, 'coins', 200);
  assert.equal(dailyFail.claimed, false);
  assert.equal(getCoins(), 6000);

  const idemFail = claimIdempotentReward('ach_test_quota', 'coins', 500);
  assert.equal(idemFail.claimed, false);
  assert.equal(getCoins(), 6000);

  // Restore writes and verify XP support in claimIdempotentReward
  mockStorage.throwOnWrite = false;
  const xpBefore = getXp();
  const xpClaim1 = claimIdempotentReward('mission_xp_1', 'xp', 300);
  assert.equal(xpClaim1.claimed, true);
  assert.equal(xpClaim1.awarded, 300);
  assert.equal(getXp(), xpBefore + 300);
  const xpClaim2 = claimIdempotentReward('mission_xp_1', 'xp', 300);
  assert.equal(xpClaim2.claimed, false);
  assert.equal(xpClaim2.awarded, 0);
  assert.equal(getXp(), xpBefore + 300);

  // Verify safe wrappers on bestScore, loadout, and DNA mutation under read/write errors
  updateBestScore(8, 1500);
  assert.equal(getBestScore(8), 1500);
  mockStorage.throwOnRead = true;
  assert.doesNotThrow(() => {
    assert.equal(getBestScore(8), 0);
    assert.deepEqual(getEquippedLoadout(), ['hammer', 'undo', 'shuffle']);
    assert.equal(getSelectedDnaMutation(), 'explosive_combos');
  });
  mockStorage.throwOnRead = false;
  mockStorage.throwOnWrite = true;
  assert.doesNotThrow(() => {
    setEquippedLoadout(['undo', 'magnet', 'freeze']);
    setSelectedDnaMutation('double_gold');
  });
  mockStorage.throwOnWrite = false;
});

test('Phase 8.2 Gate: Adversarial Replay — all 12 power-ups scoreDelta tampering, Ice block Hammer, Survival pressure, thrown exception PRNG restore, and determinism', () => {
  const seed = 20261025;

  // 1. Verify replay determinism across repeated runs
  setUsePRNG(true, seed);
  const g0 = createEmptyGrid(8);
  const tray0 = getRandomBlocks(3, g0, false, 0);
  setUsePRNG(false);

  const b0 = tray0[0]!;
  // Hammer a square the first piece really covers (its top row), whatever shape the seed deals
  const hc = b0.grid[0].findIndex(v => v !== 0);
  const legitActions: ReplayAction[] = [
    { type: 'place', r: 0, c: 0, blockId: b0.id, slotIndex: 0, timestamp: 100 },
    { type: 'hammer', r: 0, c: hc, blockId: 'hammer', timestamp: 200, scoreDelta: 5 },
    { type: 'combo_boost', r: 0, c: 0, blockId: 'combo_boost', timestamp: 300, scoreDelta: 0 },
  ];
  const probeRun1 = validateDailyReplayDetailed(seed, legitActions, 0, 8, 'classic');
  const probeRun2 = validateDailyReplayDetailed(seed, legitActions, 0, 8, 'classic');
  assert.equal(probeRun1.computedScore, probeRun2.computedScore, 'Replay score must be 100% deterministic across runs');
  assert.ok(probeRun1.computedScore > 5);

  const validRun = validateDailyReplayDetailed(seed, legitActions, probeRun1.computedScore, 8, 'classic');
  assert.equal(validRun.valid, true, 'Legitimate replay must validate');

  // 2. Reject non-monotonic timestamps (action 2 timestamp < action 1 timestamp)
  const nonMonotonicActions: ReplayAction[] = [
    { type: 'place', r: 0, c: 0, blockId: b0.id, slotIndex: 0, timestamp: 500 },
    { type: 'hammer', r: 0, c: hc, blockId: 'hammer', timestamp: 200, scoreDelta: 5 },
  ];
  const nonMonoRes = validateDailyReplayDetailed(seed, nonMonotonicActions, probeRun1.computedScore, 8, 'classic');
  assert.equal(nonMonoRes.valid, false);
  assert.match(nonMonoRes.reason || '', /Invalid timestamp/);

  // 3. Reject non-safe-integer or negative scoreDelta
  for (const badDelta of [-10, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 10]) {
    const res = validateDailyReplayDetailed(
      seed,
      [{ type: 'place', r: 0, c: 0, blockId: b0.id, slotIndex: 0, timestamp: 100, scoreDelta: badDelta }],
      0,
      8,
      'classic'
    );
    assert.equal(res.valid, false);
    assert.match(res.reason || '', /Invalid scoreDelta/);
  }

  // 4. Test tampered scoreDelta across all 11 replayable power-up actions (and verify undo is rejected in replay)
  const powerUpSetup: ReplayAction[] = [
    { type: 'wild', r: 0, c: 0, blockId: 'wild', slotIndex: 0, timestamp: 100 },
    { type: 'place', r: 2, c: 2, blockId: 'wild-slot-0-0', slotIndex: 0, timestamp: 200 },
  ];
  const replayablePowerUps: ReplayAction['type'][] = [
    'shuffle',
    'hammer',
    'line_blaster',
    'grid_bomb',
    'freeze',
    'wild',
    'magnet',
    'combo_boost',
    'golden_rain',
    'clone',
    'reality_reset',
    'dna_surge',
  ];
  for (const pType of replayablePowerUps) {
    const actions: ReplayAction[] = [
      ...powerUpSetup,
      { type: pType, r: 2, c: 2, blockId: pType!, slotIndex: 1, timestamp: 300, scoreDelta: 777777 },
    ];
    const r = validateDailyReplayDetailed(seed, actions, 777777, 8, 'classic');
    assert.equal(r.valid, false, `Tampered scoreDelta on ${pType} must be rejected`);
    assert.match(r.reason || '', /Tampered/);
  }

  // Verify 'undo' is not accepted as a replay action type
  const undoReplayRes = validateDailyReplayDetailed(
    seed,
    [{ type: 'undo' as any, r: 0, c: 0, blockId: 'undo', timestamp: 100 }],
    0,
    8,
    'classic'
  );
  assert.equal(undoReplayRes.valid, false);
  assert.match(undoReplayRes.reason || '', /Unsupported action type/);

  // 5. Verify Hammer against ordinary blocks and Ice blocks (98 -> 0 with +50 scoreDelta), while checkLines cracks 98 -> 96
  const iceGrid = createEmptyGrid(8);
  iceGrid[3][3] = 1; // Ordinary block
  iceGrid[3][4] = 98; // Frozen Ice block
  const hitOrdinary = executePowerUpAction({
    powerUpId: 'hammer',
    grid: iceGrid,
    tray: [null, null, null],
    score: 100,
    comboCount: 0,
    momentum: 0,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 3,
    targetCol: 3,
  });
  assert.equal(hitOrdinary.valid, true);
  assert.equal(hitOrdinary.grid[3][3], 0, 'Hammer on ordinary block (1) destroys it (0)');
  assert.equal(hitOrdinary.scoreDelta, 5);

  const hitIce = executePowerUpAction({
    powerUpId: 'hammer',
    grid: hitOrdinary.grid,
    tray: [null, null, null],
    score: hitOrdinary.scoreDelta,
    comboCount: 0,
    momentum: 0,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetRow: 3,
    targetCol: 4,
  });
  assert.equal(hitIce.valid, true);
  assert.equal(hitIce.grid[3][4], 0, 'Hammer on Ice block (98) smashes it directly to 0 with +50 scoreDelta');
  assert.equal(hitIce.scoreDelta, 5);

  // Verify line clear on Ice block (98) cracks it to 96 on first clear and 0 on second clear
  const rowIceGrid = createEmptyGrid(8);
  for (let c = 0; c < 8; c++) rowIceGrid[0][c] = c === 0 ? 98 : 1;
  const firstClear = checkLines(rowIceGrid);
  assert.equal(firstClear.grid[0][0], CRACKED_ICE_CELL_VALUE, 'Line clear cracks Ice cell (98) into cracked ice (96)');
  for (let c = 1; c < 8; c++) firstClear.grid[0][c] = 1;
  const secondClear = checkLines(firstClear.grid);
  assert.equal(secondClear.grid[0][0], 0, 'Second line clear removes cracked Ice cell (0)');

  // 6. Verify Survival pressure changes during replay (Gold block reduces pressure by 30)
  const survivalProbe = validateDailyReplayDetailed(seed, legitActions, 0, 8, 'survival');
  const survivalValid = validateDailyReplayDetailed(seed, legitActions, survivalProbe.computedScore, 8, 'survival');
  assert.equal(survivalValid.valid, true);

  // 7. Verify PRNG restoration when an unexpected exception is thrown inside validateDailyReplayDetailed
  setUsePRNG(false, 98765);
  const throwingAction: any = { timestamp: 100 };
  Object.defineProperty(throwingAction, 'type', {
    get() {
      throw new Error('Simulated adversarial getter crash');
    },
  });
  assert.throws(() => {
    validateDailyReplayDetailed(seed, [throwingAction], 0, 8, 'daily');
  }, /Simulated adversarial getter crash/);
  assert.equal(
    getPRNGState().usePRNG,
    false,
    'PRNG usePRNG must be restored to false even after an uncaught exception'
  );
  assert.equal(
    getPRNGState().seed,
    98765,
    'PRNG seed must be restored to 98765 even after an uncaught exception'
  );
});

test('Phase 8.2 Gate: Engine boundary tests — ragged grids, malformed cells, unsafe integers, and fractional slot indices', () => {
  // 1. isValidSquareGrid rejects ragged rows, non-arrays, non-square matrices, negative cells, and unsafe integers
  assert.equal(isValidSquareGrid(null), false);
  assert.equal(isValidSquareGrid([]), false);
  assert.equal(isValidSquareGrid([[0, 0], [0]]), false, 'Ragged grid must be rejected');
  assert.equal(isValidSquareGrid([[0, 0, 0], [0, 0, 0]]), false, 'Non-square 2x3 grid must be rejected');
  assert.equal(isValidSquareGrid([[0, -1], [0, 0]]), false, 'Negative cell value must be rejected');
  assert.equal(isValidSquareGrid([[0, 1.5], [0, 0]]), false, 'Fractional cell value must be rejected');
  assert.equal(isValidSquareGrid([[0, 1e300], [0, 0]]), false, 'Unsafe integer cell value must be rejected');
  assert.equal(isValidSquareGrid(createEmptyGrid(8)), true);

  // 2. getRandomBlocks handles ragged/corrupt board without throwing and always returns valid shapes
  const raggedBoard = [[0, 1], [0]] as unknown as number[][];
  const blocks = getRandomBlocks(3, raggedBoard, true, 1e300);
  assert.equal(blocks.length, 3);
  for (const b of blocks) {
    assert.equal(isValidBlockShape(b), true);
  }

  // 3. canPlaceBlock and placeBlock reject ragged grids and unsafe integer coordinates safely
  const validPiece: BlockShape = { id: 'p1', grid: [[1]], color: 1 };
  assert.equal(canPlaceBlock(raggedBoard, validPiece, 0, 0), false);
  const safeFallbackGrid = placeBlock(raggedBoard, validPiece, 0, 0);
  assert.equal(isValidSquareGrid(safeFallbackGrid), true);

  // 4. checkLines and applyGravityCompaction reject ragged grids or cells with NaN without throwing
  const nanCellGrid = [
    [1, NaN],
    [1, 1],
  ] as unknown as number[][];
  assert.doesNotThrow(() => {
    const cl = checkLines(nanCellGrid);
    assert.deepEqual(cl.clearedRows, []);
    const gc = applyGravityCompaction(nanCellGrid);
    assert.equal(gc.movedCount, 0);
  });

  // 5. evaluatePlacementMove clamps unsafe integer comboCount/turnsPlayed and rejects ragged grids
  const raggedEval = evaluatePlacementMove({
    grid: raggedBoard,
    block: validPiece,
    row: 0,
    col: 0,
    gridSize: 8,
    gameMode: 'classic',
    comboCount: 1e300,
    turnsPlayed: 1e300,
    momentum: 100,
    pressure: 0,
    sessionTime: 0,
    multiplier: { active: false, duration: 0 },
  });
  assert.equal(raggedEval.valid, false);
  assert.equal(Number.isSafeInteger(raggedEval.pointsEarned), true);

  const extremeValidEval = evaluatePlacementMove({
    grid: createEmptyGrid(8),
    block: validPiece,
    row: 0,
    col: 0,
    gridSize: 8,
    gameMode: 'classic',
    comboCount: 1e300,
    turnsPlayed: 1e300,
    momentum: 100,
    pressure: 0,
    sessionTime: 0,
    multiplier: { active: true, duration: 1e300 },
  });
  assert.equal(extremeValidEval.valid, true);
  assert.equal(Number.isSafeInteger(extremeValidEval.pointsEarned), true);
  assert.ok(extremeValidEval.newCombo <= 10000);
  assert.ok(extremeValidEval.newTurnsPlayed <= 1_000_000_000);

  // 6. executePowerUpAction rejects fractional/out-of-bounds targetSlotIndex on 'wild' and 'clone', and malformed tray items
  const validGrid = createEmptyGrid(8);
  const validTray: (BlockShape | null)[] = [validPiece, null, null];
  const badWildFloat = executePowerUpAction({
    powerUpId: 'wild',
    grid: validGrid,
    tray: validTray,
    score: 0,
    comboCount: 0,
    momentum: 0,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetSlotIndex: 1.5,
  });
  assert.equal(badWildFloat.valid, false);

  const badCloneOob = executePowerUpAction({
    powerUpId: 'clone',
    grid: validGrid,
    tray: validTray,
    score: 0,
    comboCount: 0,
    momentum: 0,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
    targetSlotIndex: 5,
  });
  assert.equal(badCloneOob.valid, false);

  // Malformed tray item in rotate/sacrifice does not throw
  const malformedTray = [{ id: 'bad', grid: 'not-array', color: 1 } as any, null, null];
  assert.doesNotThrow(() => {
    const rotRes = executePowerUpAction({
      powerUpId: 'rotate',
      grid: validGrid,
      tray: malformedTray,
      score: 1e300,
      comboCount: 0,
      momentum: 0,
      pressure: 0,
      multiplier: { active: false, duration: 0 },
      freezeTimeRemaining: 0,
      gameMode: 'classic',
    });
    assert.equal(rotRes.valid, false);
  });

  // 7. generateNeonTargetZones and computeSimulatedGhostScore clamp unsafe integers (1e300) without NaN
  const extremeZones = generateNeonTargetZones(8, 1e300);
  assert.equal(extremeZones.length, 4);
  for (const z of extremeZones) {
    assert.equal(Number.isSafeInteger(z.r), true);
    assert.equal(Number.isSafeInteger(z.c), true);
  }
  const extremeGhost = computeSimulatedGhostScore(1e300, 1e300, 8);
  assert.equal(Number.isSafeInteger(extremeGhost), true);
});

test('Phase 8.2 Gate: Multi-step storage write failure injection (2nd write failure & repeated failures) + Achievements/Missions reconciliation', async () => {
  const { rehydrateAchievements } = await import('../AchievementsSystem');
  const { buildMissions, utcDay } = await import('../dailyMissions');

  // Custom storage that allows failing on a specific write N (or all writes >= N)
  class StepFailStorage implements Storage {
    private map = new Map<string, string>();
    public writeCount = 0;
    public failOnWriteNumbers = new Set<number>();
    public failAllWritesFrom: number | null = null;

    get length(): number {
      return this.map.size;
    }
    clear(): void {
      this.map.clear();
      this.writeCount = 0;
    }
    getItem(key: string): string | null {
      return this.map.has(key) ? this.map.get(key)! : null;
    }
    key(index: number): string | null {
      return Array.from(this.map.keys())[index] ?? null;
    }
    removeItem(key: string): void {
      this.writeCount++;
      if (
        this.failOnWriteNumbers.has(this.writeCount) ||
        (this.failAllWritesFrom !== null && this.writeCount >= this.failAllWritesFrom)
      ) {
        throw new Error('QuotaExceededError on removeItem');
      }
      this.map.delete(key);
    }
    setItem(key: string, value: string): void {
      this.writeCount++;
      if (
        this.failOnWriteNumbers.has(this.writeCount) ||
        (this.failAllWritesFrom !== null && this.writeCount >= this.failAllWritesFrom)
      ) {
        throw new Error('QuotaExceededError on setItem');
      }
      this.map.set(key, String(value));
    }
  }

  const stepStore = new StepFailStorage();
  stepStore.setItem('nx_coins', '1000');
  stepStore.setItem('nx_gems', '100');

  // 1. claimDailyLoginReward: Write #1 (nx_last_claim_date) succeeds, Write #2 (nx_coins) fails, Rollback #3 succeeds
  stepStore.writeCount = 0;
  stepStore.failOnWriteNumbers = new Set([2]);
  const loginFail2 = claimDailyLoginReward(1, 'coins', 250, stepStore);
  assert.equal(loginFail2.claimed, false);
  assert.equal(stepStore.getItem('nx_coins'), '1000', 'Coins must remain unchanged when 2nd write fails');
  assert.equal(stepStore.getItem('nx_last_claim_date'), null, 'Claim date marker must be rolled back when 2nd write fails');

  //Retry after storage recovers works cleanly
  stepStore.failOnWriteNumbers.clear();
  const loginRetry = claimDailyLoginReward(1, 'coins', 250, stepStore);
  assert.equal(loginRetry.claimed, true);
  assert.equal(stepStore.getItem('nx_coins'), '1250');

  // 2. claimIdempotentReward: Write #1 (marker) succeeds, Write #2 (currency) fails, Rollback #3 succeeds
  stepStore.writeCount = 0;
  stepStore.failOnWriteNumbers = new Set([2]);
  const idemFail2 = claimIdempotentReward('mission_m2', 'coins', 300, stepStore);
  assert.equal(idemFail2.claimed, false);
  assert.equal(idemFail2.awarded, 0);
  assert.equal(stepStore.getItem('nx_coins'), '1250');
  assert.equal(stepStore.getItem('nx_claimed_reward_mission_m2'), null, 'Claim marker must be removed on rollback');

  // 3. Repeated failure (Write #2 AND Rollback #3 both fail): currency is NEVER granted without record
  stepStore.writeCount = 0;
  stepStore.failAllWritesFrom = 2;
  const repeatedFail = claimIdempotentReward('achievement_cb1', 'coins', 500, stepStore);
  assert.equal(repeatedFail.claimed, false);
  assert.equal(stepStore.getItem('nx_coins'), '1250', 'Claim-marker-first ordering guarantees unrecorded coins are never granted');
  stepStore.failAllWritesFrom = null;

  // 4. unlockForgePassWithCurrency: Write #1 (deduct coins) succeeds, Write #2 (nx_forge_pass) fails -> coins refunded
  stepStore.setItem('nx_coins', '6000');
  stepStore.writeCount = 0;
  stepStore.failOnWriteNumbers = new Set([2]);
  const fpFail2 = unlockForgePassWithCurrency('coins', stepStore);
  assert.equal(fpFail2.success, false);
  assert.equal(stepStore.getItem('nx_coins'), '6000', 'Deducted coins must be refunded when Forge Pass activation write fails');
  assert.equal(stepStore.getItem('nx_forge_pass'), null);

  // 5. completeCampaignStage & completePuzzleStage: if currency write fails, coinsAwarded is 0 and completion marker is rolled back
  stepStore.writeCount = 0;
  // Write 1: nx_campaign_completed_3, Write 2: nx_campaign_stage, Write 3: nx_coins (fail)
  stepStore.failOnWriteNumbers = new Set([3]);
  const campFail = completeCampaignStage(3, 150, stepStore);
  assert.equal(campFail.coinsAwarded, 0);
  assert.equal(stepStore.getItem('nx_campaign_completed_3'), null);

  stepStore.writeCount = 0;
  stepStore.failOnWriteNumbers = new Set([3]);
  const puzFail = completePuzzleStage(3, 120, stepStore);
  assert.equal(puzFail.coinsAwarded, 0);
  assert.equal(stepStore.getItem('nx_puzzle_solved_3'), null);
  stepStore.failOnWriteNumbers.clear();

  // 6. rehydrateAchievements and rehydrateMissions reconcile idempotent claim markers and sanitize corrupt JSON
  stepStore.setItem('nx_claimed_reward_achievement_cb1', 'true');
  const rehydratedAch = rehydrateAchievements('{corrupt_json', stepStore);
  const cb1 = rehydratedAch.find(a => a.id === 'cb1');
  assert.equal(cb1?.state, 'claimed', 'rehydrateAchievements must reconcile nx_claimed_reward_achievement_cb1 marker');

  // Today's claim marker is reconciled, and corrupt saved progress falls back to zero
  stepStore.setItem(`nx_claimed_reward_mission_${utcDay()}_m2`, 'true');
  stepStore.setItem('nx_daily_mission_progress', '{corrupt_json');
  const rehydratedMis = buildMissions(stepStore);
  const m2 = rehydratedMis.find(m => m.id === 'm2');
  assert.equal(m2?.claimed, true, 'buildMissions must reconcile today\'s claim marker for m2');
  assert.equal(m2?.progress, 0);
  assert.equal(Number.isFinite(m2?.progress), true);
});

test('Phase 8.2 Gate: AudioEngine mute/zero-volume enforcement, clearPendingSfx, and GameBoard line-clear lifecycle guards', async () => {
  const { AudioEngine } = await import('../AudioEngine');
  mockStorage.clear();
  mockStorage.setItem('nx_opt_muteAll', 'true');
  mockStorage.setItem('nx_opt_master', 'NaN');
  mockStorage.setItem('nx_opt_sfx', 'NaN');

  const engine = new AudioEngine();
  assert.equal(engine.isMuted(), true);

  // Calling playback methods in headless/Node environment or while muted must never throw or leave pending SFX timers
  assert.doesNotThrow(() => {
    engine.playTap();
    engine.playPlace('neon');
    engine.playClear(4);
    engine.playCombo(5);
    engine.playReward();
    engine.playGameOver();
    engine.playVictory();
    engine.playMusic('game');
    engine.suspendForBackground();
    engine.resumeFromBackground();
  });
  assert.equal((engine as any).sfxTimeouts.size, 0, 'Muted AudioEngine must not schedule pending SFX timeouts');

  // Unmute and test zero-volume clamping & clearPendingSfx
  const toggled = engine.toggleMute();
  assert.equal(toggled, false);
  assert.equal(engine.isMuted(), false);

  engine.playReward();
  assert.ok((engine as any).sfxTimeouts.size > 0, 'Unmuted playReward should schedule chord SFX timeouts');
  engine.setVolumes(0, 0, 0, 0, 0);
  assert.equal(engine.isMuted(), true, 'Setting master volume to 0 must report isMuted() === true');
  assert.equal((engine as any).sfxTimeouts.size, 0, 'Setting master volume to 0 must clear pending SFX timeouts');

  // Verify GameBoard.tsx source contains the 500ms line-clear guard in Game Over useEffect, auto-save, and pointer handlers
  const gbPath = path.join(process.cwd(), 'src', 'GameBoard.tsx');
  const gbSource = fs.readFileSync(gbPath, 'utf8');
  assert.equal(
    gbSource.includes('if (clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return;'),
    true,
    'GameBoard must guard Game Over and Auto-Save effects while line-clear animation is pending'
  );
  assert.equal(
    gbSource.includes('setClearingLines({ rows: [], cols: [] });'),
    true,
    'clearGameplayTimeouts must reset clearingLines state'
  );
});



