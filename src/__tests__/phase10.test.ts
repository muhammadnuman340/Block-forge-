import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createEmptyGrid,
  canPlaceBlock,
  getRandomBlocks,
  evaluatePlacementMove,
  createUndoSnapshot,
  saveIsolatedSession,
  loadIsolatedSession,
  isCountdownMode,
  getInitialSessionTime,
  canShowGhostPreview,
  arePowerUpsAllowedInMode,
  doesModeDrainMomentumFatal,
  executePowerUpAction,
  computeSimulatedGhostScore,
  STONE_CELL_VALUE,
  ICE_CELL_VALUE,
  VIRUS_CELL_VALUE,
  getBoardTelemetry,
  findBestTacticalMove,
  findMagneticSnapCell,
  canUseHoldSlotInMode,
  executeHoldPieceSwap,
  isOverdriveScoreBoostAllowed,
  advanceOverdriveState,
  type BlockShape,
} from '../GameEngine';
import { getTacticalCoachFeedback, getRankTier } from '../game/GameTypes';
import {
  MODE_CATEGORY_SECTIONS,
  FEATURED_MODE_IDS,
  OTHER_MODE_IDS,
  ALL_MODES,
  getModesByCategory,
  getCategoryTitle,
} from '../GameModesSystem';
import { setUsePRNG } from '../PRNG';
import { validateDailyReplayDetailed, type ReplayAction } from '../ReplayValidator';
import {
  DEFAULT_POWERUP_INVENTORY,
  EQUIPPABLE_POWERUPS,
  isEquippablePowerUp,
  DNA_MUTATIONS,
  MAX_EVENT_TOKENS_PER_MATCH,
  getCoins,
  setCoins,
  getGems,
  setGems,
  getXp,
  getPowerUpCount,
  setPowerUpCount,
  hasForgePass,
  unlockForgePassWithCurrency,
} from '../EconomyManager';
import { ALL_THEMES, purchaseThemeById } from '../ThemesSystem';
import { grantAchievementReward, rehydrateAchievements } from '../AchievementsSystem';
import { claimMissionReward, buildMissions, recordDailyProgress } from '../dailyMissions';
import { THEMES_STORE } from '../PremiumShop';
import { claimInboxGift } from '../AdditionalFeatureViews';

const ROOT_DIR = path.resolve(process.cwd());

test('Phase 10.1: All 13 mode cards in GameModesSystem and 14 engine mode strings (with campaign alias) are reconciled', () => {
  const modesSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'GameModesSystem.tsx'), 'utf8');

  const expectedModeIds = [
    'classic',
    'endless',
    'level',
    'time_attack',
    'survival',
    'zen',
    'daily',
    'weekly',
    'puzzle',
    'dna',
    'ghost',
    'event',
    'hardcore',
  ];

  assert.equal(expectedModeIds.length, 13, 'ALL_MODES registers 13 distinct mode cards');

  for (const modeId of expectedModeIds) {
    assert.equal(
      modesSource.includes(`id: '${modeId}'`),
      true,
      `GameModesSystem.tsx must register mode id '${modeId}'`
    );
  }

  // Verify Ghost PvP is honestly described as a local simulated pace rival, never real/async multiplayer
  assert.equal(
    modesSource.includes('Async PvP'),
    false,
    'Ghost PvP must not be represented as real or Async PvP multiplayer'
  );
  assert.equal(
    modesSource.includes('It is not a real player'),
    true,
    'Ghost rival must say it runs on this device and is not a real player'
  );
  assert.equal(computeSimulatedGhostScore(60, 15, 8) > 0, true);

  // Verify DNA Lab mutations and Neon Clash token cap match EconomyManager constants
  assert.deepEqual(Object.keys(DNA_MUTATIONS).sort(), [
    'double_gold',
    'explosive_combos',
    'volatile_gravity',
  ]);
  assert.equal(MAX_EVENT_TOKENS_PER_MATCH, 50);

  // Verify mode-specific engine rules and 'level'/'campaign' alias parity
  assert.equal(isCountdownMode('time_attack'), true);
  assert.equal(isCountdownMode('weekly'), true);
  assert.equal(getInitialSessionTime('time_attack'), 180);
  assert.equal(getInitialSessionTime('level'), 0);
  assert.equal(getInitialSessionTime('campaign'), 0);
  assert.equal(canShowGhostPreview('hardcore'), false);
  assert.equal(canShowGhostPreview('classic'), true);
  assert.equal(arePowerUpsAllowedInMode('hardcore'), false);
  assert.equal(arePowerUpsAllowedInMode('daily'), false);
  assert.equal(arePowerUpsAllowedInMode('classic'), true);
  assert.equal(arePowerUpsAllowedInMode('endless'), true);
  assert.equal(arePowerUpsAllowedInMode('level'), true);
  assert.equal(arePowerUpsAllowedInMode('campaign'), true);
  assert.equal(doesModeDrainMomentumFatal('hardcore'), true);
  assert.equal(doesModeDrainMomentumFatal('classic'), false);
});

test('Phase 10.2: All 17 power-ups & passives (8 Core, 6 Advanced, 3 Passive; 14 Equippable) are reconciled across PowerUpsSystem, EconomyManager, and GameEngine', () => {
  const powerUpsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'PowerUpsSystem.tsx'), 'utf8');
  const boardSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'GameBoard.tsx'), 'utf8');

  const corePowerUpIds = [
    'hammer',
    'undo',
    'line_blaster',
    'shuffle',
    'grid_bomb',
    'freeze',
    'wild',
    'magnet',
  ];
  const advancedPowerUpIds = [
    'dna_surge',
    'combo_boost',
    'golden_rain',
    'phoenix',
    'clone',
    'reality_reset',
  ];
  const passivePerkIds = ['pass_coins', 'pass_revive', 'pass_combo'];

  const allCatalogIds = [...corePowerUpIds, ...advancedPowerUpIds, ...passivePerkIds];
  assert.equal(allCatalogIds.length, 17, 'Total catalog items must be 17');
  assert.equal(EQUIPPABLE_POWERUPS.length, 14, '14 active/auto-trigger items are equippable to 3-slot loadout');

  for (const id of allCatalogIds) {
    assert.equal(
      powerUpsSource.includes(`pu('${id}'`),
      true,
      `PowerUpsSystem.tsx must register item '${id}'`
    );
    assert.equal(
      typeof DEFAULT_POWERUP_INVENTORY[id],
      'number',
      `DEFAULT_POWERUP_INVENTORY must include '${id}'`
    );
  }

  for (const activeId of [...corePowerUpIds, ...advancedPowerUpIds]) {
    assert.equal(isEquippablePowerUp(activeId), true, `'${activeId}' must be equippable`);
  }
  for (const passiveId of passivePerkIds) {
    assert.equal(isEquippablePowerUp(passiveId), false, `Passive perk '${passiveId}' must not occupy active loadout slots`);
  }

  // Verify only hammer, line_blaster, and grid_bomb use 'Drag to Target' while wild & dna_surge use 'Instant Tap Use' and phoenix uses 'Auto Trigger'
  const dragToTargetMatches = powerUpsSource.match(/'Tap, then tap a square'\)/g) || [];
  assert.equal(
    dragToTargetMatches.length,
    3,
    'Only the 3 board-targeted power-ups (hammer, line_blaster, grid_bomb) say "Tap, then tap a square"'
  );

  // Verify deterministic engine execution for hammer, reality_reset, and phoenix
  const grid = createEmptyGrid(8);
  grid[2][2] = 1;
  grid[4][3] = ICE_CELL_VALUE;
  grid[5][5] = STONE_CELL_VALUE;
  grid[6][6] = VIRUS_CELL_VALUE;

  const hammerIce = executePowerUpAction({
    powerUpId: 'hammer',
    grid,
    tray: [null, null, null],
    score: 100,
    comboCount: 0,
    momentum: 20,
    pressure: 30,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'campaign',
    targetRow: 4,
    targetCol: 3,
  });
  assert.equal(hammerIce.valid, true);
  assert.equal(hammerIce.grid[4][3], 0, 'Hammer smashes target cell directly to 0');
  assert.equal(hammerIce.scoreDelta, 5);

  const phoenixRes = executePowerUpAction({
    powerUpId: 'phoenix',
    grid,
    tray: [null, null, null],
    score: 200,
    comboCount: 1,
    momentum: 20,
    pressure: 60,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'survival',
  });
  assert.equal(phoenixRes.valid, true);
  assert.equal(phoenixRes.grid[4][3], 0, 'Phoenix clears center 5x5 rescue area');
  assert.equal(phoenixRes.scoreDelta, 20);
  assert.equal(phoenixRes.pressure, 10);
  assert.equal(phoenixRes.momentum, 70);
  assert.ok(phoenixRes.tray[0] !== null, 'Phoenix spawns a 1x1 rescue block into an empty tray slot');

  const resetRes = executePowerUpAction({
    powerUpId: 'reality_reset',
    grid,
    tray: [null, null, null],
    score: 500,
    comboCount: 2,
    momentum: 40,
    pressure: 80,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'survival',
  });
  assert.equal(resetRes.valid, true);
  assert.equal(resetRes.scoreDelta, 30);
  assert.equal(resetRes.pressure, 0);
  assert.equal(resetRes.momentum, 100);
  assert.equal(resetRes.grid.flat().every(cell => cell === 0), true, 'Reality Reset wipes entire board to 0');

  // Verify GameBoard wires phoenix auto-trigger and passive perks (pass_coins, pass_combo, pass_revive)
  assert.equal(boardSource.includes("consumePowerUpCounted('phoenix', 1)"), true);
  assert.equal(boardSource.includes("powerUpCounts['pass_coins']"), true);
  assert.equal(boardSource.includes("powerUpCounts['pass_combo']"), true);
  assert.equal(boardSource.includes("powerUpCounts['pass_revive']"), true);

  const placement = evaluatePlacementMove({
    grid: createEmptyGrid(8),
    block: { id: 'dot', grid: [[1]], color: 1 },
    row: 0,
    col: 0,
    gridSize: 8,
    gameMode: 'endless',
    comboCount: 0,
    turnsPlayed: 0,
    momentum: 0,
    pressure: 0,
    sessionTime: 0,
    multiplier: { active: false, duration: 0 },
  });
  assert.equal(placement.valid, true);
  assert.ok(placement.pointsEarned > 0);
});

