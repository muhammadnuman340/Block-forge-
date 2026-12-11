// Centralized Client-Side Economy & Storage Manager
// Normalizes localStorage keys, performs non-destructive migration,
// prevents negative balances, and dispatches live update events.

import { PUZZLE_COUNT, CAMPAIGN_STAGE_COUNT } from './GameEngine';

export const FORGE_PASS_CONFIG = {
  costCoins: 5000,
  costGems: 100,
} as const;

/** Pass tiers come from total XP: a new tier every 2,000 XP, up to 30. */
export const PASS_XP_PER_TIER = 2000;
export const PASS_MAX_TIER = 30;
export function getPassProgress(xp: number) {
  const safe = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  const tier = Math.min(PASS_MAX_TIER, Math.floor(safe / PASS_XP_PER_TIER) + 1);
  const maxed = tier >= PASS_MAX_TIER;
  const inTier = maxed ? PASS_XP_PER_TIER : safe % PASS_XP_PER_TIER;
  return { tier, maxed, inTier, perTier: PASS_XP_PER_TIER, pct: Math.round((inTier / PASS_XP_PER_TIER) * 100) };
}

export const DEFAULT_POWERUP_INVENTORY: Record<string, number> = {
  hammer: 2,
  undo: 5,
  line_blaster: 2,
  shuffle: 3,
  grid_bomb: 1,
  freeze: 1,
  wild: 1,
  magnet: 1,
  dna_surge: 1,
  combo_boost: 3,
  golden_rain: 0,
  phoenix: 1,
  clone: 2,
  reality_reset: 0,
  pass_coins: 1,
  pass_revive: 1,
  pass_combo: 1,
};

// Map legacy or mismatched shop keys to canonical power-up IDs
const POWERUP_KEY_ALIASES: Record<string, string> = {
  reroll: 'shuffle',
  comboBooster: 'combo_boost',
  saveSlot: 'clone',
};

let migrationCompleted = false;

export const MAX_CURRENCY = 999_999_999;
export const MAX_POWERUP_COUNT = 9_999;

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined' && window.localStorage !== null;
  } catch {
    return false;
  }
}

function getDefaultStorage(): Storage | null {
  try {
    return hasLocalStorage() ? window.localStorage : null;
  } catch {
    return null;
  }
}

function safeGetItem(storage: Storage | null | undefined, key: string): string | null {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(storage: Storage | null | undefined, key: string, value: string): boolean {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(storage: Storage | null | undefined, key: string): void {
  if (!storage || typeof storage.removeItem !== 'function') return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

export function emitEconomyUpdate(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('nx_economy_updated'));
    window.dispatchEvent(new Event('currency_updated'));
  }
}

function parseNonNegativeInt(raw: string | null, fallback: number, maxLimit: number = MAX_CURRENCY): number {
  if (raw === null || raw === undefined || typeof raw !== 'string' || raw.trim() === '') return fallback;
  const cleaned = raw.replace(/,/g, '').trim();
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return fallback;
  const parsed = Number(cleaned);
  if (Number.isNaN(parsed) || !Number.isFinite(parsed)) return fallback;
  return Math.min(maxLimit, Math.max(0, Math.floor(parsed)));
}

export type CanonicalPowerUpId = string;

export function normalizePowerUpId(id: string): CanonicalPowerUpId {
  if (typeof id !== 'string') return '';
  return POWERUP_KEY_ALIASES[id] || id;
}

export function resetEconomyMigrationForTests(): void {
  migrationCompleted = false;
}

/**
 * Non-destructively migrates legacy localStorage keys into canonical keys.
 */
/** 1.3.0 shows points 10× smaller. Saved scores are divided by 10 once, so badges, bests and
 *  the daily history keep their place. Coins and XP are not scores and stay as they are. */
export const POINT_SCALE_KEY = 'nx_point_scale';
export function migratePointScale(storage: Storage | null = getDefaultStorage()): boolean {
  if (!storage) return false;
  if (safeGetItem(storage, POINT_SCALE_KEY) === '10') return false;
  const keys: string[] = [];
  try { for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k) keys.push(k); } } catch { /* storage blocked */ }
  const down = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n / 10) : n);
  for (const k of keys) {
    const raw = safeGetItem(storage, k);
    if (raw === null) continue;
    if (/^bestScore_\d+$/.test(k) || k === 'nx_best_score' || /^nx_best_[a-z_]+_\d+$/.test(k) || /^nx_daily_played_\d+$/.test(k)) {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) safeSetItem(storage, k, String(Math.round(n / 10)));
    } else if (k === 'nx_recent_games' || k.startsWith('savedSession_')) {
      try {
        const v = JSON.parse(raw);
        if (Array.isArray(v)) safeSetItem(storage, k, JSON.stringify(v.map((g) => (g && typeof g === 'object' ? { ...g, score: down(g.score) } : g))));
        else if (v && typeof v === 'object' && 'score' in v) safeSetItem(storage, k, JSON.stringify({ ...v, score: down(v.score) }));
      } catch { /* not JSON: leave it */ }
    }
  }
  return safeSetItem(storage, POINT_SCALE_KEY, '10');
}

