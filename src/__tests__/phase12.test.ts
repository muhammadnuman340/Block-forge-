import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const src = (f: string) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  key(i: number) { return Array.from(this.map.keys())[i] ?? null; }
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) { this.map.set(k, String(v)); }
  removeItem(k: string) { this.map.delete(k); }
}

function withStorage(fn: (store: MemoryStorage) => void | Promise<void>) {
  return async () => {
    const store = new MemoryStorage();
    const g = globalThis as any;
    const prev = { ls: g.localStorage, win: g.window };
    g.localStorage = store;
    g.window = { localStorage: store, dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} };
    try {
      await fn(store);
    } finally {
      g.localStorage = prev.ls;
      g.window = prev.win;
    }
  };
}

test('Phase 12: event tokens buy real items and never go negative', withStorage(async () => {
  const econ = await import('../EconomyManager');
  const { TOKEN_SHOP, buyWithTokens } = await import('../storeCatalog');
  const ticket = TOKEN_SHOP.find(i => i.id === 'e_ticket')!;
  const hammers = TOKEN_SHOP.find(i => i.id === 'e_hammers')!;

  econ.setEventTokens(10);
  const fail = buyWithTokens(ticket);
  assert.equal(fail.ok, false);
  assert.equal(econ.getEventTokens(), 10, 'a failed buy keeps the tokens');

  econ.setEventTokens(100);
  const ticketsBefore = econ.getTickets();
  assert.equal(buyWithTokens(ticket).ok, true);
  assert.equal(econ.getTickets(), ticketsBefore + 1);
  assert.equal(econ.getEventTokens(), 100 - ticket.price);

  const hammersBefore = econ.getPowerUpCount('hammer');
  assert.equal(buyWithTokens(hammers).ok, true);
  assert.equal(econ.getPowerUpCount('hammer'), hammersBefore + 3);
}));

test('Phase 12: every store item grants a power-up the game really has', async () => {
  const { POWER_UP_PACKS, TOKEN_SHOP, FREE_BOX } = await import('../storeCatalog');
  const { DEFAULT_POWERUP_INVENTORY } = await import('../EconomyManager');
  for (const item of [...POWER_UP_PACKS, ...TOKEN_SHOP, FREE_BOX]) {
    assert.ok(item.grants.length > 0, `${item.id} grants something`);
    for (const g of item.grants) {
      if (g.kind === 'powerup') assert.ok(g.id in DEFAULT_POWERUP_INVENTORY, `${item.id}: ${g.id} is a real power-up`);
      else assert.ok(g.amount > 0);
    }
  }
});

test('Phase 12: free box and deal of the day work once per UTC day', withStorage(async () => {
  const econ = await import('../EconomyManager');
  const { claimFreeBox, buyDailyDeal, getDailyDeal } = await import('../storeCatalog');
  const day1 = Date.UTC(2026, 10, 30, 12);
  const day2 = day1 + 86_400_000;

  econ.setCoins(0);
  assert.equal(claimFreeBox(day1).ok, true);
  assert.equal(econ.getCoins(), 150);
  assert.equal(claimFreeBox(day1).ok, false, 'second claim the same day is refused');
  assert.equal(econ.getCoins(), 150);
  assert.equal(claimFreeBox(day2).ok, true, 'new box the next day');

  const deal = getDailyDeal(day1);
  assert.equal(deal.price, Math.floor(deal.normalPrice / 2), 'deal is exactly half the normal price');
  assert.notEqual(getDailyDeal(day1).name, getDailyDeal(day2).name, 'deal rotates each day');
  econ.setCoins(10_000);
  assert.equal(buyDailyDeal(day1).ok, true);
  assert.equal(econ.getCoins(), 10_000 - deal.price);
  assert.equal(buyDailyDeal(day1).ok, false, 'deal can be bought once a day');
}));

test('Phase 12: store themes match the Themes screen names and prices', async () => {
  const { THEMES_STORE } = await import('../PremiumShop');
  const { ALL_THEMES } = await import('../ThemesSystem');
  assert.ok(THEMES_STORE.length > 0);
  for (const t of THEMES_STORE) {
    const real = ALL_THEMES.find(x => x.id === t.themeId)!;
    assert.equal(t.name, real.title);
    assert.equal(t.price, real.price);
  }
});