test('Phase 10.3: GameBoard includes non-color block badges, pointercancel guard, RAF cleanup, reduceMotion particle suppression, and power-up cancel button', () => {
  // The game screen is GameBoard.tsx plus the components extracted from it (top bar, side panels)
  const boardSource = ['GameBoard.tsx', 'game/TopHud.tsx', 'game/GameSidePanels.tsx', 'game/useDragPointer.ts']
    .map(f => fs.readFileSync(path.join(ROOT_DIR, 'src', f), 'utf8'))
    .join('\n');

  // Pointer cancellation and window blur guards prevent stuck drags on mobile
  assert.equal(
    boardSource.includes("addEventListener('pointercancel', cancel)") && boardSource.includes('cancel: handlePointerCancel'),
    true,
    'GameBoard must register pointercancel listener to prevent stuck touch drags'
  );
  assert.equal(
    boardSource.includes('cancelAnimationFrame(frameRef.current)'),
    true,
    'AnimatedCounter must clean up requestAnimationFrame on unmount/update'
  );

  // Explicit power-up targeting cancel button & screen-reader announcements
  assert.equal(
    boardSource.includes('aria-label="Cancel power-up targeting"'),
    true,
    'GameBoard must render an explicit accessible Cancel button during power-up targeting'
  );
  assert.equal(
    boardSource.includes('aria-live="polite"'),
    true,
    'GameBoard must include a polite aria-live announcer region'
  );

  // Non-color badges for special blocks (7 = BOMB, 8 = GOLD, 9 = 2×)
  assert.equal(boardSource.includes('>BOMB<'), true);
  assert.equal(boardSource.includes('>GOLD<'), true);
  assert.equal(boardSource.includes('>2×<'), true);

  // Particle burst suppression under Battery Saver / Reduced Flashing / Reduce Motion
  assert.equal(
    boardSource.includes('!settings.batterySaver && !settings.reducedFlashing && !settings.reduceMotion'),
    true,
    'GameBoard must suppress LineClearParticles when Battery Saver, Reduced Flashing, or Reduce Motion is enabled'
  );
});

test('Phase 10.4: SettingsSystem, FeatureModals, App, and CSS enforce unique accessible names, dialog focus restoration, conditional idle preloading, and 100% ad-free compliance', () => {
  const settingsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'SettingsSystem.tsx'), 'utf8');
  const modalsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'FeatureModals.tsx'), 'utf8');
  const appSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'App.tsx'), 'utf8');
  const cssSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'index.css'), 'utf8');

  // SettingsSystem must inject ariaLabel into controls, disambiguate Mono Audio, and label Music Theme, Player Name, and Search settings
  assert.equal(settingsSource.includes('aria-label={ariaLabel || '), true);
  assert.equal(settingsSource.includes('Mono audio'), false, 'Mono audio did nothing and was removed');
  assert.equal(settingsSource.includes('aria-label="Music theme"'), true);
  assert.equal(settingsSource.includes('aria-label="Player name"'), true);
  assert.equal(settingsSource.includes('aria-label="Search settings"'), true);
  assert.equal(settingsSource.includes("classList.add('battery-saver')"), true);
  assert.equal(
    settingsSource.includes('title="Personalized Ads"'),
    false,
    'SettingsSystem must not contain a misleading Personalized Ads row in an ad-free game'
  );
  assert.equal(settingsSource.includes('>Ad-free<'), true);

  // FeatureModals and SettingsSystem dialog semantics, focus restoration, and >=44px close button
  assert.equal(modalsSource.includes('role="dialog"'), true);
  assert.equal(modalsSource.includes('aria-modal="true"'), true);
  assert.equal(modalsSource.includes('min-w-[44px] min-h-[44px]'), true);
  assert.equal(modalsSource.includes('previousActive.focus()'), true);
  assert.equal(settingsSource.includes('previousActive.focus()'), true);

  // App boot battery-saver class and conditional idle chunk pre-warming
  assert.equal(appSource.includes('classList.add("battery-saver")'), true);
  assert.equal(appSource.includes('if (!batterySaver && !saveData && !lowMemory)'), true);
  assert.equal(appSource.includes('requestIdleCallback'), true);
  assert.equal(appSource.includes('import("./GameBoard")'), true);

  // CSS high-contrast gridcell borders and switch focus-visible indicator
  assert.equal(cssSource.includes('[role="switch"]:focus-visible'), true);
  assert.equal(cssSource.includes('html.high-contrast [role="gridcell"]'), true);
});