export function migrateEconomyStorage(): void {
  const storage = getDefaultStorage();
  if (!storage || migrationCompleted) return;
  migrationCompleted = true;
  migratePointScale(storage);

  try {
    // 1. Migrate legacy power-up aliases (e.g. nx_powerup_reroll -> nx_powerup_shuffle, nx_powerup_comboBooster -> nx_powerup_combo_boost)
    for (const [legacyId, canonicalId] of Object.entries(POWERUP_KEY_ALIASES)) {
      const legacyKey = `nx_powerup_${legacyId}`;
      const canonicalKey = `nx_powerup_${canonicalId}`;
      const legacyRaw = safeGetItem(storage, legacyKey);
      if (legacyRaw !== null) {
        const legacyVal = parseNonNegativeInt(legacyRaw, 0);
        const existingCanonical = parseNonNegativeInt(
          safeGetItem(storage, canonicalKey),
          DEFAULT_POWERUP_INVENTORY[canonicalId] ?? 0
        );
        if (
          safeSetItem(
            storage,
            canonicalKey,
            Math.min(MAX_POWERUP_COUNT, existingCanonical + legacyVal).toString()
          )
        ) {
          safeRemoveItem(storage, legacyKey);
        }
      }
    }

    // 2. Initialize default currencies if missing or corrupted
    const rawCoins = safeGetItem(storage, 'nx_coins');
    if (rawCoins === null) {
      safeSetItem(storage, 'nx_coins', '500');
    } else {
      safeSetItem(storage, 'nx_coins', parseNonNegativeInt(rawCoins, 500, MAX_CURRENCY).toString());
    }

    const rawGems = safeGetItem(storage, 'nx_gems');
    if (rawGems === null) {
      safeSetItem(storage, 'nx_gems', '50');
    } else {
      safeSetItem(storage, 'nx_gems', parseNonNegativeInt(rawGems, 50, MAX_CURRENCY).toString());
    }

    const rawTickets = safeGetItem(storage, 'nx_tickets');
    if (rawTickets === null) {
      safeSetItem(storage, 'nx_tickets', '5');
    } else {
      safeSetItem(storage, 'nx_tickets', parseNonNegativeInt(rawTickets, 5, MAX_CURRENCY).toString());
    }

    // 3. Synchronize bestScore_6, bestScore_8, bestScore_10 with nx_best_score
    const s6 = parseNonNegativeInt(safeGetItem(storage, 'bestScore_6'), 0);
    const s8 = parseNonNegativeInt(safeGetItem(storage, 'bestScore_8'), 0);
    const s10 = parseNonNegativeInt(safeGetItem(storage, 'bestScore_10'), 0);
    const legacyBest = parseNonNegativeInt(safeGetItem(storage, 'nx_best_score'), 0);
    const maxBest = Math.max(s6, s8, s10, legacyBest);
    if (maxBest > 0) {
      safeSetItem(storage, 'nx_best_score', maxBest.toString());
      // If bestScore_8 was 0 but legacyBest existed, preserve it in bestScore_8
      if (s8 === 0 && s6 === 0 && s10 === 0 && legacyBest > 0) {
        safeSetItem(storage, 'bestScore_8', legacyBest.toString());
      }
    }
  } catch (err) {
    console.warn('Economy storage migration warning:', err);
  }
}

// --- Currency Accessors & Mutators ---

export function getCoins(): number {
  migrateEconomyStorage();
  const storage = getDefaultStorage();
  if (!storage) return 500;
  return parseNonNegativeInt(safeGetItem(storage, 'nx_coins'), 500, MAX_CURRENCY);
}

export function setCoins(amount: number): number {
  migrateEconomyStorage();
  const safe = Math.min(MAX_CURRENCY, Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0)));
  const storage = getDefaultStorage();
  if (storage && safeSetItem(storage, 'nx_coins', safe.toString())) {
    emitEconomyUpdate();
    return safe;
  }
  return getCoins();
}

export function addCoins(delta: number): number {
  if (!Number.isFinite(delta) || delta <= 0) return getCoins();
  return setCoins(getCoins() + Math.floor(delta));
}

export function spendCoins(cost: number): boolean {
  if (!Number.isFinite(cost) || cost < 0) return false;
  const needed = Math.floor(cost);
  const current = getCoins();
  if (current < needed) return false;
  const storage = getDefaultStorage();
  if (!storage || !safeSetItem(storage, 'nx_coins', (current - needed).toString())) {
    return false;
  }
  emitEconomyUpdate();
  return true;
}

export function getGems(): number {
  migrateEconomyStorage();
  const storage = getDefaultStorage();
  if (!storage) return 50;
  return parseNonNegativeInt(safeGetItem(storage, 'nx_gems'), 50, MAX_CURRENCY);
}

export function setGems(amount: number): number {
  migrateEconomyStorage();
  const safe = Math.min(MAX_CURRENCY, Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0)));
  const storage = getDefaultStorage();
  if (storage && safeSetItem(storage, 'nx_gems', safe.toString())) {
    emitEconomyUpdate();
    return safe;
  }
  return getGems();
}

export function addGems(delta: number): number {
  if (!Number.isFinite(delta) || delta <= 0) return getGems();
  return setGems(getGems() + Math.floor(delta));
}

export function spendGems(cost: number): boolean {
  if (!Number.isFinite(cost) || cost < 0) return false;
  const needed = Math.floor(cost);
  const current = getGems();
  if (current < needed) return false;
  const storage = getDefaultStorage();
  if (!storage || !safeSetItem(storage, 'nx_gems', (current - needed).toString())) {
    return false;
  }
  emitEconomyUpdate();
  return true;
}

export function getTickets(): number {
  migrateEconomyStorage();
  const storage = getDefaultStorage();
  if (!storage) return 5;
  return parseNonNegativeInt(safeGetItem(storage, 'nx_tickets'), 5, MAX_CURRENCY);
}

export function setTickets(amount: number): number {
  migrateEconomyStorage();
  const safe = Math.min(MAX_CURRENCY, Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0)));
  const storage = getDefaultStorage();
  if (storage && safeSetItem(storage, 'nx_tickets', safe.toString())) {
    emitEconomyUpdate();
    return safe;
  }
  return getTickets();
}

export function addTickets(delta: number): number {
  if (!Number.isFinite(delta) || delta <= 0) return getTickets();
  return setTickets(getTickets() + Math.floor(delta));
}

export function spendTickets(cost: number): boolean {
  if (!Number.isFinite(cost) || cost < 0) return false;
  const needed = Math.floor(cost);
  const current = getTickets();
  if (current < needed) return false;
  const storage = getDefaultStorage();
  if (!storage || !safeSetItem(storage, 'nx_tickets', (current - needed).toString())) {
    return false;
  }
  emitEconomyUpdate();
  return true;
}

export function getXp(): number {
  migrateEconomyStorage();
  const storage = getDefaultStorage();
  if (!storage) return 0;
  return parseNonNegativeInt(safeGetItem(storage, 'nx_xp'), 0, MAX_CURRENCY);
}

export function getLevel(): number {
  migrateEconomyStorage();
  const storage = getDefaultStorage();
  if (!storage) return 1;
  return Math.max(1, parseNonNegativeInt(safeGetItem(storage, 'nx_level'), 1, 9999));
}

export function addXp(delta: number): { xp: number; level: number } {
  migrateEconomyStorage();
  if (!Number.isFinite(delta) || delta <= 0) {
    return { xp: getXp(), level: getLevel() };
  }
  const newXp = Math.min(MAX_CURRENCY, getXp() + Math.floor(delta));
  const currentLevel = getLevel();
  const calculatedLevel = Math.max(currentLevel, Math.floor(newXp / 2000) + 1);
  const storage = getDefaultStorage();
  if (storage) {
    safeSetItem(storage, 'nx_xp', newXp.toString());
    safeSetItem(storage, 'nx_level', calculatedLevel.toString());
    emitEconomyUpdate();
  }
  return { xp: newXp, level: calculatedLevel };
}

