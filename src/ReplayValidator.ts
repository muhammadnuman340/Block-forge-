import { setUsePRNG, getPRNGState, restorePRNGState, DEAL_VERSION, DEAL_VERSION_LEGACY, normalizeDealVersion, type DealVersion } from './PRNG';
import {
  createEmptyGrid,
  getRandomBlocks,
  evaluatePlacementMove,
  executePowerUpAction,
  arePowerUpsAllowedInMode,
  BlockShape,
  DnaMutationType,
} from './GameEngine';

export type ReplayActionType =
  | 'place'
  | 'shuffle'
  | 'hammer'
  | 'line_blaster'
  | 'grid_bomb'
  | 'freeze'
  | 'wild'
  | 'magnet'
  | 'combo_boost'
  | 'golden_rain'
  | 'clone'
  | 'reality_reset'
  | 'dna_surge'
  | 'phoenix';

const ALLOWED_ACTION_TYPES = new Set<string>([
  'place',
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
  'phoenix',
]);

export interface ReplayAction {
  type?: ReplayActionType;
  r: number;
  c: number;
  blockId: string;
  slotIndex?: number;
  timestamp: number;
  scoreDelta?: number;
}

export interface ReplayValidationOutcome {
  valid: boolean;
  computedScore: number;
  reason?: string;
}

const SUPPORTED_GRID_SIZES = new Set([6, 8, 10]);

/**
 * Client-side deterministic replay consistency check for Daily Seed mode.
 * Note: This is a local client-side replay consistency check and does not replace
 * authoritative server-side verification against a user who controls the browser.
 */
export function validateDailyReplayDetailed(
  seed: number,
  replay: ReplayAction[],
  expectedScore: number,
  gridSize: number = 8,
  gameMode: string = 'daily',
  dnaMutation?: DnaMutationType,
  dealVersion: DealVersion = DEAL_VERSION
): ReplayValidationOutcome {
  if (!Number.isSafeInteger(seed) || seed < 0) {
    return { valid: false, computedScore: 0, reason: 'Invalid seed' };
  }
  if (!Array.isArray(replay)) {
    return { valid: false, computedScore: 0, reason: 'Replay actions must be an array' };
  }
  if (!Number.isSafeInteger(expectedScore) || expectedScore < 0) {
    return { valid: false, computedScore: 0, reason: 'Invalid expected score' };
  }
  if (!SUPPORTED_GRID_SIZES.has(gridSize)) {
    return { valid: false, computedScore: 0, reason: `Unsupported grid size: ${gridSize}` };
  }

  const prevPRNG = getPRNGState();

  try {
    // 1. Reset PRNG to the exact seed, with the dealer the run was played with
    setUsePRNG(true, seed, dealVersion);

    // 2. Initial state matching GameBoard
    let grid = createEmptyGrid(gridSize);
    let score = 0;
    let currentTray: (BlockShape | null)[] = getRandomBlocks(
      3,
      grid,
      gameMode === 'endless' || gameMode === 'zen',
      0
    );
    let comboCount = 0;
    let turnsPlayed = 0;
    let momentum = gameMode === 'classic' || gameMode === 'hardcore' ? 100 : 0;
    let pressure = 0;
    let multiplier = { active: false, duration: 0 };
    let freezeTimeRemaining = 0;
    let lastTimestamp = -1;

    for (let step = 0; step < replay.length; step++) {
      const action = replay[step];
      if (!action || typeof action !== 'object') {
        return {
          valid: false,
          computedScore: score,
          reason: `Malformed action at index ${step}`,
        };
      }

      if (
        typeof action.timestamp !== 'number' ||
        !Number.isFinite(action.timestamp) ||
        action.timestamp < 0 ||
        action.timestamp < lastTimestamp
      ) {
        return {
          valid: false,
          computedScore: score,
          reason: `Invalid timestamp at step ${step}`,
        };
      }
      lastTimestamp = action.timestamp;

      if (
        action.scoreDelta !== undefined &&
        (!Number.isSafeInteger(action.scoreDelta) || action.scoreDelta < 0)
      ) {
        return {
          valid: false,
          computedScore: score,
          reason: `Invalid scoreDelta (${String(action.scoreDelta)}) at step ${step}`,
        };
      }

      const actionType: ReplayActionType = action.type || 'place';
      if (!ALLOWED_ACTION_TYPES.has(actionType)) {
        return {
          valid: false,
          computedScore: score,
          reason: `Unsupported action type '${String(actionType)}' at step ${step}`,
        };
      }

      if (actionType === 'shuffle') {
        if (!arePowerUpsAllowedInMode(gameMode === 'daily' ? 'classic' : gameMode)) {
          return {
            valid: false,
            computedScore: score,
            reason: `Power-up shuffle not allowed in ${gameMode} at step ${step}`,
          };
        }
        if (action.scoreDelta !== undefined && action.scoreDelta !== 0) {
          return {
            valid: false,
            computedScore: score,
            reason: `Tampered shuffle scoreDelta (${action.scoreDelta}) at step ${step}`,
          };
        }
        currentTray = getRandomBlocks(
          3,
          grid,
          gameMode === 'endless' || gameMode === 'zen',
          momentum
        );
        continue;
      }

      if (actionType !== 'place') {
        const pResult = executePowerUpAction({
          powerUpId: actionType,
          grid,
          tray: currentTray,
          score,
          comboCount,
          momentum,
          pressure,
          multiplier,
          freezeTimeRemaining,
          gameMode: gameMode === 'daily' ? 'classic' : gameMode,
          targetRow: action.r,
          targetCol: action.c,
          targetSlotIndex: action.slotIndex,
        });

        if (!pResult.valid) {
          return {
            valid: false,
            computedScore: score,
            reason: `Invalid power-up action '${actionType}' at step ${step}: ${pResult.reason}`,
          };
        }

        if (
          action.scoreDelta !== undefined &&
          action.scoreDelta !== pResult.scoreDelta
        ) {
          return {
            valid: false,
            computedScore: score,
            reason: `Tampered ${actionType} scoreDelta (${action.scoreDelta} vs ${pResult.scoreDelta}) at step ${step}`,
          };
        }

        grid = pResult.grid;
        currentTray = pResult.tray;
        score += pResult.scoreDelta;
        comboCount = pResult.comboCount;
        momentum = pResult.momentum;
        pressure = pResult.pressure;
        multiplier = pResult.multiplier;
        freezeTimeRemaining = pResult.freezeTimeRemaining;
        continue;
      }

      if (!Number.isInteger(action.r) || !Number.isInteger(action.c)) {
        return {
          valid: false,
          computedScore: score,
          reason: `Invalid placement coordinates at step ${step}`,
        };
      }

      // Locate block in tray by exact ID first, or fallback to slotIndex if legacy ID had timestamp
      let blockIndex = currentTray.findIndex(b => b !== null && b.id === action.blockId);
      if (
        blockIndex === -1 &&
        typeof action.slotIndex === 'number' &&
        Number.isInteger(action.slotIndex) &&
        action.slotIndex >= 0 &&
        action.slotIndex < currentTray.length &&
        currentTray[action.slotIndex] !== null
      ) {
        blockIndex = action.slotIndex;
      }

      if (blockIndex === -1 || !currentTray[blockIndex]) {
        return {
          valid: false,
          computedScore: score,
          reason: `Block ${action.blockId} not found in tray at step ${step}`,
        };
      }

      const block = currentTray[blockIndex]!;

      const evalResult = evaluatePlacementMove({
        grid,
        block,
        row: action.r,
        col: action.c,
        gridSize,
        gameMode,
        comboCount,
        turnsPlayed,
        momentum,
        pressure,
        sessionTime: 0,
        multiplier,
        dnaMutation,
      });

      if (!evalResult.valid) {
        return {
          valid: false,
          computedScore: score,
          reason: `Illegal placement of block ${block.id} at (${action.r}, ${action.c}) on ${gridSize}x${gridSize} grid`,
        };
      }

      if (
        action.scoreDelta !== undefined &&
        action.scoreDelta !== evalResult.pointsEarned
      ) {
        return {
          valid: false,
          computedScore: score,
          reason: `Tampered placement scoreDelta (${action.scoreDelta} vs ${evalResult.pointsEarned}) at step ${step}`,
        };
      }

      currentTray[blockIndex] = null;
      grid = evalResult.finalGrid;
      score += evalResult.pointsEarned;
      comboCount = evalResult.newCombo;
      turnsPlayed = evalResult.newTurnsPlayed;
      momentum = evalResult.newMomentum;
      pressure = evalResult.newPressure;
      multiplier = evalResult.newMultiplier;

      // Refill tray when all 3 pieces are placed, using the updated grid and momentum
      if (currentTray.every(b => b === null)) {
        currentTray = getRandomBlocks(
          3,
          grid,
          gameMode === 'endless' || gameMode === 'zen',
          momentum
        );
      }
    }

    if (score !== expectedScore) {
      return {
        valid: false,
        computedScore: score,
        reason: `Score mismatch: computed ${score}, expected ${expectedScore}`,
      };
    }

    return { valid: true, computedScore: score };
  } finally {
    restorePRNGState(prevPRNG);
  }
}