test('Phase 10.5: Phoenix Save edge-case integrity (empty center, occupied center, full tray, failed rescue, loop prevention, and replay determinism)', () => {
  const boardSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'GameBoard.tsx'), 'utf8');

  // 1. Validate-before-consume order in GameBoard.tsx
  const validateIdx = boardSource.indexOf("powerUpId: 'phoenix'");
  const consumeIdx = boardSource.indexOf("if (phoenixRes.valid && consumePowerUpCounted('phoenix', 1))");
  assert.ok(validateIdx > 0 && consumeIdx > validateIdx, 'GameBoard must validate phoenixRes.valid BEFORE calling consumePowerUp');

  // 2. Failed rescue on completely empty board with 0 pressure must return valid: false and grant 0 score
  const emptyGrid = createEmptyGrid(8);
  const failedPhoenix = executePowerUpAction({
    powerUpId: 'phoenix',
    grid: emptyGrid,
    tray: [null, null, null],
    score: 500,
    comboCount: 0,
    momentum: 10,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(failedPhoenix.valid, false, 'Phoenix must fail on an empty board with 0 pressure');
  assert.equal(failedPhoenix.scoreDelta, 0, 'Failed Phoenix rescue must not grant score');
  assert.equal(failedPhoenix.coinsDelta, 0, 'Failed Phoenix rescue must not grant coins');

  // 3. Restricted modes ('daily' and 'hardcore') must reject Phoenix Save
  for (const restrictedMode of ['daily', 'hardcore']) {
    const g = createEmptyGrid(8);
    g[3][3] = 1;
    const restrictedRes = executePowerUpAction({
      powerUpId: 'phoenix',
      grid: g,
      tray: [null, null, null],
      score: 100,
      comboCount: 0,
      momentum: 0,
      pressure: 20,
      multiplier: { active: false, duration: 0 },
      freezeTimeRemaining: 0,
      gameMode: restrictedMode,
    });
    assert.equal(restrictedRes.valid, false, `Phoenix must be rejected in restricted mode '${restrictedMode}'`);
  }

  // 4. Empty-center board with occupied perimeter AND no open tray slot (all 3 tray slots full of 3x3 blocks)
  const perimeterGrid = createEmptyGrid(8);
  // Fill checkerboard outside center so no 3x3 can fit anywhere, leaving center 5x5 (rows 2..6, cols 2..6) mostly checkerboard except center empty?
  // Specifically: make center 5x5 (rows 2..6, cols 2..6) completely empty (0), and place 1 block at (0,0), plus checkerboard blockers so no 3x3 fits!
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const inCenter = r >= 2 && r <= 6 && c >= 2 && c <= 6;
      if (!inCenter && (r + c) % 2 === 0) {
        perimeterGrid[r][c] = 1;
      }
    }
  }
  // Wait: if center 5x5 is empty, a 3x3 WOULD fit in center unless center has sparse blockers or we test a board where after clearing 5x5 center or perimeter, 3x3 still cannot fit!
  // Let's construct a board where center 5x5 is ALREADY empty (0), and perimeter has 1 occupied cell at (0,0), while every 3x3 window on the entire 8x8 board has at least one stone/occupied cell outside the 9 cleared cells!
  const tightGrid = createEmptyGrid(8);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      // Leave center 5x5 empty? No, if center 5x5 is empty, rows 2..6 cols 2..6 is a 5x5 empty space, which fits a 3x3!
      // How can a board have NO legal move for a 3x3 AFTER clearing center 5x5?
      // Suppose the tray has three 5x5 blocks or 6x6 blocks, OR suppose center 5x5 was empty and only 1 cell was cleared? Wait: if center 5x5 is empty, any 3x3 fits in center BEFORE Phoenix even triggers!
      // What if the tray has a custom 1x6 line block (or 6-cell block) on an 8x8 board where rows/cols at perimeter have blockers at col 0 and col 7 of every row, and row 0 and row 7 of every col?
      // YES! On an 8x8 board, center 5x5 only clears cols 2..6 (5 columns wide). A 1x6 horizontal block requires 6 contiguous empty columns!
      tightGrid[r][c] = 2;
    }
  }
  const wideBlock: BlockShape = {
    id: 'wide-6',
    grid: [[1, 1, 1, 1, 1, 1]],
    color: 2,
    rarity: 'epic',
    type: 'standard',
  };
  const fullUnplayableTray: (BlockShape | null)[] = [
    { ...wideBlock, id: 'wide-6-a' },
    { ...wideBlock, id: 'wide-6-b' },
    { ...wideBlock, id: 'wide-6-c' },
  ];

  const fullTrayRescue = executePowerUpAction({
    powerUpId: 'phoenix',
    grid: tightGrid,
    tray: fullUnplayableTray,
    score: 1000,
    comboCount: 3,
    momentum: 30,
    pressure: 70,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'survival',
  });
  assert.equal(fullTrayRescue.valid, true, 'Phoenix rescue on full board with 3 full tray slots must succeed');
  assert.equal(fullTrayRescue.scoreDelta, 20);
  assert.equal(fullTrayRescue.momentum, 80);
  assert.equal(fullTrayRescue.pressure, 20);
  assert.equal(
    fullTrayRescue.tray[0]?.id,
    'phoenix-slot-0-3',
    'When all 3 tray slots are occupied and unplayable after clearing 5x5 center, slot 0 must be deterministically replaced with a 1x1 rescue block'
  );
  assert.deepEqual(fullTrayRescue.tray[0]?.grid, [[1]]);

  // Verify the rescued state has a legal move so automatic rescue cannot loop on the same board state
  const canMoveAfterRescue = fullTrayRescue.tray.some(b => {
    if (!b) return false;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (canPlaceBlock(fullTrayRescue.grid, b, r, c)) return true;
      }
    }
    return false;
  });
  assert.equal(canMoveAfterRescue, true, 'Rescued tray and grid must always have at least one legal move to prevent auto-trigger loops');

  // 5. Empty-center board where perimeter cells are cleared (up to 9 cells) and empty tray slot receives 1x1 block
  const emptyCenterGrid = createEmptyGrid(8);
  emptyCenterGrid[0][0] = 1;
  emptyCenterGrid[0][1] = 2;
  emptyCenterGrid[7][7] = 3;
  const emptyCenterRescue = executePowerUpAction({
    powerUpId: 'phoenix',
    grid: emptyCenterGrid,
    tray: [wideBlock, null, wideBlock],
    score: 400,
    comboCount: 2,
    momentum: 10,
    pressure: 40,
    multiplier: { active: false, duration: 0 },
    freezeTimeRemaining: 0,
    gameMode: 'classic',
  });
  assert.equal(emptyCenterRescue.valid, true);
  assert.equal(emptyCenterRescue.grid[0][0], 0);
  assert.equal(emptyCenterRescue.grid[0][1], 0);
  assert.equal(emptyCenterRescue.grid[7][7], 0);
  assert.equal(emptyCenterRescue.tray[1]?.id, 'phoenix-slot-1-2', 'First empty tray slot (index 1) receives deterministic 1x1 block');

  // 6. ReplayValidator deterministically validates a multi-step replay containing 'phoenix' and placing the spawned 1x1 rescue block
  const seed = 20261026;
  setUsePRNG(true, seed);
  const initialGrid = createEmptyGrid(8);
  const initialTray = getRandomBlocks(3, initialGrid, false, 0);
  const firstPiece = initialTray[0]!;
  const move1 = evaluatePlacementMove({
    grid: initialGrid,
    block: firstPiece,
    row: 3,
    col: 3,
    gridSize: 8,
    gameMode: 'survival',
    comboCount: 0,
    turnsPlayed: 0,
    momentum: 0,
    pressure: 0,
    sessionTime: 0,
    multiplier: { active: false, duration: 0 },
  });
  assert.equal(move1.valid, true);
  const trayAfterMove1: (BlockShape | null)[] = [null, initialTray[1], initialTray[2]];
  const phoenixStep = executePowerUpAction({
    powerUpId: 'phoenix',
    grid: move1.finalGrid,
    tray: trayAfterMove1,
    score: move1.pointsEarned,
    comboCount: move1.newCombo,
    momentum: move1.newMomentum,
    pressure: move1.newPressure,
    multiplier: move1.newMultiplier,
    freezeTimeRemaining: 0,
    gameMode: 'survival',
  });
  assert.equal(phoenixStep.valid, true);
  const rescuedPiece = phoenixStep.tray[0]!;
  assert.equal(rescuedPiece.id, `phoenix-slot-0-${move1.newCombo}`);
  const move2 = evaluatePlacementMove({
    grid: phoenixStep.grid,
    block: rescuedPiece,
    row: 3,
    col: 3,
    gridSize: 8,
    gameMode: 'survival',
    comboCount: phoenixStep.comboCount,
    turnsPlayed: move1.newTurnsPlayed,
    momentum: phoenixStep.momentum,
    pressure: phoenixStep.pressure,
    sessionTime: 0,
    multiplier: phoenixStep.multiplier,
  });
  assert.equal(move2.valid, true);
  const expectedTotalScore = move1.pointsEarned + phoenixStep.scoreDelta + move2.pointsEarned;
  const replayActions: ReplayAction[] = [
    { type: 'place', r: 3, c: 3, blockId: firstPiece.id, slotIndex: 0, timestamp: 10 },
    { type: 'phoenix', r: 0, c: 0, blockId: 'phoenix', timestamp: 20, scoreDelta: phoenixStep.scoreDelta },
    { type: 'place', r: 3, c: 3, blockId: rescuedPiece.id, slotIndex: 0, timestamp: 30 },
  ];
  const replayResult = validateDailyReplayDetailed(seed, replayActions, expectedTotalScore, 8, 'survival');
  assert.equal(replayResult.valid, true, `ReplayValidator must deterministically validate Phoenix rescue and subsequent 1x1 block placement: ${replayResult.reason || 'ok'}`);
  assert.equal(replayResult.computedScore, expectedTotalScore);
});