// --- Power-Up Inventory Management ---

export function getPowerUpCount(rawId: string): number {
  migrateEconomyStorage();
  const id = normalizePowerUpId(rawId);
  if (!id) return 0;
  const fallback = DEFAULT_POWERUP_INVENTORY[id] ?? 0;
  const storage = getDefaultStorage();
  if (!storage) return fallback;
  const saved = safeGetItem(storage, `nx_powerup_${id}`);
  if (saved === null) return fallback;
  return parseNonNegativeInt(saved, fallback, MAX_POWERUP_COUNT);
}

export function setPowerUpCount(rawId: string, count: number): number {
  migrateEconomyStorage();
  const id = normalizePowerUpId(rawId);
  if (!id) return 0;
  const safe = Math.min(MAX_POWERUP_COUNT, Math.max(0, Math.floor(Number.isFinite(count) ? count : 0)));
  const storage = getDefaultStorage();
  if (storage && safeSetItem(storage, `nx_powerup_${id}`, safe.toString())) {
    emitEconomyUpdate();
    return safe;
  }
  return getPowerUpCount(rawId);
}

export function addPowerUp(rawId: string, qty: number = 1): number {
  if (!Number.isFinite(qty) || qty <= 0) return getPowerUpCount(rawId);
  const current = getPowerUpCount(rawId);
  return setPowerUpCount(rawId, current + Math.floor(qty));
}

export function consumePowerUp(rawId: string, qty: number = 1): boolean {
  if (!Number.isFinite(qty) || qty <= 0) return false;
  const id = normalizePowerUpId(rawId);
  if (!id) return false;
  const needed = Math.floor(qty);
  const current = getPowerUpCount(id);
  if (current < needed) return false;
  const storage = getDefaultStorage();
  if (!storage || !safeSetItem(storage, `nx_powerup_${id}`, (current - needed).toString())) {
    return false;
  }
  emitEconomyUpdate();
  return true;
}

// --- High Score Management ---

export function getBestScore(gridSize: number = 8): number {
  migrateEconomyStorage();
  const storage = getDefaultStorage();
  if (!storage) return 0;
  return parseNonNegativeInt(safeGetItem(storage, `bestScore_${gridSize}`), 0);
}

export function getOverallBestScore(): number {
  migrateEconomyStorage();
  const storage = getDefaultStorage();
  if (!storage) return 0;
  const s6 = getBestScore(6);
  const s8 = getBestScore(8);
  const s10 = getBestScore(10);
  const globalSaved = parseNonNegativeInt(safeGetItem(storage, 'nx_best_score'), 0);
  return Math.max(s6, s8, s10, globalSaved);
}

export function updateBestScore(gridSize: number, score: number): boolean {
  migrateEconomyStorage();
  const storage = getDefaultStorage();
  if (!storage || !Number.isFinite(score) || score <= 0) return false;
  const cleanScore = Math.floor(score);
  const currentGridBest = getBestScore(gridSize);
  let updated = false;

  if (cleanScore > currentGridBest) {
    if (safeSetItem(storage, `bestScore_${gridSize}`, cleanScore.toString())) {
      updated = true;
    }
  }

  const currentOverall = getOverallBestScore();
  if (cleanScore >= currentOverall) {
    if (safeSetItem(storage, 'nx_best_score', cleanScore.toString())) {
      updated = true;
    }
  }

  if (updated) {
    emitEconomyUpdate();
  }
  return cleanScore > currentGridBest && updated;
}

// --- Best score per mode ---
// Each mode keeps its own record (a 3-minute Blitz, a no-fail Zen run and a ×2 Hardcore game
// can't be compared). The old per-board record (bestScore_<size>) stays as the overall best for
// that board size, and is copied once into Endless, the default mode, when a player first updates.

const canonicalMode = (mode: string): string => (mode === 'campaign' ? 'level' : mode || 'endless');
const modeBestKey = (mode: string, gridSize: number) => `nx_best_${canonicalMode(mode)}_${Math.floor(gridSize)}`;

export function getModeBestScore(
  mode: string,
  gridSize: number = 8,
  storage: Storage | null = getDefaultStorage()
): number {
  if (!storage) return 0;
  const key = modeBestKey(mode, gridSize);
  const saved = safeGetItem(storage, key);
  if (saved !== null) return parseNonNegativeInt(saved, 0);
  const m = canonicalMode(mode);
  if (m === 'endless' || m === 'classic') {
    // One-time migration: the old shared record most likely came from the default mode (Classic)
    const legacy = parseNonNegativeInt(safeGetItem(storage, `bestScore_${Math.floor(gridSize)}`), 0);
    safeSetItem(storage, key, String(legacy));
    return legacy;
  }
  return 0;
}

/** Saves a finished or running score as this mode's best if it beats it. Returns true for a new best. */
export function updateModeBestScore(
  mode: string,
  gridSize: number,
  score: number,
  storage: Storage | null = getDefaultStorage()
): boolean {
  if (!storage || !Number.isFinite(score) || score <= 0) return false;
  getModeBestScore('classic', gridSize, storage); // migrate before the shared record changes
  getModeBestScore('endless', gridSize, storage);
  const clean = Math.floor(score);
  const current = getModeBestScore(mode, gridSize, storage);
  let isNewBest = false;
  if (clean > current && safeSetItem(storage, modeBestKey(mode, gridSize), String(clean))) isNewBest = true;
  // Keep the overall records (any mode) for the profile and leaderboard
  const legacyKey = `bestScore_${Math.floor(gridSize)}`;
  if (clean > parseNonNegativeInt(safeGetItem(storage, legacyKey), 0)) safeSetItem(storage, legacyKey, String(clean));
  if (clean > parseNonNegativeInt(safeGetItem(storage, 'nx_best_score'), 0)) safeSetItem(storage, 'nx_best_score', String(clean));
  if (isNewBest) emitEconomyUpdate();
  return isNewBest;
}

// --- Forge Pass Entitlement ---

export function hasForgePass(
  storage: Storage | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  return safeGetItem(storage, 'nx_forge_pass') === 'true';
}