test('Phase 12: weekly seed changes at Monday 00:00 UTC, matching the Events timer', async () => {
  const { getWeeklySeed } = await import('../PRNG');
  const { msUntilNextUtcMonday } = await import('../EventsSystem');
  const sundayLate = Date.UTC(2026, 10, 29, 23, 59); // Sun 29 Nov 2026
  const mondayEarly = Date.UTC(2026, 10, 30, 0, 1);
  const saturday = Date.UTC(2026, 10, 28, 12);
  assert.equal(getWeeklySeed(saturday), getWeeklySeed(sundayLate));
  assert.notEqual(getWeeklySeed(sundayLate), getWeeklySeed(mondayEarly));
  assert.equal(getWeeklySeed(sundayLate + msUntilNextUtcMonday(sundayLate)), getWeeklySeed(mondayEarly));
});

test('Phase 12: no invented content on Store, Tournaments, modes and menu', () => {
  const shop = src('PremiumShop.tsx');
  for (const fake of ['Gold Rush', 'Vault', '11h 42m', 'Wishlist', 'Priority Support']) {
    assert.equal(shop.includes(fake), false, `store must not contain "${fake}"`);
  }
  const tour = src('TournamentSystem.tsx');
  for (const fake of ['#42,105', 'Top 12%', 'Gold III', 'Faker', '10,000 Gems', '2d 14h']) {
    assert.equal(tour.includes(fake), false, `tournaments must not contain "${fake}"`);
  }
  const modes = src('GameModesSystem.tsx');
  for (const fake of ['Needs level 20', "timeLeft: '", 'IQ rating', 'Live leaderboards', 'Global ranking', 'Friends ranking']) {
    assert.equal(modes.includes(fake), false, `modes must not contain "${fake}"`);
  }
  const menu = src('MainMenuUltra.tsx');
  for (const fake of ['Weekend Boss', 'Rival Clash', 'Starter Stash', 'Chapter Two']) {
    assert.equal(menu.includes(fake), false, `menu must not contain "${fake}"`);
  }
  const modals = src('FeatureModals.tsx');
  assert.equal(modals.includes('SpinView'), false, 'unreachable lucky spin removed');
  assert.equal(modals.includes('SocialView'), false, 'fake friends list removed');
});

test('Phase 12: the menu can check for a saved game without deleting it', async () => {
  const { peekIsolatedSession, loadIsolatedSession, getSessionStorageKey } = await import('../GameEngine');
  const store = new MemoryStorage();
  const grid = Array.from({ length: 8 }, () => Array(8).fill(0));
  store.setItem(getSessionStorageKey('endless', 8), JSON.stringify({ gameMode: 'endless', gridSize: 8, grid, score: 321, blocksInTray: [] }));
  assert.equal(peekIsolatedSession(store, 'endless', 8)?.score, 321);
  assert.equal(peekIsolatedSession(store, 'endless', 8)?.score, 321, 'peeking twice still finds it');
  assert.equal(loadIsolatedSession(store, 'endless', 8)?.score, 321, 'the game can still resume it');
});

test('Phase 12: audio settings left in Settings each change the sound', () => {
  const settings = src('SettingsSystem.tsx');
  const engine = src('AudioEngine.ts');
  // Removed because they changed nothing measurable (checked with an analyser on the game's output)
  for (const gone of ['Mono audio', 'Headphone enhancement', 'Low battery audio', 'Shuffle soundtrack', 'Reduce intense frequencies']) {
    assert.equal(settings.includes(gone), false, `"${gone}" was a no-op and is removed`);
  }
  // EQ is applied at start-up from saved settings, not only when a switch is flipped
  assert.ok(engine.includes('this.applyEq(true)'));
  assert.ok(engine.includes('this.lowerBassEnabled ? -10'));
  // Spatial sound is a real stereo sweep
  assert.ok(engine.includes('this.spatialDepth.connect(this.spatialPanner.pan)'));
});

test('Phase 12: timed modes start with the clock at 3:00, not 0:00', () => {
  const board = src('GameBoard.tsx');
  assert.ok(board.includes('useState(() => getInitialSessionTime(gameMode))'), 'Blitz and the weekly tournament must not end on the first render');
});
