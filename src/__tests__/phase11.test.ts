import test from 'node:test';
import assert from 'node:assert/strict';
import { claimDailyLoginReward, getDailyStreakState, STREAK_GRACE_MS } from '../EconomyManager';
import { createCampaignStageConfig } from '../GameEngine';
import { getLifetimeStats, recordFinishedGame, formatPlayTime } from '../lifetimeStats';
import { getPlayerName, setPlayerName, playerInitials, DEFAULT_PLAYER_NAME, PLAYER_NAME_MAX } from '../playerName';
import { campaignTargetScore } from '../game/CampaignMap';
import { REAL_MONEY_STORE_ENABLED } from '../PremiumShop';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  key(i: number) { return Array.from(this.map.keys())[i] ?? null; }
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) { this.map.set(k, String(v)); }
  removeItem(k: string) { this.map.delete(k); }
}

test('Phase 11: daily streak state follows real claims and the 48-hour rule', () => {
  const store = new MemoryStorage();
  assert.deepEqual(getDailyStreakState(store), { day: 1, claimedToday: false, lapsed: false });

  assert.equal(claimDailyLoginReward(1, 'coins', 500, store).claimed, true);
  const afterClaim = getDailyStreakState(store);
  assert.equal(afterClaim.claimedToday, true);
  assert.equal(afterClaim.day, 2, 'next claim counts as day 2');

  // Claimed yesterday (inside the grace window): streak continues
  store.setItem('nx_last_claim_date', String(Date.now() - 26 * 60 * 60 * 1000));
  assert.deepEqual(getDailyStreakState(store), { day: 2, claimedToday: false, lapsed: false });

  // Past the grace window: streak shows as restarted at day 1
  store.setItem('nx_last_claim_date', String(Date.now() - STREAK_GRACE_MS - 60_000));
  assert.deepEqual(getDailyStreakState(store), { day: 1, claimedToday: false, lapsed: true });
});

test('Phase 11: lifetime stats add up across finished games and survive bad data', () => {
  const store = new MemoryStorage();
  assert.deepEqual(getLifetimeStats(store), { gamesPlayed: 0, linesCleared: 0, bestCombo: 0, secondsPlayed: 0 });
  recordFinishedGame({ linesCleared: 6, maxCombo: 3, seconds: 95 }, store);
  const two = recordFinishedGame({ linesCleared: 4, maxCombo: 2, seconds: 30 }, store);
  assert.deepEqual(two, { gamesPlayed: 2, linesCleared: 10, bestCombo: 3, secondsPlayed: 125 });
  store.setItem('nx_lifetime_stats', '{not json');
  assert.equal(getLifetimeStats(store).gamesPlayed, 0, 'corrupt data falls back to zeros');
  assert.equal(formatPlayTime(45), '45s');
  assert.equal(formatPlayTime(125), '2m');
  assert.equal(formatPlayTime(3 * 3600 + 5 * 60), '3h 5m');
});

test('Phase 11: player name defaults to Player, trims, caps length and makes initials', () => {
  const store = new MemoryStorage();
  assert.equal(getPlayerName(store), DEFAULT_PLAYER_NAME);
  assert.equal(setPlayerName('   Numan    Khan   ', store), 'Numan Khan');
  assert.equal(getPlayerName(store), 'Numan Khan');
  assert.equal(setPlayerName('x'.repeat(40), store).length, PLAYER_NAME_MAX);
  assert.equal(setPlayerName('   ', store), DEFAULT_PLAYER_NAME, 'blank names fall back to Player');
  assert.equal(playerInitials('Numan Khan'), 'NK');
  assert.equal(playerInitials('Player'), 'PL');
});

test('Phase 11: campaign map shows the same target score the engine plays', () => {
  for (let stage = 1; stage <= 50; stage++) {
    assert.equal(campaignTargetScore(stage), createCampaignStageConfig(stage).targetScore, `stage ${stage}`);
  }
});

test('Phase 11: real-money store stays off until billing is connected', () => {
  assert.equal(REAL_MONEY_STORE_ENABLED, false);
});