export function unlockForgePassWithCurrency(
  currency: 'coins' | 'gems',
  storage: Storage | null = getDefaultStorage()
): {
  success: boolean;
  reason?: string;
} {
  if (!storage) return { success: false, reason: 'Storage unavailable' };
  if (hasForgePass(storage)) {
    return { success: false, reason: 'Forge Pass is already unlocked' };
  }

  if (currency === 'coins') {
    const prevCoins = parseNonNegativeInt(safeGetItem(storage, 'nx_coins'), 500, MAX_CURRENCY);
    if (prevCoins < FORGE_PASS_CONFIG.costCoins) {
      return {
        success: false,
        reason: `Insufficient Coins (${FORGE_PASS_CONFIG.costCoins.toLocaleString()} Coins required)`,
      };
    }
    const nextCoins = prevCoins - FORGE_PASS_CONFIG.costCoins;
    if (!safeSetItem(storage, 'nx_coins', nextCoins.toString())) {
      return { success: false, reason: 'Storage quota exceeded' };
    }
    if (!safeSetItem(storage, 'nx_forge_pass', 'true')) {
      safeSetItem(storage, 'nx_coins', prevCoins.toString());
      return { success: false, reason: 'Storage quota exceeded' };
    }
  } else {
    const prevGems = parseNonNegativeInt(safeGetItem(storage, 'nx_gems'), 50, MAX_CURRENCY);
    if (prevGems < FORGE_PASS_CONFIG.costGems) {
      return {
        success: false,
        reason: `Insufficient Gems (${FORGE_PASS_CONFIG.costGems.toLocaleString()} Gems required)`,
      };
    }
    const nextGems = prevGems - FORGE_PASS_CONFIG.costGems;
    if (!safeSetItem(storage, 'nx_gems', nextGems.toString())) {
      return { success: false, reason: 'Storage quota exceeded' };
    }
    if (!safeSetItem(storage, 'nx_forge_pass', 'true')) {
      safeSetItem(storage, 'nx_gems', prevGems.toString());
      return { success: false, reason: 'Storage quota exceeded' };
    }
  }

  emitEconomyUpdate();
  return { success: true };
}

export const migrateStorageOnce = migrateEconomyStorage;

// --- Phase 2: 3-Slot Equipped Power-Up Loadout ---

export const EQUIPPABLE_POWERUPS: readonly CanonicalPowerUpId[] = [
  'hammer',
  'line_blaster',
  'grid_bomb',
  'shuffle',
  'undo',
  'freeze',
  'wild',
  'magnet',
  'combo_boost',
  'golden_rain',
  'clone',
  'reality_reset',
  'dna_surge',
  'phoenix',
] as const;

export const DEFAULT_EQUIPPED_LOADOUT: [CanonicalPowerUpId, CanonicalPowerUpId, CanonicalPowerUpId] = [
  'hammer',
  'undo',
  'shuffle',
];

export function isEquippablePowerUp(id: string): boolean {
  const canonical = normalizePowerUpId(id);
  return (EQUIPPABLE_POWERUPS as readonly string[]).includes(canonical);
}

export function getEquippedLoadout(
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): (CanonicalPowerUpId | null)[] {
  if (!storage) return [...DEFAULT_EQUIPPED_LOADOUT];
  migrateEconomyStorage();

  const raw = safeGetItem(storage, 'nx_equipped_loadout');
  if (!raw) {
    safeSetItem(storage, 'nx_equipped_loadout', JSON.stringify(DEFAULT_EQUIPPED_LOADOUT));
    return [...DEFAULT_EQUIPPED_LOADOUT];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      safeSetItem(storage, 'nx_equipped_loadout', JSON.stringify(DEFAULT_EQUIPPED_LOADOUT));
      return [...DEFAULT_EQUIPPED_LOADOUT];
    }

    const result: (CanonicalPowerUpId | null)[] = [null, null, null];
    const seen = new Set<CanonicalPowerUpId>();

    for (let i = 0; i < 3; i++) {
      const item = parsed[i];
      if (typeof item === 'string' && isEquippablePowerUp(item)) {
        const canonical = normalizePowerUpId(item);
        if (!seen.has(canonical)) {
          result[i] = canonical;
          seen.add(canonical);
        }
      }
    }

    return result;
  } catch {
    safeSetItem(storage, 'nx_equipped_loadout', JSON.stringify(DEFAULT_EQUIPPED_LOADOUT));
    return [...DEFAULT_EQUIPPED_LOADOUT];
  }
}

export function setEquippedLoadout(
  slots: (string | null)[],
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): (CanonicalPowerUpId | null)[] {
  const result: (CanonicalPowerUpId | null)[] = [null, null, null];
  const seen = new Set<CanonicalPowerUpId>();

  if (Array.isArray(slots)) {
    for (let i = 0; i < 3; i++) {
      const item = slots[i];
      if (typeof item === 'string' && isEquippablePowerUp(item)) {
        const canonical = normalizePowerUpId(item);
        if (!seen.has(canonical)) {
          result[i] = canonical;
          seen.add(canonical);
        }
      }
    }
  }

  if (storage && safeSetItem(storage, 'nx_equipped_loadout', JSON.stringify(result))) {
    emitEconomyUpdate();
  }
  return result;
}

export function equipPowerUpToSlot(
  id: string,
  slotIndex: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): {
  success: boolean;
  loadout: (CanonicalPowerUpId | null)[];
  reason?: string;
} {
  const current = getEquippedLoadout(storage);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= 3) {
    return { success: false, loadout: current, reason: 'Invalid loadout slot (must be 0, 1, or 2)' };
  }
  if (!isEquippablePowerUp(id)) {
    return { success: false, loadout: current, reason: 'Passive or unknown power-up cannot be equipped to active slots' };
  }

  const canonical = normalizePowerUpId(id);

  // Validate ownership in storage if storage is present
  if (storage) {
    const rawCount = parseNonNegativeInt(
      safeGetItem(storage, `nx_powerup_${canonical}`),
      DEFAULT_POWERUP_INVENTORY[canonical] ?? 0
    );
    if (rawCount <= 0) {
      return {
        success: false,
        loadout: current,
        reason: 'You must own at least 1 charge of this power-up to equip it',
      };
    }
  }

  const next = [...current];
  const existingIdx = next.indexOf(canonical);

  if (existingIdx !== -1 && existingIdx !== slotIndex) {
    // Swap with target slot to avoid duplicate power-up assignment
    next[existingIdx] = next[slotIndex];
  }
  next[slotIndex] = canonical;

  const saved = setEquippedLoadout(next, storage);
  return { success: true, loadout: saved };
}

export function unequipPowerUpSlot(
  slotIndex: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): (CanonicalPowerUpId | null)[] {
  const current = getEquippedLoadout(storage);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= 3) {
    return current;
  }
  const next = [...current];
  next[slotIndex] = null;
  return setEquippedLoadout(next, storage);
}

