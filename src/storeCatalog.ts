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

// --- Daily: one free box and one half-price deal per UTC day ---------------------------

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

/** Today's deal: one of the power-up packs at half its normal price, rotating each UTC day. */
export function getDailyDeal(now: number = Date.now()): StoreItem & { normalPrice: number } {
  const base = POWER_UP_PACKS[dayNumber(now) % POWER_UP_PACKS.length];
  return { ...base, id: `deal_${base.id}`, normalPrice: base.price, price: Math.floor(base.price / 2) };
}

const freeKey = (now: number) => `nx_free_flashbox_${utcDayKey(now)}`;
const dealKey = (now: number) => `nx_daily_deal_${utcDayKey(now)}`;

function read(key: string): boolean {
  try { return localStorage.getItem(key) === 'true'; } catch { return false; }
}
function mark(key: string): boolean {
  try { localStorage.setItem(key, 'true'); return true; } catch { return false; }
}

export const isFreeBoxClaimed = (now: number = Date.now()) => read(freeKey(now));
export const isDailyDealBought = (now: number = Date.now()) => read(dealKey(now));

export function claimFreeBox(now: number = Date.now()): BuyResult {
  if (isFreeBoxClaimed(now)) return { ok: false, reason: 'Already claimed today. A new box arrives at 00:00 UTC.' };
  if (!mark(freeKey(now))) return { ok: false, reason: 'Could not save on this device.' };
  applyGrants(FREE_BOX.grants);
  return { ok: true };
}

export function buyDailyDeal(now: number = Date.now()): BuyResult {
  if (isDailyDealBought(now)) return { ok: false, reason: 'Bought today. A new deal arrives at 00:00 UTC.' };
  const deal = getDailyDeal(now);
  if (!spendCoins(deal.price)) {
    return { ok: false, reason: `You need ${deal.price.toLocaleString()} coins. You have ${getCoins().toLocaleString()}.` };
  }
  mark(dealKey(now));
  applyGrants(deal.grants);
  return { ok: true };
}