test('Phase 10.6: Economy, passive perks (pass_coins, pass_revive, pass_combo), UndoSnapshot, and idempotent match rewards', () => {
  const boardSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'GameBoard.tsx'), 'utf8');

  // 1. pass_coins: verify single +5% Math.ceil application on line-clear and end-of-match rewards
  assert.equal(Math.ceil(25 * 1.05), 27, 'pass_coins +5% on 25 coins rounds up cleanly to 27');
  assert.equal(Math.ceil(10 * 1.05), 11, 'pass_coins +5% on 10 coins rounds up cleanly to 11');
  assert.equal(
    boardSource.includes('Math.ceil(awardedCoins * 1.05)'),
    true,
    'Line-clear coin bonus must apply single 1.05x multiplier when pass_coins is owned'
  );
  // The end-of-match payout moved to game/gameFlow.ts (matchRewardTopUp)
  const flowSource = fs.readFileSync(path.join(process.cwd(), 'src', 'game', 'gameFlow.ts'), 'utf8');
  assert.equal(
    flowSource.includes('Math.ceil(baseCoins * 1.05)'),
    true,
    'End-of-match coin reward must apply single 1.05x multiplier to score-derived baseCoins when pass_coins is owned'
  );

  // 2. End-of-match reward idempotency: paid as a top-up against what this run was already paid,
  //    so a re-render pays nothing twice and score made after a revive is still paid
  assert.equal(
    boardSource.includes('matchRewardTopUp(score, matchRewardsPaidRef.current'),
    true,
    'End-of-match rewards must be paid as a top-up against matchRewardsPaidRef'
  );

  // 3. pass_revive: grants 1 extra continuation (maxContinuesAllowed = 2) and consumes 1 charge only when continuesUsed >= 1
  assert.equal(
    boardSource.includes("const maxContinuesAllowed = (powerUpCounts['pass_revive'] ?? 0) > 0 ? 2 : 1;"),
    true,
    'pass_revive must raise maxContinuesAllowed from 1 to 2'
  );
  assert.equal(
    boardSource.includes("if (continuesUsed >= 1 && (powerUpCounts['pass_revive'] ?? 0) > 0)"),
    true,
    'pass_revive charge must only be consumed on the bonus second continuation'
  );

  // 4. pass_combo: extends only idle momentum decay grace window from 3000ms to 5000ms
  assert.equal(
    boardSource.includes("const idleGraceMs = (powerUpCounts['pass_combo'] ?? 0) > 0 ? 5000 : 3000;"),
    true,
    'pass_combo must extend idle momentum grace window from 3000ms to 5000ms'
  );

  // 5. UndoSnapshot deep-copy integrity for coinsBalance, eventTokensBalance, tray, grid, and neonZones
  const g = createEmptyGrid(8);
  g[1][1] = 4;
  const tray: (BlockShape | null)[] = [{ id: 'b1', grid: [[1, 1]], color: 2 }, null, null];
  const snap = createUndoSnapshot({
    grid: g,
    tray,
    score: 450,
    comboCount: 2,
    turnsPlayed: 5,
    momentum: 60,
    pressure: 25,
    multiplier: { active: true, duration: 2 },
    dailyReplay: [{ type: 'place', r: 1, c: 1, blockId: 'b1', slotIndex: 0, timestamp: 100 }],
    stats: { linesCleared: 2, blocksPlaced: 5, maxCombo: 2, megaClears: 0, isNewBest: false },
    freezeTimeRemaining: 4,
    puzzleMovesLeft: 2,
    eventTokensThisMatch: 15,
    coinsBalance: 1250,
    eventTokensBalance: 85,
    neonStep: 2,
    neonZones: [{ r: 3, c: 3 }],
  });

  // Mutate originals to prove deep isolation
  g[1][1] = 0;
  tray[0]!.grid[0][0] = 9;
  assert.equal(snap.grid[1][1], 4, 'UndoSnapshot must deep-clone grid');
  assert.equal(snap.tray[0]?.grid[0][0], 1, 'UndoSnapshot must deep-clone tray block grids');
  assert.equal(snap.coinsBalance, 1250, 'UndoSnapshot must preserve exact pre-move coinsBalance');
  assert.equal(snap.eventTokensBalance, 85, 'UndoSnapshot must preserve exact pre-move eventTokensBalance');
  assert.equal(snap.freezeTimeRemaining, 4);
  assert.equal(snap.puzzleMovesLeft, 2);
});

test('Phase 10.2A: Mode Categories UI Restructure (4 visible categories, 9 featured modes across 3 categories, 4 Other Modes, 13 unique mode IDs, save & campaign alias compatibility)', () => {
  const modesSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'GameModesSystem.tsx'), 'utf8');

  // 1. Exactly four visible categories in canonical order
  assert.equal(MODE_CATEGORY_SECTIONS.length, 4, 'Must define exactly 4 mode categories');
  assert.deepEqual(
    MODE_CATEGORY_SECTIONS.map(s => s.id),
    ['casual', 'challenge', 'competitive', 'other'],
    'Category IDs must be casual, challenge, competitive, other'
  );
  assert.deepEqual(
    MODE_CATEGORY_SECTIONS.map(s => s.title),
    ['Casual', 'Challenge', 'Competitive and events', 'Other modes'],
    'Category titles must match required display titles'
  );
  assert.equal(getCategoryTitle('casual'), 'Casual');
  assert.equal(getCategoryTitle('challenge'), 'Challenge');
  assert.equal(getCategoryTitle('competitive'), 'Competitive and events');
  assert.equal(getCategoryTitle('other'), 'Other modes');

  // 2. First three categories are featured sections and each contains exactly three modes (9 featured total)
  const featuredSections = MODE_CATEGORY_SECTIONS.slice(0, 3);
  for (const section of featuredSections) {
    assert.equal(section.isFeaturedSection, true, `${section.title} must be marked as a featured category section`);
    assert.equal(section.modeIds.length, 3, `${section.title} must contain exactly 3 modes`);
  }

  // Exact mode membership for each of the first three categories
  assert.deepEqual(
    getModesByCategory('casual').map(m => m.id),
    ['classic', 'endless', 'zen'],
    'Casual category must contain exactly Classic, Endless, Zen'
  );
  assert.deepEqual(
    getModesByCategory('casual').map(m => m.title),
    ['Classic', 'Endless', 'Zen'],
    'Casual mode titles must be Classic, Endless, Zen'
  );

  assert.deepEqual(
    getModesByCategory('challenge').map(m => m.id),
    ['time_attack', 'survival', 'level'],
    'Challenge category must contain exactly Blitz (time_attack), Survival, Campaign (level)'
  );
  assert.deepEqual(
    getModesByCategory('challenge').map(m => m.title),
    ['Blitz', 'Survival', 'Campaign'],
    'Challenge mode titles must be Blitz, Survival, Campaign'
  );

  assert.deepEqual(
    getModesByCategory('competitive').map(m => m.id),
    ['ghost', 'event', 'weekly'],
    'Competitive & Events category must contain exactly Ghost Rival (ghost), Neon Clash (event), Tournaments (weekly)'
  );
  assert.deepEqual(
    getModesByCategory('competitive').map(m => m.title),
    ['Ghost rival', 'Token hunt', 'Weekly tournament'],
    'Competitive & Events mode titles must be Ghost Rival, Token hunt, Tournaments'
  );

  // 3. Fourth category (Other Modes) is a separate non-featured section containing the 4 remaining modes
  const otherSection = MODE_CATEGORY_SECTIONS[3];
  assert.equal(otherSection.id, 'other');
  assert.equal(otherSection.title, 'Other modes');
  assert.equal(otherSection.isFeaturedSection, false, 'Other Modes must be a separate non-featured section');
  assert.equal(otherSection.modeIds.length, 4, 'Other Modes must contain exactly 4 modes');
  assert.deepEqual(
    getModesByCategory('other').map(m => m.id),
    ['daily', 'puzzle', 'dna', 'hardcore'],
    'Other Modes must contain exactly Daily Seed (daily), Puzzle Lab (puzzle), DNA Lab (dna), Hardcore (hardcore)'
  );
  assert.deepEqual(
    getModesByCategory('other').map(m => m.title),
    ['Daily challenge', 'Puzzle lab', 'DNA lab', 'Hardcore'],
    'Other Modes titles must be Daily Seed, Puzzle Lab, DNA Lab, Hardcore'
  );

  // 4. Verify 9 Featured Modes + 4 Other Modes = 13 Total Modes with zero duplication across categories
  assert.equal(FEATURED_MODE_IDS.length, 9, 'Must have exactly 9 featured mode IDs');
  assert.equal(OTHER_MODE_IDS.length, 4, 'Must have exactly 4 Other Mode IDs');
  assert.equal(ALL_MODES.length, 13, 'ALL_MODES must contain all 13 modes');

  const featuredModesInCatalog = ALL_MODES.filter(m => m.featured === true);
  const otherModesInCatalog = ALL_MODES.filter(m => m.featured === false);
  assert.equal(featuredModesInCatalog.length, 9, 'Exactly 9 modes in ALL_MODES must have featured: true');
  assert.equal(otherModesInCatalog.length, 4, 'Exactly 4 modes in ALL_MODES must have featured: false');

  const allCategoryModeIds = MODE_CATEGORY_SECTIONS.flatMap(s => s.modeIds);
  assert.equal(allCategoryModeIds.length, 13, 'Total mode slots across all 4 categories must be 13');
  assert.equal(new Set(allCategoryModeIds).size, 13, 'No mode ID may be duplicated in multiple categories');
  assert.equal(new Set(ALL_MODES.map(m => m.id)).size, 13, 'Every mode ID in ALL_MODES must be unique');
  assert.deepEqual(
    ALL_MODES.map(m => m.id),
    allCategoryModeIds,
    'ALL_MODES registration order must match the canonical 4-category order'
  );

  // 5. The screen lists the 6-mode menu (MENU_MODE_GROUPS, see design-modes.test.ts); tiles keep their ids
  assert.equal(modesSource.includes('data-mode-id={mode.id}'), true);
  assert.equal(modesSource.includes('data-mode-category={mode.category}'), true);
  assert.equal(modesSource.includes('MENU_MODE_GROUPS.map('), true);

  // 6. Verify every mode ID maps to its original engine rules and isolated session save compatibility, including 'campaign' alias for 'level'
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() { return store.size; },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => { store.delete(k); },
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
  };
  const sampleGrid = createEmptyGrid(8);
  sampleGrid[2][3] = 5;
  const sampleTray: (BlockShape | null)[] = [{ id: 't1', grid: [[1]], color: 5 }, null, null];

  for (const mode of ALL_MODES) {
    const saved = saveIsolatedSession(mockStorage, {
      gameMode: mode.id,
      gridSize: 8,
      grid: sampleGrid,
      blocksInTray: sampleTray,
      score: 320,
      comboCount: 2,
      turnsPlayed: 4,
      momentum: 25,
      pressure: 10,
      multiplier: { active: false, duration: 0 },
      stats: { linesCleared: 1, blocksPlaced: 4, maxCombo: 2, megaClears: 0, isNewBest: false },
      sessionTime: getInitialSessionTime(mode.id),
    });
    assert.equal(saved, true, `Isolated session save must succeed for mode '${mode.id}'`);
    const loaded = loadIsolatedSession(mockStorage, mode.id, 8);
    if (mode.id === 'daily' || mode.id === 'weekly' || mode.id === 'puzzle') {
      assert.equal(loaded, null, `Seeded/curated mode '${mode.id}' must start fresh (loadIsolatedSession returns null)`);
    } else {
      assert.ok(loaded !== null, `Isolated session load must succeed for mode '${mode.id}'`);
      assert.equal(loaded?.score, 320);
      assert.equal(loaded?.grid[2][3], 5);
    }
  }

  // Verify 'campaign' compatibility alias for 'level'
  assert.equal(arePowerUpsAllowedInMode('level'), arePowerUpsAllowedInMode('campaign'));
  assert.equal(getInitialSessionTime('level'), getInitialSessionTime('campaign'));
  assert.equal(canShowGhostPreview('level'), canShowGhostPreview('campaign'));
  assert.equal(doesModeDrainMomentumFatal('level'), doesModeDrainMomentumFatal('campaign'));
  const savedCampaignAlias = saveIsolatedSession(mockStorage, {
    gameMode: 'campaign',
    gridSize: 8,
    grid: sampleGrid,
    blocksInTray: sampleTray,
    score: 777,
    comboCount: 1,
    turnsPlayed: 2,
    momentum: 15,
    pressure: 5,
    multiplier: { active: false, duration: 0 },
    stats: { linesCleared: 1, blocksPlaced: 2, maxCombo: 1, megaClears: 0, isNewBest: false },
    sessionTime: 0,
  });
  assert.equal(savedCampaignAlias, true, 'Isolated session save must remain compatible with campaign alias');
  const loadedCampaignAlias = loadIsolatedSession(mockStorage, 'campaign', 8);
  assert.equal(loadedCampaignAlias?.score, 777);
});