export function validateDailyReplay(
  seed: number,
  replay: ReplayAction[],
  expectedScore: number,
  gridSize: number = 8
): boolean {
  const outcome = validateDailyReplayDetailed(seed, replay, expectedScore, gridSize, 'daily');
  if (!outcome.valid) {
    console.warn('Daily replay validation mismatch:', outcome.reason);
  }
  return outcome.valid;
}


/** A Daily replay as saved: deal version 2 saves { dealVersion, actions }; older saves are a bare
 *  list of actions dealt with version 1. */
export interface StoredDailyReplay {
  dealVersion: DealVersion;
  actions: ReplayAction[];
}

export function packDailyReplay(actions: ReplayAction[], dealVersion: DealVersion = DEAL_VERSION): StoredDailyReplay {
  return { dealVersion, actions };
}

export function unpackDailyReplay(raw: unknown): StoredDailyReplay | null {
  if (Array.isArray(raw)) return { dealVersion: DEAL_VERSION_LEGACY, actions: raw as ReplayAction[] };
  if (raw && typeof raw === 'object' && Array.isArray((raw as { actions?: unknown }).actions)) {
    const r = raw as { dealVersion?: unknown; actions: ReplayAction[] };
    return { dealVersion: normalizeDealVersion(r.dealVersion), actions: r.actions };
  }
  return null;
}

/** Checks a saved Daily replay (either format) against its score. */
export function validateStoredDailyReplay(
  seed: number,
  rawJson: string | null,
  expectedScore: number,
  gridSize: number = 8
): ReplayValidationOutcome {
  let parsed: unknown = null;
  try {
    parsed = rawJson === null ? null : JSON.parse(rawJson);
  } catch {
    parsed = null;
  }
  const stored = unpackDailyReplay(parsed);
  if (!stored) return { valid: false, computedScore: 0, reason: 'No readable replay' };
  return validateDailyReplayDetailed(seed, stored.actions, expectedScore, gridSize, 'daily', undefined, stored.dealVersion);
}
