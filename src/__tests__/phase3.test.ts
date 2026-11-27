import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getCoins,
  setCoins,
  addCoins,
  getGems,
  setGems,
  addGems,
  resetEconomyMigrationForTests,
  subscribeToEconomyUpdates,
  getEffectiveShopPrice,
} from '../EconomyManager';

// In-memory Storage & Window implementation for deterministic Node tests
class MockStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  clear(): void {
    this.store.clear();
  }
}

class MockWindow extends EventTarget {
  localStorage: Storage;
  constructor(storage: Storage) {
    super();
    this.localStorage = storage;
  }
}

const mockStorage = new MockStorage();
const mockWin = new MockWindow(mockStorage);
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = mockWin;
if (typeof CustomEvent === 'undefined') {
  (globalThis as any).CustomEvent = Event;
}

test('Phase 3.1: Event-driven economy subscriptions replace polling', () => {
  mockStorage.clear();
  resetEconomyMigrationForTests();

  let economyNotificationCount = 0;
  const unsubEconomy = subscribeToEconomyUpdates(() => {
    economyNotificationCount += 1;
  });

  setCoins(1000);
  addCoins(250);
  setGems(50);
  addGems(15);

  assert.equal(getCoins(), 1250);
  assert.equal(getGems(), 65);
  assert.ok(economyNotificationCount >= 4, 'Economy subscribers should be notified on mutations');

  const countBeforeUnsub = economyNotificationCount;
  unsubEconomy();
  addCoins(100);
  assert.equal(economyNotificationCount, countBeforeUnsub, 'Unsubscribed listener must not receive further events');
});

test('Phase 3.2: Effective shop price calculation sanitizes base prices without admin overrides', () => {
  mockStorage.clear();
  assert.equal(getEffectiveShopPrice(1000), 1000);
  assert.equal(getEffectiveShopPrice(1500.8), 1500);
  assert.equal(getEffectiveShopPrice(1), 1);
  assert.equal(getEffectiveShopPrice(0), 0);
  assert.equal(getEffectiveShopPrice(-50), 0);
  assert.equal(getEffectiveShopPrice(NaN), 0);
});