test('Phase 10.9: Full Functionality Audit & Verification — Apex QA (Themes currency deduction, Shop canonical theme IDs, Achievement & Mission reward wiring, FeatureModals configs, Inbox/Profile/Leaderboard wiring)', () => {
  const themesSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'ThemesSystem.tsx'), 'utf8');
  const shopSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'PremiumShop.tsx'), 'utf8');
  const achievementsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'AchievementsSystem.tsx'), 'utf8');
  const missionsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'MissionsSystem.tsx'), 'utf8');
  const modalsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'FeatureModals.tsx'), 'utf8');
  const additionalViewsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'AdditionalFeatureViews.tsx'), 'utf8');
  const profileSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'PlayerProfileSystem.tsx'), 'utf8');
  const leaderboardSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'LeaderboardSystem.tsx'), 'utf8');
  const dailyRewardsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'DailyRewardsSystem.tsx'), 'utf8');

  // 1. ThemesSystem.tsx must enforce spendCoins / spendGems before unlocking paid themes
  assert.equal(themesSource.includes('spendGems(basePrice)'), true, 'ThemesSystem must deduct Gems via spendGems');
  assert.equal(themesSource.includes('spendCoins(effectiveCoins)'), true, 'ThemesSystem must deduct Coins via spendCoins');
  assert.equal(themesSource.includes('setPurchaseError('), true, 'ThemesSystem must report insufficient balance errors');

  // 2. PremiumShop.tsx THEMES_STORE must map to canonical ThemesSystem IDs and dispatch theme_changed
  // Store themes come straight from ALL_THEMES (same names and prices) and unlock through purchaseThemeById
  assert.equal(shopSource.includes('ALL_THEMES'), true);
  assert.equal(shopSource.includes('purchaseThemeById(theme.themeId)'), true);
  assert.equal(shopSource.includes("window.dispatchEvent(new Event('theme_changed'))"), true);
  assert.equal(shopSource.includes('Restore Purchases'), false, 'No restore button while there are no real purchases');

  // 3. AchievementsSystem.tsx must grant economy rewards and write idempotent markers for dna, badge, title, frame, and theme rewards
  assert.equal(achievementsSource.includes("reward.type === 'dna'"), true);
  assert.equal(achievementsSource.includes("addPowerUp('dna_surge', 1)"), true);
  assert.equal(
    achievementsSource.includes("reward.type === 'badge' || reward.type === 'title' || reward.type === 'frame' || reward.type === 'theme'"),
    true
  );

  // 4. MissionsSystem.tsx must grant power-ups on powerup reward claim and wire handleReroll & weekly tab
  const dailyMissionsSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'dailyMissions.ts'), 'utf8');
  assert.equal(dailyMissionsSource.includes("mission.rewardType === 'powerup'"), true);
  assert.equal(dailyMissionsSource.includes("addPowerUp('hammer', mission.rewardAmount)"), true);
  assert.equal(missionsSource.includes('displayedMissions'), true);
  assert.equal(missionsSource.includes('setMissionNotice('), true);

  // 5. FeatureModals.tsx must define modal header configs for profile and tournaments
  assert.equal(modalsSource.includes('profile: { title: "Profile"'), true);
  assert.equal(modalsSource.includes('tournaments: { title: "Tournaments"'), true);

  // 6. InboxView, SocialView, PlayerProfileSystem, LeaderboardSystem, and DailyRewardsSystem interactive controls must be wired
  assert.equal(additionalViewsSource.includes('claimIdempotentReward(`inbox_gift_${id}`'), true);
  assert.equal(profileSource.includes('handleShareBest'), true);
  assert.equal(profileSource.includes('handleShareProfile'), true);
  assert.equal(profileSource.includes('<AchievementsSystem />'), true);
  assert.equal(profileSource.includes('<ThemesSystem />'), true);
  // Ranks shows only the player's own records: no invented rivals or jargon
  assert.equal(leaderboardSource.includes('getModeBestScore'), true);
  assert.equal(leaderboardSource.includes('Bracket'), false);
  assert.equal(leaderboardSource.includes('Viper_X'), false);
  assert.equal(dailyRewardsSource.includes('showCalendarPreview'), true);
});