// --- Phase 2: Campaign, Puzzle Lab, DNA Lab & Neon Clash Persistence ---

export type DnaMutationId = 'explosive_combos' | 'double_gold' | 'volatile_gravity';

export interface DnaMutationMeta {
  id: DnaMutationId;
  name: string;
  tagline: string;
  description: string;
  scoreMultiplier: number;
  coinMultiplier: number;
}

export const DNA_MUTATIONS: Record<DnaMutationId, DnaMutationMeta> = {
  explosive_combos: {
    id: 'explosive_combos',
    name: 'Explosive combos',
    tagline: 'From a ×2 combo, each clear also removes 2 blocks next to the line. +35% points on clears.',
    description: 'From a ×2 combo, each clear also removes up to 2 blocks next to the cleared line. Clears score 35% more.',
    scoreMultiplier: 1.35,
    coinMultiplier: 1.0,
  },
  double_gold: {
    id: 'double_gold',
    name: 'Double gold',
    tagline: 'Every clear pays coins (at least 10). +25 points for 2 or more lines at once, +15% points on clears.',
    description: 'Every clear pays at least 10 coins, double the usual bonus plus 5 per line. Clearing 2 or more lines at once adds 25 points. Clears score 15% more.',
    scoreMultiplier: 1.15,
    coinMultiplier: 2.0,
  },
  volatile_gravity: {
    id: 'volatile_gravity',
    name: 'Falling blocks',
    tagline: 'When a row clears, every block above falls down. +50% points on clears.',
    description: 'When a row clears, every block falls as far down as it can. Clears score 50% more and pay at least 3 coins per line.',
    scoreMultiplier: 1.5,
    coinMultiplier: 1.25,
  },
};

export function getSelectedDnaMutation(
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): DnaMutationId {
  if (!storage) return 'explosive_combos';
  const raw = safeGetItem(storage, 'nx_dna_mutation');
  if (raw === 'explosive_combos' || raw === 'double_gold' || raw === 'volatile_gravity') {
    return raw;
  }
  return 'explosive_combos';
}

export function setSelectedDnaMutation(
  mutation: DnaMutationId,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): DnaMutationId {
  const valid: DnaMutationId =
    mutation === 'double_gold' || mutation === 'volatile_gravity' ? mutation : 'explosive_combos';
  if (storage && safeSetItem(storage, 'nx_dna_mutation', valid)) {
    emitEconomyUpdate();
  }
  return valid;
}

/** Last campaign stage (400 from 1.3.0). Progress saved with 200 stages carries on as it was. */
export const CAMPAIGN_LAST_STAGE = CAMPAIGN_STAGE_COUNT;

export function getCampaignStage(
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  if (!storage) return 1;
  const stage = parseNonNegativeInt(safeGetItem(storage, 'nx_campaign_stage'), 1, CAMPAIGN_LAST_STAGE);
  return Math.max(1, Math.min(CAMPAIGN_LAST_STAGE, stage));
}

export function setCampaignStage(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  const safeStage = Number.isFinite(stage) ? Math.floor(stage) : 1;
  const clamped = Math.max(1, Math.min(CAMPAIGN_LAST_STAGE, safeStage));
  if (storage && safeSetItem(storage, 'nx_campaign_stage', clamped.toString())) {
    emitEconomyUpdate();
  }
  return clamped;
}

export function isCampaignStageCompleted(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): boolean {
  if (!storage || !Number.isFinite(stage)) return false;
  return safeGetItem(storage, `nx_campaign_completed_${Math.floor(stage)}`) === 'true';
}

export function completeCampaignStage(
  stage: number,
  rewardCoins: number = 150,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): { firstClear: boolean; nextStage: number; coinsAwarded: number } {
  const safeStageNum = Number.isFinite(stage) ? Math.floor(stage) : 1;
  const cleanStage = Math.max(1, Math.min(CAMPAIGN_LAST_STAGE, safeStageNum));
  const alreadyCompleted = isCampaignStageCompleted(cleanStage, storage);
  const currentMax = getCampaignStage(storage);
  const nextStage = Math.min(CAMPAIGN_LAST_STAGE, Math.max(currentMax, cleanStage + 1));

  let coinsAwarded = 0;
  const safeReward = Number.isFinite(rewardCoins) && rewardCoins > 0 ? Math.floor(rewardCoins) : 0;
  if (storage) {
    const markerWrote = safeSetItem(storage, `nx_campaign_completed_${cleanStage}`, 'true');
    safeSetItem(storage, 'nx_campaign_stage', nextStage.toString());
    if (!alreadyCompleted && safeReward > 0 && markerWrote) {
      const currentCoins = parseNonNegativeInt(safeGetItem(storage, 'nx_coins'), 500, MAX_CURRENCY);
      const nextCoins = Math.min(MAX_CURRENCY, currentCoins + safeReward);
      if (safeSetItem(storage, 'nx_coins', nextCoins.toString())) {
        coinsAwarded = safeReward;
      } else {
        safeRemoveItem(storage, `nx_campaign_completed_${cleanStage}`);
      }
    }
    // Cleared: the losses in a row start again from 0 (no easier version next time).
    // Removed after the coin write so a failed write rolls back in the same order as before.
    safeRemoveItem(storage, `nx_campaign_losses_${cleanStage}`);
    emitEconomyUpdate();
  }

  return { firstClear: !alreadyCompleted && coinsAwarded > 0 ? true : !alreadyCompleted, nextStage, coinsAwarded };
}

/** Best stars (0 to 3) earned on a campaign stage. */
export function getCampaignStars(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  if (!storage || !Number.isFinite(stage)) return 0;
  return parseNonNegativeInt(safeGetItem(storage, `nx_campaign_stars_${Math.floor(stage)}`), 0, 3);
}

/** Keep the best stars for a stage. Returns the stars now saved. */
export function recordCampaignStars(
  stage: number,
  stars: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  const prev = getCampaignStars(stage, storage);
  const clean = Math.max(0, Math.min(3, Math.floor(Number.isFinite(stars) ? stars : 0)));
  const next = Math.max(prev, clean);
  if (storage && next > prev && safeSetItem(storage, `nx_campaign_stars_${Math.floor(stage)}`, String(next))) {
    emitEconomyUpdate();
  }
  return next;
}

/** Stars across all stages, or across one world's 10 stages when `world` is given. */
export function getCampaignStarTotal(
  world?: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  const from = world ? (world - 1) * 10 + 1 : 1;
  const to = world ? from + 9 : CAMPAIGN_LAST_STAGE;
  let sum = 0;
  for (let s = from; s <= to; s++) sum += getCampaignStars(s, storage);
  return sum;
}

