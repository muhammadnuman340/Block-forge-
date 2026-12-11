import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'src', f), 'utf8');

test('Board size: one shared size, a switch at the top of the modes screen and under Play', () => {
  const modes = read('GameModesSystem.tsx');
  assert.match(read('MainMenuUltra.tsx'), /useBoardSize\(\)/, 'home uses the shared size');
  assert.match(modes, /const \[selectedGridSize\] = useBoardSize\(\);/);
  // the switch comes before the mode groups, in the fixed header, not the scrolling list
  const sw = modes.indexOf('<BoardSizeSwitch />');
  const list = modes.indexOf('flex-1 overflow-y-auto px-4 pt-4');
  assert.ok(sw > 0 && sw < list, 'switch sits above the scrolling list');
  // detail screen: right after the top Play button, before How it works
  const play = modes.indexOf('data-testid="detail-play-top"');
  const detailSw = modes.indexOf('<BoardSizeSwitch className="mt-2.5" />');
  assert.ok(play > 0 && detailSw > play && detailSw < modes.indexOf('How it works'));
  assert.ok(!modes.includes("'nx_modes_grid_size'"), 'old per-screen key is gone (still read once by boardSize.ts)');
});

test('Weekly store: honest discounts, real power-ups, restock on Monday 00:00 UTC, no repeats', async () => {
  const { WEEKLY_POOL, getWeeklyShelf, weekNumber, pickWeeklyTheme } = await import('../storeCatalog');
  const { POWERUP_COIN_COST } = await import('../PowerUpsSystem');
  const TICKET = 200; // Tournament tickets: 5 for 1,000 coins in the Power-ups tab
  for (const b of WEEKLY_POOL) {
    const value = b.grants.reduce((sum, g) =>
      sum + (g.kind === 'powerup' ? POWERUP_COIN_COST[g.id] * g.amount : g.kind === 'tickets' ? TICKET * g.amount : g.amount), 0);
    for (const g of b.grants) if (g.kind === 'powerup') assert.ok(POWERUP_COIN_COST[g.id], `${b.id}: ${g.id} is sold for coins`);
    assert.equal(b.normalPrice, value, `${b.id} struck-through price is the real one-by-one price`);
    const off = 1 - b.price / b.normalPrice;
    assert.ok(off >= 0.28 && off <= 0.32, `${b.id} is about 30% off (${Math.round(off * 100)}%)`);
  }
  const sunday = Date.UTC(2026, 11, 13, 23, 59); // Sun 13 Dec 2026
  const monday = Date.UTC(2026, 11, 14, 0, 0);
  assert.equal(weekNumber(monday), weekNumber(sunday) + 1, 'week turns over at Monday 00:00 UTC');
  assert.equal(weekNumber(monday + 6 * 86_400_000), weekNumber(monday), 'same week until next Monday');
  for (let w = 0; w < 30; w++) {
    const a = getWeeklyShelf(monday + w * 7 * 86_400_000).map(b => b.id);
    const b = getWeeklyShelf(monday + (w + 1) * 7 * 86_400_000).map(x => x.id);
    assert.equal(new Set(a).size, 3, 'three different bundles');
    assert.ok(a.every(id => !b.includes(id)), 'nothing repeats from one week to the next');
  }
  const themes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.notEqual(pickWeeklyTheme(themes, sunday)!.id, pickWeeklyTheme(themes, monday)!.id, 'theme of the week changes on Monday');
});

test('Weekly store: the Store tab is "This week" with the shelf, theme and Monday countdown', () => {
  const shop = read('PremiumShop.tsx');
  assert.match(shop, /\{ id: 'week', label: 'This week'/);
  assert.match(shop, /msUntilNextUtcMonday\(now\)/);
  assert.match(shop, /getWeeklyShelf\(now\)/);
  assert.match(shop, /purchaseThemeById\(weekTheme\.themeId, weekThemePrice\)/);
  assert.ok(!shop.includes('Deal of the day'), 'the daily deal is replaced by the weekly shelf');
});

test('Logo: one source for the app, Android icons, splash and web icons', () => {
  const root = process.cwd();
  const svg = fs.readFileSync(path.join(root, 'design', 'logo', 'logo.svg'), 'utf8');
  assert.equal(fs.readFileSync(path.join(root, 'public', 'icon.svg'), 'utf8'), svg, 'favicon is the logo');
  assert.match(svg, /fill="#ffc414"/, 'yellow tile');
  assert.match(read('ui/logoSvg.ts'), /class=\\?"nx-logo-drop\\?"/, 'in-app logo can animate the drop');
  assert.match(read('MainMenuUltra.tsx'), /<BlockForgeLogo size=\{48\} animate/);
  // the drop animation respects Reduce motion and Battery saver
  const css = read('index.css');
  assert.match(css, /html\.reduce-motion \.nx-logo-animate \.nx-logo-drop,\s*html\.battery-saver \.nx-logo-animate \.nx-logo-drop \{ animation: none; \}/);
  const cap = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
  assert.equal(cap.plugins.SplashScreen.backgroundColor, '#ffc414', 'splash fills with the logo yellow');
});

test('Home: a Continue campaign card plays the next stage and shows its goal', () => {
  const home = read('MainMenuUltra.tsx');
  assert.match(home, /data-home-campaign/);
  assert.match(home, /onPlayGame\(selectedGridSize, 'level'\)/);
  assert.match(home, /describeCampaignGoal\(cfg\)/);
});

test('Home: the Store button marks new weekly stock until the shelf is opened', () => {
  assert.match(read('MainMenuUltra.tsx'), /isWeeklyStockNew\(\)/);
  assert.match(read('PremiumShop.tsx'), /if \(activeTab === 'week'\) markWeeklyStockSeen\(now\)/);
  const cat = read('storeCatalog.ts');
  assert.match(cat, /localStorage\.getItem\('nx_weekly_seen'\) !== String\(weekNumber\(now\)\)/);
});
