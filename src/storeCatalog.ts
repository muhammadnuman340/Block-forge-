// Store items that are sold for currency earned in play. Every item here grants something the
// game really uses: coins, tickets for the weekly tournament, or power-ups that exist in
// GameEngine.applyPowerUp. Nothing is sold that only takes currency away.

import {
  addCoins,
  addPowerUp,
  addTickets,
  getCoins,
  getEventTokens,
  spendCoins,
  spendEventTokens,
} from './EconomyManager';

export type Grant =
  | { kind: 'coins'; amount: number }
  | { kind: 'tickets'; amount: number }
  | { kind: 'powerup'; id: string; amount: number };

export interface StoreItem {
  id: string;
  name: string;
  /** One line saying exactly what the player gets. */
  gives: string;
  price: number;
  grants: Grant[];
}

function applyGrants(grants: Grant[]): void {
  for (const g of grants) {
    if (g.kind === 'coins') addCoins(g.amount);
    else if (g.kind === 'tickets') addTickets(g.amount);
    else addPowerUp(g.id, g.amount);
  }
}

// --- Power-ups for coins ---------------------------------------------------------------

export const POWER_UP_PACKS: StoreItem[] = [
  // Packs cost 10% less than buying the same power-ups one by one on the Power-ups screen.
  { id: 'p1', name: 'Hammers', gives: '5 hammers. Each removes one block you tap.', price: 450, grants: [{ kind: 'powerup', id: 'hammer', amount: 5 }] },
  { id: 'p2', name: 'Shuffles', gives: '10 shuffles. Each swaps your pieces for 3 new ones.', price: 810, grants: [{ kind: 'powerup', id: 'shuffle', amount: 10 }] },
  { id: 'p3', name: 'Combo boosts', gives: '3 combo boosts. Score ×2 for 3 moves and combo +2.', price: 430, grants: [{ kind: 'powerup', id: 'combo_boost', amount: 3 }] },
  { id: 'p4', name: 'Clones', gives: '3 clones. Each copies your smallest piece over your biggest.', price: 540, grants: [{ kind: 'powerup', id: 'clone', amount: 3 }] },
  { id: 'p5', name: 'Tournament tickets', gives: '5 tickets. One ticket enters the weekly tournament.', price: 1000, grants: [{ kind: 'tickets', amount: 5 }] },
];

// --- Event tokens ---------------------------------------------------------------------
// Tokens come from Token hunt (5 per marked square, at most 50 per game), so prices are set at
// one to two good games each.

export const TOKEN_SHOP: StoreItem[] = [
  { id: 'e_ticket', name: 'Tournament ticket', gives: '1 ticket for the weekly tournament.', price: 30, grants: [{ kind: 'tickets', amount: 1 }] },
  { id: 'e_hammers', name: 'Hammers', gives: '3 hammers. Each removes one block you tap.', price: 40, grants: [{ kind: 'powerup', id: 'hammer', amount: 3 }] },
  { id: 'e_shuffles', name: 'Shuffles', gives: '3 shuffles. Each swaps your pieces for 3 new ones.', price: 40, grants: [{ kind: 'powerup', id: 'shuffle', amount: 3 }] },
  { id: 'e_coins', name: 'Coins', gives: '250 coins.', price: 50, grants: [{ kind: 'coins', amount: 250 }] },
  { id: 'e_phoenix', name: 'Phoenix save', gives: '1 phoenix. Clears the middle of the board once when no piece fits.', price: 100, grants: [{ kind: 'powerup', id: 'phoenix', amount: 1 }] },
];

export type BuyResult = { ok: true } | { ok: false; reason: string };

export function buyWithCoins(item: StoreItem): BuyResult {
  if (!spendCoins(item.price)) {
    return { ok: false, reason: `You need ${item.price.toLocaleString()} coins. You have ${getCoins().toLocaleString()}.` };
  }
  applyGrants(item.grants);
  return { ok: true };
}

export function buyWithTokens(item: StoreItem): BuyResult {
  if (!TOKEN_SHOP.some(t => t.id === item.id)) return { ok: false, reason: 'Not a token item.' };
  if (!spendEventTokens(item.price)) {
    return { ok: false, reason: `You need ${item.price} tokens. You have ${getEventTokens()}. Earn them in Token hunt.` };
  }
  applyGrants(item.grants);
  return { ok: true };
}

// --- Daily: one free box per UTC day ------------------------------------------------