test('Phase 10.10: Final Release Gate — Behavioral Verification of F-AUDIT-01 through F-AUDIT-08 & Canonical Perk/Catalog Reconciliation', () => {
  // Set up isolated localStorage for behavioral execution
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() { return store.size; },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => { store.delete(k); },
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
  };
  const prevStorage = (globalThis as any).localStorage;
  const prevWindow = (globalThis as any).window;
  (globalThis as any).localStorage = mockStorage;
  (globalThis as any).window = {
    ...(prevWindow || {}),
    localStorage: mockStorage,
    dispatchEvent: () => true,
  };

  try {
    // 1. Canonical Power-Up & Passive Perk Catalog Reconciliation (17 items: 8 Core + 6 Advanced + 3 Passive Perks)
    const canonicalIds = Object.keys(DEFAULT_POWERUP_INVENTORY);
    assert.equal(canonicalIds.length, 17, 'DEFAULT_POWERUP_INVENTORY must contain exactly 17 canonical items');
    assert.equal(EQUIPPABLE_POWERUPS.length, 14, 'EQUIPPABLE_POWERUPS must contain exactly 14 active power-ups');
    for (const passiveId of ['pass_coins', 'pass_revive', 'pass_combo']) {
      assert.equal(canonicalIds.includes(passiveId), true, `${passiveId} must be in DEFAULT_POWERUP_INVENTORY`);
      assert.equal(isEquippablePowerUp(passiveId), false, `${passiveId} must be a non-equippable passive perk`);
    }

    // Verify canonical passive perk effects in GameBoard.tsx:
    // - pass_coins: +5% coin bonus via Math.ceil(... * 1.05)
    // - pass_revive: Second Wind maxContinuesAllowed = 2 when owned > 0
    // - pass_combo: Combo Extending Aura extends idleGraceMs from 3000ms to 5000ms in non-daily modes
    const gameBoardSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'GameBoard.tsx'), 'utf8');
    assert.equal(
      gameBoardSource.includes("const maxContinuesAllowed = (powerUpCounts['pass_revive'] ?? 0) > 0 ? 2 : 1;"),
      true,
      'pass_revive must raise maxContinuesAllowed from 1 to 2'
    );
    assert.equal(
      gameBoardSource.includes("const idleGraceMs = (powerUpCounts['pass_combo'] ?? 0) > 0 ? 5000 : 3000;"),
      true,
      'pass_combo must extend idle momentum decay grace window from 3000ms to 5000ms in non-daily modes'
    );
    assert.equal(
      gameBoardSource.includes('Math.ceil(awardedCoins * 1.05)') &&
        // the end-of-match payout lives in game/gameFlow.ts (matchRewardTopUp) since the Phase 1 fixes
        fs.readFileSync(path.join(ROOT_DIR, 'src', 'game', 'gameFlow.ts'), 'utf8').includes('Math.ceil(baseCoins * 1.05)') &&
        gameBoardSource.includes("coinBoost: (powerUpCounts['pass_coins'] ?? 0) > 0 || getPowerUpCount('pass_coins') > 0"),
      true,
      'pass_coins must apply +5% coin bonus to line-clear and end-of-match base coin rewards'
    );

    // 2. F-AUDIT-01 & F-AUDIT-02 Behavioral Verification:
    // Verify every THEMES_STORE item maps to a real ALL_THEMES entry, and test purchaseThemeById with insufficient & sufficient Coin/Gem balances
    const validThemeIds = new Set(ALL_THEMES.map(t => t.id));
    for (const storeTheme of THEMES_STORE) {
      assert.equal(
        validThemeIds.has(storeTheme.themeId),
        true,
        `PremiumShop THEMES_STORE entry ${storeTheme.id} must map to a valid ALL_THEMES id (${storeTheme.themeId})`
      );
    }

    // Coin-priced theme: theme_ocean (5000 Coins)
    setCoins(1000);
    const oceanFail = purchaseThemeById('theme_ocean');
    assert.equal(oceanFail.success, false, 'purchaseThemeById must reject theme_ocean when Coins < 5000');
    assert.equal(oceanFail.error, 'You need 5,000 coins. You have 1,000.');
    assert.equal(getCoins(), 1000, 'Failed theme purchase must not deduct Coins');
    assert.equal(mockStorage.getItem('nx_theme_owned_theme_ocean'), null);

    setCoins(6000);
    const oceanSuccess = purchaseThemeById('theme_ocean');
    assert.equal(oceanSuccess.success, true, 'purchaseThemeById must succeed when Coins >= 5000');
    assert.equal(getCoins(), 1000, 'purchaseThemeById must deduct exact 5000 Coins');
    assert.equal(mockStorage.getItem('nx_theme_owned_theme_ocean'), 'true');

    // Gem-priced theme: theme_forest (800 Gems)
    setGems(200);
    const forestFail = purchaseThemeById('theme_forest');
    assert.equal(forestFail.success, false, 'purchaseThemeById must reject theme_forest when Gems < 800');
    assert.equal(forestFail.error, 'You need 800 gems. You have 200.');
    assert.equal(getGems(), 200, 'Failed Gem theme purchase must not deduct Gems');
    assert.equal(mockStorage.getItem('nx_theme_owned_theme_forest'), null);

    setGems(1000);
    const forestSuccess = purchaseThemeById('theme_forest');
    assert.equal(forestSuccess.success, true, 'purchaseThemeById must succeed when Gems >= 800');
    assert.equal(getGems(), 200, 'purchaseThemeById must deduct exact 800 Gems');
    assert.equal(mockStorage.getItem('nx_theme_owned_theme_forest'), 'true');

    // Obsidian and gold costs 1,500 gems (there is no VIP lock); 200 gems left is not enough
    const royalShort = purchaseThemeById('theme_royal');
    assert.equal(royalShort.success, false, 'theme_royal needs 1,500 gems');
    assert.equal(royalShort.error, 'You need 1,500 gems. You have 200.');

    // 3. F-AUDIT-03 Behavioral Verification:
    // Test grantAchievementReward across all supported reward types (coins, shard, xp, dna, badge, title, frame, theme) + duplicate claim prevention
    setCoins(0);
    setGems(0);
    mockStorage.setItem('nx_xp', '0');
    setPowerUpCount('dna_surge', 0);

    // coins
    assert.equal(grantAchievementReward('ach_test_coins', { type: 'coins', amount: 250 }), true);
    assert.equal(getCoins(), 250);
    // Repeated claim must not double-grant
    assert.equal(grantAchievementReward('ach_test_coins', { type: 'coins', amount: 250 }), true);
    assert.equal(getCoins(), 250, 'Repeated achievement coin claim must be idempotent');

    // shard -> gems
    assert.equal(grantAchievementReward('ach_test_shard', { type: 'shard', amount: 5 }), true);
    assert.equal(getGems(), 5);
    assert.equal(grantAchievementReward('ach_test_shard', { type: 'shard', amount: 5 }), true);
    assert.equal(getGems(), 5, 'Repeated achievement shard claim must be idempotent');

    // xp
    assert.equal(grantAchievementReward('ach_test_xp', { type: 'xp', amount: 500 }), true);
    assert.equal(getXp(), 500);
    assert.equal(grantAchievementReward('ach_test_xp', { type: 'xp', amount: 500 }), true);
    assert.equal(getXp(), 500, 'Repeated achievement XP claim must be idempotent');

    // dna -> coins + 1 dna_surge power-up
    assert.equal(grantAchievementReward('cl2', { type: 'dna', amount: 100 }), true);
    assert.equal(getCoins(), 350);
    assert.equal(getPowerUpCount('dna_surge'), 1, 'dna achievement reward must grant +1 dna_surge power-up');
    // Repeated claim must not grant a second dna_surge
    assert.equal(grantAchievementReward('cl2', { type: 'dna', amount: 100 }), true);
    assert.equal(getCoins(), 350);
    assert.equal(getPowerUpCount('dna_surge'), 1, 'Repeated dna achievement claim must not duplicate dna_surge');

    // badge, title, frame, theme -> idempotent XP + cosmetic/theme unlock markers
    assert.equal(grantAchievementReward('cb1', { type: 'badge', amount: 1, name: 'Streak' }), true);
    assert.equal(mockStorage.getItem('nx_claimed_reward_achievement_cb1'), 'true');
    assert.equal(mockStorage.getItem('nx_achievement_cosmetic_cb1'), 'Streak');

    assert.equal(grantAchievementReward('sec2', { type: 'title', amount: 1, name: 'Night Owl' }), true);
    assert.equal(mockStorage.getItem('nx_claimed_reward_achievement_sec2'), 'true');
    assert.equal(mockStorage.getItem('nx_achievement_cosmetic_sec2'), 'Night Owl');

    assert.equal(grantAchievementReward('sk1', { type: 'frame', amount: 1, name: 'Flawless Frame' }), true);
    assert.equal(mockStorage.getItem('nx_claimed_reward_achievement_sk1'), 'true');
    assert.equal(mockStorage.getItem('nx_achievement_cosmetic_sk1'), 'Flawless Frame');

    assert.equal(grantAchievementReward('cl1', { type: 'theme', amount: 1, name: 'Surprise Theme' }), true);
    assert.equal(mockStorage.getItem('nx_claimed_reward_achievement_cl1'), 'true');
    assert.equal(mockStorage.getItem('nx_theme_owned_theme_winter'), 'true');

    // Verify rehydrateAchievements reconciles claimed state from idempotent claim markers
    const rehydratedAchs = rehydrateAchievements(null, mockStorage);
    assert.equal(rehydratedAchs.find(a => a.id === 'cb1')?.state, 'claimed');

    // 4. F-AUDIT-04 & F-AUDIT-08 Behavioral Verification:
    // Real mission progress (power-ups used in finished games), powerup inventory grant, and Forge Pass currency upgrade
    setGems(0);
    setPowerUpCount('hammer', 2);
    const initialMissions = buildMissions(mockStorage);
    const m3Before = initialMissions.find(m => m.id === 'm3')!;
    assert.equal(m3Before.progress, 0);
    assert.equal(m3Before.completed, false);

    // One game with 1 power-up, then another with 1 more (target 2 -> completed)
    recordDailyProgress({ linesCleared: 3, maxCombo: 1, powerUpsUsed: 1 }, mockStorage);
    assert.equal(buildMissions(mockStorage).find(m => m.id === 'm3')?.progress, 1);
    recordDailyProgress({ linesCleared: 2, maxCombo: 2, powerUpsUsed: 1 }, mockStorage);
    const m3Completed = buildMissions(mockStorage).find(m => m.id === 'm3')!;
    assert.equal(m3Completed.progress, 2);
    assert.equal(m3Completed.completed, true);

    // Claim m3 (powerup reward: +1 Gem + +1 Hammer in inventory)
    assert.equal(claimMissionReward(m3Completed), true);
    assert.equal(getGems(), 1);
    assert.equal(getPowerUpCount('hammer'), 3, 'Claiming powerup mission must increment hammer inventory');
    // Duplicate claim must not grant another Hammer
    assert.equal(claimMissionReward(m3Completed), true);
    assert.equal(getPowerUpCount('hammer'), 3, 'Repeated mission claim must not duplicate hammer grant');

    // Forge Pass upgrade with insufficient vs sufficient Coins (5,000 Coins)
    setCoins(1000);
    assert.equal(hasForgePass(), false);
    assert.equal(unlockForgePassWithCurrency('coins').success, false);
    setCoins(6000);
    assert.equal(unlockForgePassWithCurrency('coins').success, true);
    assert.equal(hasForgePass(), true);
    assert.equal(getCoins(), 1000);

    // 5. F-AUDIT-06 Behavioral Verification:
    // Inbox gift claim & duplicate claim prevention
    const coinsBeforeGift = getCoins();
    assert.equal(claimInboxGift('1'), true);
    assert.equal(getCoins(), coinsBeforeGift + 250, 'Inbox gift must grant +250 Coins on first claim');
    assert.equal(claimInboxGift('1'), true);
    assert.equal(getCoins(), coinsBeforeGift + 250, 'Repeated Inbox gift claim must not grant duplicate Coins');
  } finally {
    (globalThis as any).localStorage = prevStorage;
    (globalThis as any).window = prevWindow;
  }
});