/** Losses in a row on a stage (reset when it is cleared). After 3 the game builds an easier version. */
export function getCampaignLosses(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  if (!storage || !Number.isFinite(stage)) return 0;
  return parseNonNegativeInt(safeGetItem(storage, `nx_campaign_losses_${Math.floor(stage)}`), 0, 999);
}

export function recordCampaignLoss(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  const next = Math.min(999, getCampaignLosses(stage, storage) + 1);
  if (storage && Number.isFinite(stage)) safeSetItem(storage, `nx_campaign_losses_${Math.floor(stage)}`, String(next));
  return next;
}

export function clearCampaignLosses(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): void {
  if (storage && Number.isFinite(stage)) safeRemoveItem(storage, `nx_campaign_losses_${Math.floor(stage)}`);
}

/** Failed tries on a puzzle (reset when it is solved). After 2 the game shows where the first piece goes. */
export function getPuzzleFails(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  if (!storage || !Number.isFinite(stage)) return 0;
  return parseNonNegativeInt(safeGetItem(storage, `nx_puzzle_fails_${Math.floor(stage)}`), 0, 999);
}

export function recordPuzzleFail(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  const next = Math.min(999, getPuzzleFails(stage, storage) + 1);
  if (storage && Number.isFinite(stage)) safeSetItem(storage, `nx_puzzle_fails_${Math.floor(stage)}`, String(next));
  return next;
}

export function clearPuzzleFails(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): void {
  if (storage && Number.isFinite(stage)) safeRemoveItem(storage, `nx_puzzle_fails_${Math.floor(stage)}`);
}

export function getPuzzleStage(
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  if (!storage) return 1;
  const stage = parseNonNegativeInt(safeGetItem(storage, 'nx_puzzle_stage'), 1, PUZZLE_COUNT);
  return Math.max(1, Math.min(PUZZLE_COUNT, stage));
}

export function setPuzzleStage(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  const safeStage = Number.isFinite(stage) ? Math.floor(stage) : 1;
  const clamped = Math.max(1, Math.min(PUZZLE_COUNT, safeStage));
  if (storage && safeSetItem(storage, 'nx_puzzle_stage', clamped.toString())) {
    emitEconomyUpdate();
  }
  return clamped;
}

export function isPuzzleStageCompleted(
  stage: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): boolean {
  if (!storage || !Number.isFinite(stage)) return false;
  return safeGetItem(storage, `nx_puzzle_solved_${Math.floor(stage)}`) === 'true';
}

export function completePuzzleStage(
  stage: number,
  rewardCoins: number = 120,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): { firstSolve: boolean; nextStage: number; coinsAwarded: number } {
  const safeStageNum = Number.isFinite(stage) ? Math.floor(stage) : 1;
  const cleanStage = Math.max(1, Math.min(PUZZLE_COUNT, safeStageNum));
  const alreadySolved = isPuzzleStageCompleted(cleanStage, storage);
  const currentMax = getPuzzleStage(storage);
  const nextStage = cleanStage < PUZZLE_COUNT ? Math.max(currentMax, cleanStage + 1) : currentMax;

  let coinsAwarded = 0;
  const safeReward = Number.isFinite(rewardCoins) && rewardCoins > 0 ? Math.floor(rewardCoins) : 0;
  if (storage) {
    const markerWrote = safeSetItem(storage, `nx_puzzle_solved_${cleanStage}`, 'true');
    safeSetItem(storage, 'nx_puzzle_stage', nextStage.toString());
    if (!alreadySolved && safeReward > 0 && markerWrote) {
      const currentCoins = parseNonNegativeInt(safeGetItem(storage, 'nx_coins'), 500, MAX_CURRENCY);
      const nextCoins = Math.min(MAX_CURRENCY, currentCoins + safeReward);
      if (safeSetItem(storage, 'nx_coins', nextCoins.toString())) {
        coinsAwarded = safeReward;
      } else {
        safeRemoveItem(storage, `nx_puzzle_solved_${cleanStage}`);
      }
    }
    // Solved: failed tries start again from 0 (no hint next time)
    safeRemoveItem(storage, `nx_puzzle_fails_${cleanStage}`);
    emitEconomyUpdate();
  }

  return { firstSolve: !alreadySolved, nextStage, coinsAwarded };
}

export const MAX_EVENT_TOKENS_PER_MATCH = 50;

export function getEventTokens(
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  if (!storage) return 0;
  return parseNonNegativeInt(safeGetItem(storage, 'nx_event_tokens'), 0, 999_999);
}

export function setEventTokens(
  amount: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  const safe = Math.min(999_999, Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0)));
  if (storage && safeSetItem(storage, 'nx_event_tokens', safe.toString())) {
    emitEconomyUpdate();
    return safe;
  }
  return getEventTokens(storage);
}

export function addEventTokens(
  delta: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): number {
  if (!storage || !Number.isFinite(delta) || delta <= 0) return getEventTokens(storage);
  const current = getEventTokens(storage);
  const next = Math.min(999_999, current + Math.floor(delta));
  if (safeSetItem(storage, 'nx_event_tokens', next.toString())) {
    emitEconomyUpdate();
    return next;
  }
  return current;
}

// --- Phase 3: Event-Driven State Subscriptions ---