export function utcDayKey(now: number = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function dayNumber(now: number): number {
  return Math.floor(now / 86_400_000);
}

export const FREE_BOX: StoreItem = {
  id: 'd1',
  name: 'Free daily box',
  gives: '150 coins and 1 hammer.',
  price: 0,
  grants: [{ kind: 'coins', amount: 150 }, { kind: 'powerup', id: 'hammer', amount: 1 }],
};

const freeKey = (now: number) => `nx_free_flashbox_${utcDayKey(now)}`;

function read(key: string): boolean {
  try { return localStorage.getItem(key) === 'true'; } catch { return false; }
}
function mark(key: string): boolean {
  try { localStorage.setItem(key, 'true'); return true; } catch { return false; }
}

export const isFreeBoxClaimed = (now: number = Date.now()) => read(freeKey(now));

export function claimFreeBox(now: number = Date.now()): BuyResult {
  if (isFreeBoxClaimed(now)) return { ok: false, reason: 'Already claimed today. A new box arrives at 00:00 UTC.' };
  if (!mark(freeKey(now))) return { ok: false, reason: 'Could not save on this device.' };
  applyGrants(FREE_BOX.grants);
  return { ok: true };
}

// --- Weekly shelf: restocks every Monday 00:00 UTC --------------------------------------
// Three bundles a week, the same three for everyone, each about 30% under buying the same
// power-ups one by one (POWERUP_COIN_COST in PowerUpsSystem; a test checks every discount).
// One of each per week. Plus one theme of the week at 30% off (see PremiumShop).

/** Week number with weeks starting on Monday 00:00 UTC (1 Jan 1970 was a Thursday). */
export function weekNumber(now: number = Date.now()): number {
  return Math.floor((dayNumber(now) + 3) / 7);
}

/** True until the player opens this week's shelf (drives the "New stock" mark on Home). */
export function isWeeklyStockNew(now: number = Date.now()): boolean {
  try { return localStorage.getItem('nx_weekly_seen') !== String(weekNumber(now)); } catch { return false; }
}

export function markWeeklyStockSeen(now: number = Date.now()): void {
  try { localStorage.setItem('nx_weekly_seen', String(weekNumber(now))); } catch { /* storage off */ }
}

export interface WeeklyBundle extends StoreItem {
  /** What the same items cost bought one at a time, for the struck-through price. */
  normalPrice: number;
}

export const WEEKLY_POOL: WeeklyBundle[] = [
  { id: 'w_starter', name: 'Starter crate', gives: '3 hammers and 4 shuffles.', normalPrice: 660, price: 460, grants: [{ kind: 'powerup', id: 'hammer', amount: 3 }, { kind: 'powerup', id: 'shuffle', amount: 4 }] },
  { id: 'w_blast', name: 'Blast kit', gives: '2 line blasters and 1 board bomb.', normalPrice: 620, price: 430, grants: [{ kind: 'powerup', id: 'line_blaster', amount: 2 }, { kind: 'powerup', id: 'grid_bomb', amount: 1 }] },
  { id: 'w_combo', name: 'Combo week', gives: '4 combo boosts. Score ×2 for 3 moves and combo +2.', normalPrice: 640, price: 450, grants: [{ kind: 'powerup', id: 'combo_boost', amount: 4 }] },
  { id: 'w_freeze', name: 'Time pack', gives: '3 freezes. Each stops the clock in Blitz.', normalPrice: 540, price: 380, grants: [{ kind: 'powerup', id: 'freeze', amount: 3 }] },
  { id: 'w_builder', name: 'Builder kit', gives: '2 magnets and 2 wild pieces.', normalPrice: 760, price: 530, grants: [{ kind: 'powerup', id: 'magnet', amount: 2 }, { kind: 'powerup', id: 'wild', amount: 2 }] },
  { id: 'w_phoenix', name: 'Second chances', gives: '2 phoenix saves. Each clears the middle once when no piece fits.', normalPrice: 800, price: 560, grants: [{ kind: 'powerup', id: 'phoenix', amount: 2 }] },
  { id: 'w_gold', name: 'Gold rush', gives: '2 golden rains.', normalPrice: 700, price: 490, grants: [{ kind: 'powerup', id: 'golden_rain', amount: 2 }] },
  { id: 'w_clone', name: 'Clone pack', gives: '3 clones. Each copies your smallest piece over your biggest.', normalPrice: 600, price: 420, grants: [{ kind: 'powerup', id: 'clone', amount: 3 }] },
  { id: 'w_tickets', name: 'Tournament week', gives: '4 tickets for the weekly tournament.', normalPrice: 800, price: 560, grants: [{ kind: 'tickets', amount: 4 }] },
];

/**
 * This week's three bundles, the same on every device. Week w takes pool slots 4w, 4w+1 and
 * 4w+2 (mod 9): consecutive weeks never share a bundle, and the trios change over a 9-week cycle.
 */
export function getWeeklyShelf(now: number = Date.now()): WeeklyBundle[] {
  const n = WEEKLY_POOL.length;
  const start = ((weekNumber(now) * 4) % n + n) % n;
  return [0, 1, 2].map(k => WEEKLY_POOL[(start + k) % n]);
}

/** Pick for the theme of the week from a list of theme ids (the shop passes the paid ones). */
export function pickWeeklyTheme<T extends { id: string }>(themes: readonly T[], now: number = Date.now()): T | null {
  if (themes.length === 0) return null;
  return themes[weekNumber(now) % themes.length];
}

export const WEEKLY_THEME_DISCOUNT = 0.3;

const weeklyKey = (id: string, now: number) => `nx_weekly_${weekNumber(now)}_${id}`;
export const isWeeklyBought = (id: string, now: number = Date.now()) => read(weeklyKey(id, now));

export function buyWeeklyBundle(id: string, now: number = Date.now()): BuyResult {
  const item = getWeeklyShelf(now).find(b => b.id === id);
  if (!item) return { ok: false, reason: 'Not on the shelf this week.' };
  if (isWeeklyBought(id, now)) return { ok: false, reason: 'Bought this week. New stock arrives Monday 00:00 UTC.' };
  if (!spendCoins(item.price)) {
    return { ok: false, reason: `You need ${item.price.toLocaleString()} coins. You have ${getCoins().toLocaleString()}.` };
  }
  mark(weeklyKey(id, now));
  applyGrants(item.grants);
  return { ok: true };
}