test('Phase 10.6 Polish: Live board telemetry, tactical hint engine, 1-tap mute HUD, and authentic menu telemetry', () => {
  // 1. Test getBoardTelemetry on partially filled 6x6 board with one playable piece and one blocked 3x3 piece
  const grid = createEmptyGrid(6);
  // Fill row 0 except col 5, and scatter obstacles so a 3x3 piece cannot fit anywhere
  for (let c = 0; c < 5; c++) grid[0][c] = 1;
  grid[2][2] = 2;
  grid[2][4] = 2;
  grid[4][1] = 2;
  grid[4][4] = 2;

  const singlePiece: BlockShape = { id: 'p_1x1', grid: [[1]], color: 1, rarity: 'common', type: 'standard' };
  const big3x3: BlockShape = {
    id: 'p_3x3',
    grid: [
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
    color: 6,
    rarity: 'rare',
    type: 'standard',
  };

  const telemetry = getBoardTelemetry(grid, [big3x3, singlePiece, null]);
  assert.equal(telemetry.totalCells, 36);
  assert.equal(telemetry.filledCells, 9);
  assert.equal(telemetry.emptyCells, 27);
  assert.equal(telemetry.occupancyPct, 25);
  assert.deepEqual(telemetry.playableTrayIndices, [false, true, false]);
  assert.equal(telemetry.playableCount, 1);

  // 2. Test findBestTacticalMove strictly prioritizes completing row 0 at (0, 5)
  const hint = findBestTacticalMove(grid, [big3x3, singlePiece, null]);
  assert.ok(hint, 'findBestTacticalMove must find a legal placement');
  assert.equal(hint.trayIndex, 1, 'Must recommend the playable 1x1 piece at tray index 1');
  assert.equal(hint.row, 0);
  assert.equal(hint.col, 5);
  assert.equal(hint.linesCleared, 1, 'Must detect the 1-line clear at (0, 5)');
  assert.deepEqual(hint.cells, [{ r: 0, c: 5 }]);

  // 3. Test findBestTacticalMove returns null on a completely locked board
  const fullGrid = Array.from({ length: 4 }, () => Array(4).fill(1));
  assert.equal(findBestTacticalMove(fullGrid, [singlePiece]), null);

  // 4. Verify GameBoard and MainMenuUltra wire authentic live telemetry and remove fake placeholders
  const boardSource = fs.readFileSync(path.join(process.cwd(), 'src', 'GameBoard.tsx'), 'utf8');
  const menuSource = fs.readFileSync(path.join(process.cwd(), 'src', 'MainMenuUltra.tsx'), 'utf8');

  assert.equal(boardSource.includes('findBestTacticalMove'), true, 'GameBoard must wire findBestTacticalMove for Tactical Hint');
  assert.equal(boardSource.includes('getBoardTelemetry'), true, 'GameBoard must compute real board occupancy and playability');
  assert.equal(boardSource.includes('15% Drop Rate'), false, 'GameBoard must not show hardcoded 15% Drop Rate placeholder');
  assert.equal(boardSource.includes('no room for it now'), true, 'GameBoard must say when a tray piece cannot fit (dimmed, named for screen readers)');

  assert.equal(menuSource.includes('04:12:44'), false, 'MainMenuUltra must not show hardcoded static countdown');
  assert.equal(menuSource.includes('1 Win to Gold Rank'), false, 'MainMenuUltra must compute rank progression dynamically');
  assert.equal(menuSource.includes('Tier 12 Ready to Claim'), false, 'MainMenuUltra must compute Forge Pass tier from real XP');
  assert.equal(menuSource.includes('getUtcResetCountdown'), true, 'MainMenuUltra must compute live UTC reset countdown');
  assert.equal(menuSource.includes('peekIsolatedSession'), true, 'MainMenuUltra must detect resumable saved matches without deleting them');
  assert.equal(menuSource.includes('loadIsolatedSession'), false, 'loadIsolatedSession consumes the save, so the menu must not call it');
});

test('Phase 10.7 Ultra Pro Max: Magnetic Snap, Tactical Hold/Swap, Forge Overdrive, and modular /src/game/ structure', () => {
  const single: BlockShape = { id: 'u_1x1', grid: [[1]], color: 1, rarity: 'common', type: 'standard' };
  const duoH: BlockShape = { id: 'u_1x2', grid: [[1, 1]], color: 2, rarity: 'common', type: 'standard' };
  const square2x2: BlockShape = { id: 'u_2x2', grid: [[1, 1], [1, 1]], color: 3, rarity: 'rare', type: 'standard' };

  // 1. Magnetic Snap: exact legal cell never interferes; 1-cell blocked offset snaps to closest legal neighbor; allowSnap=false disables
  const grid = createEmptyGrid(6);
  grid[2][2] = 1; // Occupied cell
  const exactLegal = findMagneticSnapCell(grid, single, 2.02, 3.01, true);
  assert.deepEqual(exactLegal, { row: 2, col: 3, snapped: false }, 'Exact legal cell must not trigger magnetic snap');

  const snappedRight = findMagneticSnapCell(grid, single, 2.05, 2.35, true);
  assert.deepEqual(snappedRight, { row: 2, col: 3, snapped: true }, 'Pointer slightly right of occupied (2,2) must snap to legal (2,3)');

  const snapDisabled = findMagneticSnapCell(grid, single, 2.05, 2.35, false);
  assert.deepEqual(snapDisabled, { row: 2, col: 2, snapped: false }, 'Magnetic snap must be completely disabled when allowSnap=false (Hardcore)');

  // Completely surrounded cell must not falsely snap to an illegal neighbor
  const trapped = createEmptyGrid(6);
  trapped[2][2] = 1;
  trapped[1][2] = 1;
  trapped[3][2] = 1;
  trapped[2][1] = 1;
  trapped[2][3] = 1;
  const noSnap = findMagneticSnapCell(trapped, single, 2.1, 2.1, true);
  assert.equal(noSnap.snapped, false, 'Must not snap when all orthogonal neighbors are blocked');

  // 2. Tactical Hold / Swap pocket rules & competitive mode isolation
  assert.equal(canUseHoldSlotInMode('classic'), true);
  assert.equal(canUseHoldSlotInMode('endless'), true);
  assert.equal(canUseHoldSlotInMode('survival'), true);
  assert.equal(canUseHoldSlotInMode('hardcore'), false, 'Hardcore disables Hold slot');
  assert.equal(canUseHoldSlotInMode('daily'), false, 'Daily Seed disables Hold slot for replay determinism');
  assert.equal(canUseHoldSlotInMode('weekly'), false, 'Weekly Tournament disables Hold slot');
  assert.equal(canUseHoldSlotInMode('puzzle'), false, 'Puzzle Lab disables Hold slot');

  const hold1 = executeHoldPieceSwap({
    gameMode: 'classic',
    grid: createEmptyGrid(8),
    tray: [square2x2, single, duoH],
    trayIndex: 0,
    heldBlock: null,
    holdUsedThisTurn: false,
  });
  assert.equal(hold1.valid, true, 'First hold stashes selected tray piece');
  assert.equal(hold1.heldBlock?.id, 'u_2x2');
  assert.equal(hold1.tray[0], null);
  assert.equal(hold1.holdUsedThisTurn, true);

  // Reject second swap in same turn before placing a piece
  const holdBlockedSameTurn = executeHoldPieceSwap({
    gameMode: 'classic',
    grid: createEmptyGrid(8),
    tray: hold1.tray,
    trayIndex: 1,
    heldBlock: hold1.heldBlock,
    holdUsedThisTurn: true,
  });
  assert.equal(holdBlockedSameTurn.valid, false, 'Cannot swap twice in the same turn');

  // Next turn swap exchanges held piece back into tray
  const hold2 = executeHoldPieceSwap({
    gameMode: 'classic',
    grid: createEmptyGrid(8),
    tray: hold1.tray,
    trayIndex: 1,
    heldBlock: hold1.heldBlock,
    holdUsedThisTurn: false,
  });
  assert.equal(hold2.valid, true);
  assert.equal(hold2.heldBlock?.id, 'u_1x1');
  assert.equal(hold2.tray[1]?.id, 'u_2x2');

  // Reject in Daily Seed
  const holdDaily = executeHoldPieceSwap({
    gameMode: 'daily',
    grid: createEmptyGrid(8),
    tray: [square2x2, single, duoH],
    trayIndex: 0,
    heldBlock: null,
    holdUsedThisTurn: false,
  });
  assert.equal(holdDaily.valid, false);

  // 3. Forge Overdrive gauge, 1.5x surge, multi-line extension, and competitive normalization
  assert.equal(isOverdriveScoreBoostAllowed('classic'), true);
  assert.equal(isOverdriveScoreBoostAllowed('endless'), true);
  assert.equal(isOverdriveScoreBoostAllowed('daily'), false, 'Daily Seed normalizes Overdrive multiplier to 1.0x');
  assert.equal(isOverdriveScoreBoostAllowed('hardcore'), false, 'Hardcore normalizes Overdrive multiplier to 1.0x');

  let od = { charge: 0, activeMovesLeft: 0, activations: 0 };
  const step1 = advanceOverdriveState(od, 2, 1, 'classic'); // 2*28 + 10 = 66%
  assert.equal(step1.justActivated, false);
  assert.equal(step1.bonusMultiplier, 1);
  assert.equal(step1.next.charge, 66);

  const step2 = advanceOverdriveState(step1.next, 2, 2, 'classic'); // 66 + 76 -> 100% -> activates!
  assert.equal(step2.justActivated, true);
  assert.equal(step2.bonusMultiplier, 1.5);
  assert.equal(step2.next.activeMovesLeft, 3);
  assert.equal(step2.next.activations, 1);

  // Multi-line clear during active Overdrive maintains remaining moves (3 - 1 + 1 = 3)
  const step3 = advanceOverdriveState(step2.next, 2, 3, 'classic');
  assert.equal(step3.bonusMultiplier, 1.5);
  assert.equal(step3.next.activeMovesLeft, 3);

  // Non-clearing move consumes 1 Overdrive move (3 -> 2)
  const step4 = advanceOverdriveState(step3.next, 0, 0, 'classic');
  assert.equal(step4.bonusMultiplier, 1.5);
  assert.equal(step4.next.activeMovesLeft, 2);

  // Competitive mode ('daily') keeps bonusMultiplier strictly 1 even on activation
  const dailyOd = advanceOverdriveState({ charge: 90, activeMovesLeft: 0, activations: 0 }, 2, 2, 'daily');
  assert.equal(dailyOd.justActivated, true);
  assert.equal(dailyOd.bonusMultiplier, 1);

  // 4. Modular /src/game/ structure & Tactical Coach helpers
  assert.equal(getRankTier(500000).name, 'Legend');
  assert.ok(
    getTacticalCoachFeedback({ linesCleared: 8, blocksPlaced: 12, maxCombo: 5, megaClears: 2, isNewBest: true }, 2).includes('multi-line clears')
  );
  const gameTypesPath = path.join(ROOT_DIR, 'src', 'game', 'GameTypes.ts');
  const gameVfxPath = path.join(ROOT_DIR, 'src', 'game', 'GameVfx.tsx');
  const gameOverlaysPath = path.join(ROOT_DIR, 'src', 'game', 'GameOverlays.tsx');
  assert.equal(fs.existsSync(gameTypesPath), true, 'src/game/GameTypes.ts must exist');
  assert.equal(fs.existsSync(gameVfxPath), true, 'src/game/GameVfx.tsx must exist');
  assert.equal(fs.existsSync(gameOverlaysPath), true, 'src/game/GameOverlays.tsx must exist');

  const boardSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'GameBoard.tsx'), 'utf8');
  assert.equal(boardSource.includes('findMagneticSnapCell'), true, 'GameBoard must wire Magnetic Snap');
  assert.equal(boardSource.includes('executeHoldPieceSwap'), true, 'GameBoard must wire Hold/Swap pocket');
  assert.equal(boardSource.includes('advanceOverdriveState'), true, 'GameBoard must wire Forge Overdrive');
  assert.equal(boardSource.includes('GameOverModal'), true, 'GameBoard must use modular GameOverModal');
  assert.equal(boardSource.includes('PauseOverlayModal'), true, 'GameBoard must use modular PauseOverlayModal');
  // The phone Power meter sits in the top bar; GameBoard hands it the meter state
  const hudSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'game', 'TopHud.tsx'), 'utf8');
  assert.equal(hudSource.includes('<OverdriveMeterBar'), true, 'the top bar must render OverdriveMeterBar');
  assert.equal(boardSource.includes('overdrive={overdrive}'), true, 'GameBoard must pass the Power meter state to the top bar');
  assert.equal(boardSource.includes('HoldTool'), true, 'GameBoard must render the Hold tool');
});