export function subscribeToEconomyUpdates(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  const handleCustom = () => listener();
  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith('nx_') || e.key.startsWith('bestScore_')) {
      listener();
    }
  };
  window.addEventListener('nx_economy_updated', handleCustom);
  window.addEventListener('currency_updated', handleCustom);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener('nx_economy_updated', handleCustom);
    window.removeEventListener('currency_updated', handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function getEffectiveShopPrice(basePrice: number): number {
  if (!Number.isFinite(basePrice) || basePrice <= 0) return 0;
  return Math.max(1, Math.floor(basePrice));
}

export function spendEventTokens(
  cost: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): boolean {
  if (!storage || !Number.isFinite(cost) || cost < 0) return false;
  const needed = Math.floor(cost);
  const current = getEventTokens(storage);
  if (current < needed) return false;
  if (safeSetItem(storage, 'nx_event_tokens', (current - needed).toString())) {
    emitEconomyUpdate();
    return true;
  }
  return false;
}

export interface DailyLoginClaimResult {
  claimed: boolean;
  reason?: string;
  nextDay: number;
}

/**
 * Validates and commits a daily login reward claim with claim-marker-first ordering
 * and best-effort rollback so rapid clicks or storage write failures cannot duplicate currency.
 */
export const STREAK_GRACE_MS = 48 * 60 * 60 * 1000;

export interface DailyStreakState {
  /** The streak day the next claim counts as (1 = first day). */
  day: number;
  claimedToday: boolean;
  /** True when a previous streak lapsed (more than 48 hours since the last claim). */
  lapsed: boolean;
}

export function getDailyStreakState(
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): DailyStreakState {
  if (!storage) return { day: 1, claimedToday: false, lapsed: false };
  const stored = parseInt(safeGetItem(storage, 'nx_daily_streak') || '1', 10);
  const day = Number.isFinite(stored) && stored >= 1 ? stored : 1;
  const lastClaim = parseInt(safeGetItem(storage, 'nx_last_claim_date') || '', 10);
  if (!Number.isFinite(lastClaim)) return { day, claimedToday: false, lapsed: false };
  const claimedToday = new Date(lastClaim).toDateString() === new Date().toDateString();
  const lapsed = !claimedToday && Date.now() - lastClaim > STREAK_GRACE_MS;
  return { day: lapsed ? 1 : day, claimedToday, lapsed };
}

export function claimDailyLoginReward(
  currentDay: number,
  rewardType: string,
  amount: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): DailyLoginClaimResult {
  const safeDay = Math.max(1, Math.floor(Number.isFinite(currentDay) ? currentDay : 1));
  if (!storage) {
    return { claimed: false, reason: 'Storage unavailable', nextDay: safeDay };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { claimed: false, reason: 'Invalid reward amount', nextDay: safeDay };
  }

  const lastClaim = safeGetItem(storage, 'nx_last_claim_date');
  const todayStr = new Date().toDateString();
  if (lastClaim) {
    const parsedTime = parseInt(lastClaim, 10);
    if (Number.isFinite(parsedTime) && new Date(parsedTime).toDateString() === todayStr) {
      return { claimed: false, reason: 'Already claimed today', nextDay: safeDay };
    }
  }

  // Streak rule: claim again within 48 hours to keep it, otherwise it starts again at day 1
  let streakDay = safeDay;
  if (lastClaim) {
    const parsedTime = parseInt(lastClaim, 10);
    if (Number.isFinite(parsedTime) && Date.now() - parsedTime > STREAK_GRACE_MS) streakDay = 1;
  }
  const nextDay = streakDay + 1;
  const safeAmount = Math.floor(amount);
  const isCoins = typeof rewardType === 'string' && rewardType.includes('coins');
  const targetKey = isCoins ? 'nx_coins' : 'nx_gems';
  const prevBalance = isCoins
    ? parseNonNegativeInt(safeGetItem(storage, 'nx_coins'), 500, MAX_CURRENCY)
    : parseNonNegativeInt(safeGetItem(storage, 'nx_gems'), 50, MAX_CURRENCY);
  const nextBalance = Math.min(MAX_CURRENCY, prevBalance + (isCoins ? safeAmount : Math.max(1, safeAmount)));

  if (!safeSetItem(storage, 'nx_last_claim_date', Date.now().toString())) {
    return { claimed: false, reason: 'Storage quota exceeded', nextDay: safeDay };
  }
  if (!safeSetItem(storage, targetKey, nextBalance.toString())) {
    if (lastClaim !== null) {
      safeSetItem(storage, 'nx_last_claim_date', lastClaim);
    } else {
      safeRemoveItem(storage, 'nx_last_claim_date');
    }
    return { claimed: false, reason: 'Storage quota exceeded', nextDay: safeDay };
  }
  safeSetItem(storage, 'nx_daily_streak', nextDay.toString());
  emitEconomyUpdate();
  return { claimed: true, nextDay };
}

/**
 * Idempotently claims a one-time or scoped mission/achievement reward by unique claim key.
 */
export function claimIdempotentReward(
  claimKey: string,
  rewardCurrency: 'coins' | 'gems' | 'tickets' | 'event_tokens' | 'xp',
  amount: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null
): { claimed: boolean; reason?: string; awarded: number } {
  if (!storage) {
    return { claimed: false, reason: 'Storage unavailable', awarded: 0 };
  }
  if (typeof claimKey !== 'string' || claimKey.trim() === '') {
    return { claimed: false, reason: 'Invalid claim key', awarded: 0 };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { claimed: false, reason: 'Invalid reward amount', awarded: 0 };
  }
  const normalizedKey = `nx_claimed_reward_${claimKey.trim()}`;
  if (safeGetItem(storage, normalizedKey) === 'true') {
    return { claimed: false, reason: 'Reward already claimed', awarded: 0 };
  }

  const cleanAmount = Math.floor(amount);
  let targetKey = 'nx_coins';
  let prevVal = 500;
  let nextVal = 500;

  if (rewardCurrency === 'coins') {
    targetKey = 'nx_coins';
    prevVal = parseNonNegativeInt(safeGetItem(storage, 'nx_coins'), 500, MAX_CURRENCY);
    nextVal = Math.min(MAX_CURRENCY, prevVal + cleanAmount);
  } else if (rewardCurrency === 'gems') {
    targetKey = 'nx_gems';
    prevVal = parseNonNegativeInt(safeGetItem(storage, 'nx_gems'), 50, MAX_CURRENCY);
    nextVal = Math.min(MAX_CURRENCY, prevVal + cleanAmount);
  } else if (rewardCurrency === 'tickets') {
    targetKey = 'nx_tickets';
    prevVal = parseNonNegativeInt(safeGetItem(storage, 'nx_tickets'), 5, MAX_CURRENCY);
    nextVal = Math.min(MAX_CURRENCY, prevVal + cleanAmount);
  } else if (rewardCurrency === 'event_tokens') {
    targetKey = 'nx_event_tokens';
    prevVal = parseNonNegativeInt(safeGetItem(storage, 'nx_event_tokens'), 0, 999_999);
    nextVal = Math.min(999_999, prevVal + cleanAmount);
  } else if (rewardCurrency === 'xp') {
    targetKey = 'nx_xp';
    prevVal = parseNonNegativeInt(safeGetItem(storage, 'nx_xp'), 0, MAX_CURRENCY);
    nextVal = Math.min(MAX_CURRENCY, prevVal + cleanAmount);
  }

  if (!safeSetItem(storage, normalizedKey, 'true')) {
    return { claimed: false, reason: 'Storage quota exceeded', awarded: 0 };
  }
  if (!safeSetItem(storage, targetKey, nextVal.toString())) {
    safeRemoveItem(storage, normalizedKey);
    return { claimed: false, reason: 'Storage quota exceeded', awarded: 0 };
  }
  if (rewardCurrency === 'xp') {
    const curLevel = Math.max(1, parseNonNegativeInt(safeGetItem(storage, 'nx_level'), 1, 9999));
    const calcLevel = Math.max(curLevel, Math.floor(nextVal / 2000) + 1);
    safeSetItem(storage, 'nx_level', calcLevel.toString());
  }

  emitEconomyUpdate();
  return { claimed: true, awarded: cleanAmount };
}

/** Daily challenge: one try per UTC day. The try is used by the first piece placed, so leaving
 * mid-game does not give a second try. */
export function hasUsedDailyTry(seed: number, storage: Storage | null = hasLocalStorage() ? localStorage : null): boolean {
  if (!storage) return false;
  return safeGetItem(storage, `nx_daily_played_${seed}`) !== null || safeGetItem(storage, `nx_daily_started_${seed}`) !== null;
}
export function markDailyTryStarted(seed: number, storage: Storage | null = hasLocalStorage() ? localStorage : null): void {
  if (storage) safeSetItem(storage, `nx_daily_started_${seed}`, '1');
}

/** The daily seed (YYYYMMDD, UTC) of the day `back` days before `now`. */
export function dailySeedDaysAgo(back: number, now: number = Date.now()): number {
  const d = new Date(now - back * 86_400_000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

/** The score of a finished daily challenge, or null if that day was not played to the end. */
export function getDailyScore(seed: number, storage: Storage | null = hasLocalStorage() ? localStorage : null): number | null {
  const raw = safeGetItem(storage, `nx_daily_played_${seed}`);
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

/** The last 7 days of daily scores, oldest first, today last (null = not played). */
export function getRecentDailyScores(now: number = Date.now(), storage: Storage | null = hasLocalStorage() ? localStorage : null): { seed: number; day: string; score: number | null }[] {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return Array.from({ length: 7 }, (_, i) => {
    const back = 6 - i;
    const seed = dailySeedDaysAgo(back, now);
    return { seed, day: back === 0 ? 'Today' : days[new Date(now - back * 86_400_000).getUTCDay()], score: getDailyScore(seed, storage) };
  });
}

/** Days in a row the daily challenge was played to the end, counting back from yesterday. */
export function getDailyPlayStreak(now: number = Date.now(), storage: Storage | null = hasLocalStorage() ? localStorage : null): number {
  let n = 0;
  while (n < 366 && getDailyScore(dailySeedDaysAgo(n + 1, now), storage) !== null) n++;
  return n;
}

/** True once when the game opens a day or more after it was last opened (never on the first
 *  open); remembers this open. */
export function shouldWelcomeBack(now: number = Date.now(), storage: Storage | null = hasLocalStorage() ? localStorage : null): boolean {
  if (!storage) return false;
  const last = Number(safeGetItem(storage, 'nx_last_open'));
  safeSetItem(storage, 'nx_last_open', String(now));
  return Number.isFinite(last) && last > 0 && now - last >= 86_400_000;
}

/** Stars a world needs (of its 30) to open its star chest: 2 stars on every stage. */
export const CHEST_STARS = 20;
/** Stars a world needs to open its gold chest: 3 stars on every stage. */
export const GOLD_CHEST_STARS = 30;
/** The tool in each world's star chest, in turn. */
export const CHEST_TOOLS = ['hammer', 'line_blaster', 'shuffle', 'undo'] as const;

/** A world has two chests: the star chest (20 stars) and the gold chest (30 stars). */
export type ChestKind = 'star' | 'gold';
export type ChestReward = { coins: number; tool?: (typeof CHEST_TOOLS)[number]; gems?: number };

export const chestStarsFor = (kind: ChestKind) => (kind === 'gold' ? GOLD_CHEST_STARS : CHEST_STARS);
const chestKey = (world: number, kind: ChestKind) => `nx_campaign_${kind === 'gold' ? 'gold_chest' : 'chest'}_${Math.floor(world)}`;

/**
 * What a world's chest holds. Star chest: coins that grow with the world and one tool.
 * Gold chest: twice as many coins plus 20, and 5 gems.
 */
export function worldChestReward(world: number, kind: ChestKind = 'star'): ChestReward {
  const w = Math.max(1, Math.floor(Number.isFinite(world) ? world : 1));
  if (kind === 'gold') return { coins: 420 + 40 * w, gems: 5 };
  return { coins: 200 + 20 * w, tool: CHEST_TOOLS[(w - 1) % CHEST_TOOLS.length] };
}

export function isWorldChestOpened(
  world: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null,
  kind: ChestKind = 'star'
): boolean {
  if (!storage || !Number.isFinite(world)) return false;
  return safeGetItem(storage, chestKey(world, kind)) === 'true';
}

/**
 * Open a world's chest once the world has its stars: pays what it holds and remembers it.
 * Returns what it gave, or null (not enough stars, already open, or nothing could be saved).
 */
export function openWorldChest(
  world: number,
  storage: Storage | null = hasLocalStorage() ? localStorage : null,
  kind: ChestKind = 'star'
): ChestReward | null {
  if (!storage || !Number.isFinite(world)) return null;
  const w = Math.floor(world);
  if (isWorldChestOpened(w, storage, kind) || getCampaignStarTotal(w, storage) < chestStarsFor(kind)) return null;
  if (!safeSetItem(storage, chestKey(w, kind), 'true')) return null;
  const reward = worldChestReward(w, kind);
  const coins = parseNonNegativeInt(safeGetItem(storage, 'nx_coins'), 500, MAX_CURRENCY);
  safeSetItem(storage, 'nx_coins', Math.min(MAX_CURRENCY, coins + reward.coins).toString());
  if (reward.tool) {
    const toolKey = `nx_powerup_${reward.tool}`;
    const saved = safeGetItem(storage, toolKey);
    const have = saved === null ? (DEFAULT_POWERUP_INVENTORY[reward.tool] ?? 0) : parseNonNegativeInt(saved, 0, MAX_POWERUP_COUNT);
    safeSetItem(storage, toolKey, Math.min(MAX_POWERUP_COUNT, have + 1).toString());
  }
  if (reward.gems) {
    const gems = parseNonNegativeInt(safeGetItem(storage, 'nx_gems'), 50, MAX_CURRENCY);
    safeSetItem(storage, 'nx_gems', Math.min(MAX_CURRENCY, gems + reward.gems).toString());
  }
  emitEconomyUpdate();
  return reward;
}
