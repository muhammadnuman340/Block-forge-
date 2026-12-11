// Rewards round (1.5.0): docs/PLAN-REWARDS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as M from '../EconomyManager';

const read = (f: string) => readFileSync(join(process.cwd(), 'src', f), 'utf8');

const memStore = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  } as Storage;
};

const giveStars = (s: Storage, world: number, perStage: number[]) => {
  perStage.forEach((n, i) => s.setItem(`nx_campaign_stars_${(world - 1) * 10 + i + 1}`, String(n)));
};

test('a world chest holds more coins in later worlds and one tool in turn', () => {
  assert.equal(M.CHEST_STARS, 20);
  assert.deepEqual(M.worldChestReward(1), { coins: 220, tool: 'hammer' });
  assert.deepEqual(M.worldChestReward(2), { coins: 240, tool: 'line_blaster' });
  assert.deepEqual(M.worldChestReward(5), { coins: 300, tool: 'hammer' });
  assert.equal(M.worldChestReward(40).coins, 1000);
});

test('a chest opens only with 20 stars in its world, and only once', () => {
  const s = memStore();
  s.setItem('nx_coins', '100');
  giveStars(s, 3, [2, 2, 2, 2, 2, 2, 2, 2, 2, 1]); // 19 stars
  assert.equal(M.openWorldChest(3, s), null);
  assert.equal(M.isWorldChestOpened(3, s), false);
  assert.equal(s.getItem('nx_coins'), '100');
  s.setItem('nx_campaign_stars_30', '2'); // 20 stars
  const r = M.openWorldChest(3, s);
  assert.deepEqual(r, { coins: 260, tool: 'shuffle' });
  assert.equal(s.getItem('nx_coins'), '360');
  // shuffle starts at 3 in a new game: one more
  assert.equal(s.getItem('nx_powerup_shuffle'), String((M.DEFAULT_POWERUP_INVENTORY.shuffle ?? 0) + 1));
  assert.equal(M.isWorldChestOpened(3, s), true);
  assert.equal(M.openWorldChest(3, s), null, 'a second open gives nothing');
  assert.equal(s.getItem('nx_coins'), '360');
});

test('stars in other worlds do not count for a chest', () => {
  const s = memStore();
  giveStars(s, 1, Array(10).fill(3));
  assert.equal(M.openWorldChest(2, s), null);
  assert.ok(M.openWorldChest(1, s));
});

test('the map shows the chest at the end of the road, with its 3D pictures', () => {
  const map = read('game/CampaignMap.tsx');
  assert.match(map, /<WorldChestStop/);
  assert.match(map, /pathPoints\(CAMPAIGN_WORLD_SIZE \+ 1\)/);
  const chest = read('game/WorldChest.tsx');
  assert.match(chest, /openWorldChest\(world, undefined, kind\)/);
  assert.match(chest, /playChestOpen/);
  for (const f of ['prop-chest.webp', 'prop-chest-open.webp', 'prop-chest-gold.webp', 'prop-chest-gold-open.webp']) {
    const p = join(process.cwd(), 'public', '3d', f);
    assert.ok(existsSync(p), f);
    assert.ok(statSync(p).size < 20_000, `${f} stays small`);
  }
  // still for reduced motion and battery saver
  const css = read('index.css');
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.nx-chest-ready, \.nx-chest-glow, \.nx-chest-pop \{ animation: none; \}/);
  assert.match(css, /html\.battery-saver \.nx-chest-ready/);
});

test('a boss win says which world is cleared and shows the next land', async () => {
  const { bossWorldOf, NEW_IN_WORLD, worldClearedPictures } = await import('../game/WorldCleared');
  assert.equal(bossWorldOf(60), 6);
  assert.equal(bossWorldOf(400), 40);
  assert.equal(bossWorldOf(59), null);
  assert.equal(bossWorldOf(0), null);
  assert.equal(NEW_IN_WORLD[7], 'bomb');
  assert.equal(NEW_IN_WORLD[19], 'steel');
  assert.deepEqual(worldClearedPictures(60), ['3d/landmark-sand.webp', '3d/prop-chest.webp', '3d/prop-chest-gold.webp']);
  assert.deepEqual(worldClearedPictures(400), ['3d/prop-chest.webp', '3d/prop-chest-gold.webp'], 'no world after the last');
  assert.deepEqual(worldClearedPictures(61), []);
  for (const f of worldClearedPictures(60)) assert.ok(existsSync(join(process.cwd(), 'public', f)), f);
  const overlays = read('game/GameOverlays.tsx');
  assert.match(overlays, /`World \$\{bossWorldOf\(campaignStage\)\} cleared`/);
  assert.match(overlays, /<WorldCleared stage=\{campaignStage\} \/>/);
  assert.match(read('GameBoard.tsx'), /worldClearedPictures\(campaignConfig\.stage\)/);
});

test('Home points to a ready chest and opens the map at its world', () => {
  const home = read('MainMenuUltra.tsx');
  assert.match(home, /readyChestWorlds\(\)/);
  assert.match(home, /openModal\(`campaign-map-\$\{chests\[0\]\}`\)/);
  assert.match(home, /Chest ready in world \{chests\[0\]\}/);
  // Home loads the small chest module, not the chest card (which pulls in the power-up list)
  assert.match(home, /from '\.\/game\/chestState'/);
  assert.doesNotMatch(home, /from '\.\/game\/WorldChest'/);
  assert.match(read('FeatureModals.tsx'), /type\.startsWith\('campaign-map-'\)/);
  assert.match(read('GameModesSystem.tsx'), /startWorld=\{mapWorld\}/);
  assert.match(read('game/CampaignMap.tsx'), /startWorld \?\? Math\.ceil\(next \/ CAMPAIGN_WORLD_SIZE\)/);
});

