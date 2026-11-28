import test from 'node:test';
import assert from 'node:assert/strict';
import * as EconomyManager from '../EconomyManager';
import {
  claimDailyLoginReward,
  getEventTokens,
  addEventTokens,
  spendEventTokens,
} from '../EconomyManager';
import {
  createEmptyGrid,
  saveIsolatedSession,
  clearIsolatedSession,
  loadIsolatedSession,
} from '../GameEngine';
import { rehydrateAchievements } from '../AchievementsSystem';
import { msUntilNextUtcMonday, msUntilNextUtcDay, formatTimeLeft } from '../EventsSystem';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

test('Phase 5 Security: Admin Sandbox and Passcode exports are absent from EconomyManager', () => {
  assert.equal('resolveAdminSandboxConfig' in EconomyManager, false);
  assert.equal('verifyAdminSandboxPasscode' in EconomyManager, false);
  assert.equal('isEmergencyLockdown' in EconomyManager, false);
  assert.equal('setEmergencyLockdown' in EconomyManager, false);
});

test('Phase 5 Economy: Atomic daily login reward claim blocks duplicate claims and mid-animation refresh exploits', () => {
  const store = new MemoryStorage();
  store.setItem('nx_coins', '1000');
  store.setItem('nx_gems', '10');

  const first = claimDailyLoginReward(1, 'coins', 500, store);
  assert.equal(first.claimed, true);
  assert.equal(first.nextDay, 2);
  assert.equal(store.getItem('nx_coins'), '1500');
  assert.equal(store.getItem('nx_daily_streak'), '2');
  assert.ok(store.getItem('nx_last_claim_date'));

  // Immediate second click or page reload on the same calendar day is rejected
  const duplicate = claimDailyLoginReward(1, 'coins', 500, store);
  assert.equal(duplicate.claimed, false);
  assert.equal(store.getItem('nx_coins'), '1500');
  assert.equal(store.getItem('nx_daily_streak'), '2');

  // Day > 7 streak advances cleanly without crashing
  const yesterday = Date.now() - 36 * 60 * 60 * 1000;
  store.setItem('nx_last_claim_date', String(yesterday));
  const day8 = claimDailyLoginReward(8, 'shard', 2, store);
  assert.equal(day8.claimed, true);
  assert.equal(day8.nextDay, 9);
  assert.equal(store.getItem('nx_gems'), '12');

  // Missing more than 48 hours restarts the streak at day 1 (the claim counts as day 1)
  store.setItem('nx_last_claim_date', String(Date.now() - 50 * 60 * 60 * 1000));
  const afterGap = claimDailyLoginReward(9, 'coins', 500, store);
  assert.equal(afterGap.claimed, true);
  assert.equal(afterGap.nextDay, 2);
});

test('Phase 5 Economy: Event Shop items spend Event Tokens rather than Coins', () => {
  const store = new MemoryStorage();
  store.setItem('nx_coins', '5000');
  addEventTokens(600, store);
  assert.equal(getEventTokens(store), 600);

  // Attempting to spend more tokens than available fails without touching coins
  assert.equal(spendEventTokens(1200, store), false);
  assert.equal(getEventTokens(store), 600);
  assert.equal(store.getItem('nx_coins'), '5000');

  // Spending 500 Event Tokens deducts from nx_event_tokens and leaves coins untouched
  assert.equal(spendEventTokens(500, store), true);
  assert.equal(getEventTokens(store), 100);
  assert.equal(store.getItem('nx_coins'), '5000');
});

test('Phase 5 Persistence: QuotaExceededError in saveIsolatedSession / clearIsolatedSession is caught gracefully', () => {
  const throwingStorage = {
    getItem: () => '{corrupt',
    setItem: () => {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    },
    removeItem: () => {
      throw new Error('StorageUnavailable');
    },
  };

  const saved = saveIsolatedSession(throwingStorage, {
    gameMode: 'endless',
    gridSize: 8,
    grid: createEmptyGrid(8),
    score: 450,
    blocksInTray: [null, null, null],
    comboCount: 0,
    turnsPlayed: 3,
    momentum: 20,
    pressure: 0,
    multiplier: { active: false, duration: 0 },
    stats: { linesCleared: 1, blocksPlaced: 3, maxCombo: 1, megaClears: 0, isNewBest: false },
    sessionTime: 12,
  });
  assert.equal(saved, false);

  assert.doesNotThrow(() => {
    clearIsolatedSession(throwingStorage, 'endless', 8);
  });
});

test('Phase 5 Persistence: Achievements and Events rehydrate valid icon components after JSON serialization', () => {
  // Simulate saved localStorage where JSON.stringify turned forwardRef icons into `{}`
  const corruptedAchievementsJson = JSON.stringify([
    { id: 'sc1', progress: 1000, target: 1000, state: 'claimed', icon: {} },
    { id: 'cb1', progress: 10, target: 10, state: 'claimed', icon: {} },
  ]);
  const achievements = rehydrateAchievements(corruptedAchievementsJson);
  assert.ok(achievements.length >= 10);
  for (const ach of achievements) {
    assert.ok(
      typeof ach.icon === 'function' || (typeof ach.icon === 'object' && ach.icon !== null && '$$typeof' in ach.icon),
      `Expected valid React component icon for achievement ${ach.id}`
    );
  }
  assert.equal(achievements.find((a) => a.id === 'cb1')?.state, 'claimed');

  // Malformed JSON falls back to INITIAL_ACHIEVEMENTS cleanly
  const fallbackAchievements = rehydrateAchievements('{corrupted_json');
  assert.equal(fallbackAchievements.length, achievements.length);

  // Events run on real UTC timers: weekly resets Monday 00:00 UTC, daily at midnight UTC
  const wed = Date.UTC(2026, 10, 25, 12, 0); // Wednesday 25 Nov 2026, 12:00 UTC
  assert.equal(msUntilNextUtcMonday(wed), (4 * 24 + 12) * 3_600_000);
  const mondayMidnight = Date.UTC(2026, 10, 30, 0, 0);
  assert.equal(msUntilNextUtcMonday(mondayMidnight), 7 * 24 * 3_600_000, 'At the reset moment the next reset is a week away');
  assert.equal(msUntilNextUtcDay(wed), 12 * 3_600_000);
  assert.equal(formatTimeLeft(0), 'Ended');
  assert.equal(formatTimeLeft((2 * 24 + 3) * 3_600_000), '2d 3h left');
  assert.equal(formatTimeLeft(90 * 60_000), '1h 30m left');
});