test('1.5.0 release notes fit Play Console', () => {
  const notes = readFileSync(join(process.cwd(), 'docs', 'RELEASE.md'), 'utf8');
  const m = notes.match(/What's new in 1\.5\.0 \(versionCode 7\)[\s\S]*?```\n([\s\S]*?)```/);
  assert.ok(m);
  assert.ok(m![1].length < 500);
  assert.doesNotMatch(m![1], /!/);
});

test('opening a chest: coins fly into a counter that counts up, confetti, and sounds', () => {
  const chest = read('game/WorldChest.tsx');
  assert.match(chest, /<ChestCelebration key=\{flight\.key\} from=\{flight\.from\} to=\{flight\.to\} \/>/);
  assert.match(chest, /<CountUp value=\{coins\} from=\{coinsFrom\}/);
  assert.match(chest, /audio\.playCoinShower\(COIN_COUNT\)/);
  assert.doesNotMatch(chest, /Math\.random/, 'the same confetti every time');
  const css = read('index.css');
  assert.match(css, /@keyframes nx-coin-fly/);
  assert.match(css, /\.nx-chest-burst, \.nx-coin-fly, \.nx-confetti \{ display: none; \}/, 'none with reduced motion');
  assert.match(css, /html\.battery-saver \.nx-confetti/);
});

test('a boss win plays the world-cleared fanfare', () => {
  assert.match(read('GameBoard.tsx'), /if \(campaignConfig\.isBoss\) audio\.playWorldCleared\(\)/);
  assert.match(read('AudioEngine.ts'), /public playWorldCleared\(\)/);
});

test('a gold chest opens with all 30 stars: more coins and 5 gems', () => {
  const s = memStore();
  s.setItem('nx_coins', '100');
  assert.equal(M.GOLD_CHEST_STARS, 30);
  assert.deepEqual(M.worldChestReward(1, 'gold'), { coins: 460, gems: 5 });
  assert.equal(M.worldChestReward(40, 'gold').coins, 2020);
  giveStars(s, 2, [3, 3, 3, 3, 3, 3, 3, 3, 3, 2]); // 29 stars: the star chest yes, the gold no
  assert.equal(M.openWorldChest(2, s, 'gold'), null);
  assert.ok(M.openWorldChest(2, s, 'star'));
  s.setItem('nx_campaign_stars_20', '3');
  assert.deepEqual(M.openWorldChest(2, s, 'gold'), { coins: 500, gems: 5 });
  assert.equal(s.getItem('nx_gems'), '55', '50 to start, plus 5');
  assert.equal(s.getItem('nx_coins'), String(100 + 240 + 500));
  assert.equal(M.isWorldChestOpened(2, s, 'gold'), true);
  assert.equal(M.openWorldChest(2, s, 'gold'), null, 'once only');
  // the two chests are kept apart
  assert.equal(s.getItem('nx_campaign_chest_2'), 'true');
  assert.equal(s.getItem('nx_campaign_gold_chest_2'), 'true');
});

test('the map shows both chests and the card lists both', () => {
  const map = read('game/CampaignMap.tsx');
  assert.match(map, /<WorldChestStop world=\{world\} worldStars=\{worldStars\} kind="gold"/);
  const chest = read('game/WorldChest.tsx');
  assert.match(chest, /CHEST_KINDS\.map\(kind => \(\s*<ChestRow/);
  assert.match(read('game/chestState.ts'), /CHEST_KINDS\.some\(k => stars >= chestStarsFor\(k\) && !isWorldChestOpened\(w, undefined, k\)\)/);
});

test('after a boss, the map draws the road on, slides to the new world and drops the pin', () => {
  const map = read('game/CampaignMap.tsx');
  assert.match(map, /export const MAP_SEEN_KEY = 'nx_map_world_seen'/);
  // only when the next world is new to the map, and never for reduced motion or a first visit
  assert.match(map, /if \(seen === null \|\| nextWorld <= seen \|\| nextWorld < 2 \|\| startWorld \|\| prefersLessMotion\(\)\) return;/);
  assert.match(map, /writeMapSeen\(Math\.max\(seen \?\? 0, nextWorld\)\)/);
  assert.match(map, /className="nx-road-draw"/);
  assert.match(map, /reveal === 'enter' \? 'nx-world-enter' : ''/);
  assert.match(map, /reveal === 'enter' \? 'nx-pin-drop' : ''/);
  // the world arrows stop it
  assert.match(map, /const go = \(dir: -1 \| 1\) => \{ stopReveal\(\);/);
  const css = read('index.css');
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.nx-road-draw, \.nx-world-enter, \.nx-pin-drop \{ animation: none; stroke-dashoffset: 0; \}/);
  assert.match(css, /html\.battery-saver \.nx-pin-drop/);
});

test('looping map animations move only transform and opacity (no repaint every frame)', () => {
  const css = read('index.css');
  const kf = css.slice(css.indexOf('@keyframes nx-stage-next'), css.indexOf('}', css.indexOf('50%', css.indexOf('@keyframes nx-stage-next'))) + 1);
  assert.doesNotMatch(kf, /box-shadow/);
  assert.match(css, /\.nx-stage-next::after \{[\s\S]*?animation: nx-stage-next 1\.8s/);
  assert.match(css, /html\.battery-saver \.nx-stage-next::after \{ animation: none; \}/);
  assert.match(read('game/WorldChest.tsx'), /decoding="async"/);
});
