// New obstacles (1.6.0): hourglass (world 23), dynamite (world 27), lock and key (world 31).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../GameEngine';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { playStage } from './campaignBot';
import { readGameScreen } from './gameScreenSource';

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
const B = 3; // a plain block
const fullRow = (g: number[][], r: number, except: Record<number, number> = {}) => { for (let c = 0; c < g.length; c++) g[r][c] = except[c] ?? B; };

test('new cells are Campaign obstacles that saved games keep', () => {
  const vals = [E.HOURGLASS_CELL_VALUE, E.DYNAMITE_CELL_VALUE, E.LOCK_CELL_VALUE, E.KEY_CELL_VALUE];
  assert.deepEqual(vals.map(E.obstacleKind), ['hourglass', 'dynamite', 'lock', 'key']);
  const g = [vals.slice(0, 2), vals.slice(2)];
  assert.deepEqual(E.sanitizeSessionGrid(g, 2, 'level'), g);
  assert.deepEqual(E.sanitizeSessionGrid(g, 2, 'classic'), [[0, 0], [0, 0]]);
  for (const v of vals) assert.ok(v > 9 && v < 90, 'no clash with blocks or older obstacles');
});

test('dynamite blasts the 8 squares around it when its line clears, and sets off more dynamite', () => {
  const g = E.createEmptyGrid(8);
  fullRow(g, 0, { 3: E.DYNAMITE_CELL_VALUE });
  g[1][2] = E.STONE_CELL_VALUE; g[1][3] = E.DYNAMITE_CELL_VALUE; g[1][4] = E.ICE_CELL_VALUE;
  g[2][3] = B; g[2][4] = E.steelCell(3); g[3][3] = E.STONE_CELL_VALUE;
  const out = E.checkLines(g).grid;
  assert.deepEqual(out[0], [0, 0, 0, 0, 0, 0, 0, 0], 'the row cleared');
  assert.equal(out[1][2], 0, 'stone next to it broke');
  assert.equal(out[1][3], 0, 'the dynamite next to it went off too');
  assert.equal(out[1][4], 0, 'ice took two hits (both blasts): gone');
  assert.equal(out[2][3], 0, 'the second blast reached the block below');
  assert.equal(E.steelHitsLeft(out[2][4]), 2, 'steel took one hit');
  assert.equal(out[3][3], E.STONE_CELL_VALUE, 'out of reach');
});

test('locks: a clear goes through without breaking them; breaking the key opens every lock', () => {
  const g = E.createEmptyGrid(8);
  fullRow(g, 0, { 2: E.LOCK_CELL_VALUE });
  g[5][5] = E.LOCK_CELL_VALUE; g[6][6] = E.KEY_CELL_VALUE;
  let out = E.checkLines(g).grid;
  assert.equal(out[0][2], E.LOCK_CELL_VALUE, 'the lock stays in its cleared row');
  assert.equal(out[0][0], 0);
  assert.equal(out[5][5], E.LOCK_CELL_VALUE);
  // now clear the key's row
  fullRow(out, 6, { 6: E.KEY_CELL_VALUE });
  out = E.checkLines(out).grid;
  assert.equal(out[6][6], 0, 'the key broke');
  assert.equal(out[0][2], 0, 'locks opened');
  assert.equal(out[5][5], 0);
  // a hammer on the key does the same
  const h = E.createEmptyGrid(8); h[1][1] = E.KEY_CELL_VALUE; h[4][4] = E.LOCK_CELL_VALUE;
  const res = E.executePowerUpAction({ powerUpId: 'hammer', grid: h, tray: [null, null, null], score: 0, comboCount: 0, momentum: 0, pressure: 0, multiplier: { active: false, duration: 0 }, freezeTimeRemaining: 0, gameMode: 'level', targetRow: 1, targetCol: 1 });
  assert.ok(res.valid);
  assert.equal(res.grid[4][4], 0, 'hammering the key opens the locks');
});

test('an hourglass gives 3 moves back, and points count every obstacle that broke', () => {
  const g = E.createEmptyGrid(8);
  fullRow(g, 0, { 0: E.HOURGLASS_CELL_VALUE, 4: E.DYNAMITE_CELL_VALUE, 7: 0 });
  g[1][3] = E.STONE_CELL_VALUE; g[1][5] = E.CRATE_CELL_VALUE;
  const broken = E.findBrokenObstacles(g, E.checkLines(fillAt(g, 0, 7)).grid);
  assert.equal(E.movesBackFor(broken), E.HOURGLASS_MOVES);
  assert.equal(E.HOURGLASS_MOVES, 3);
  const block: E.BlockShape = { id: 'x', grid: [[1]], color: 3 };
  const res = E.evaluatePlacementMove({ grid: g, block, row: 0, col: 7, gridSize: 8, gameMode: 'level', comboCount: 0, turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0, multiplier: { active: false, duration: 0 } });
  assert.equal(res.obstaclesCleared, 4, 'hourglass, dynamite, and the stone and crate it blasted');
});
function fillAt(g: number[][], r: number, c: number) { const o = g.map(row => row.slice()); o[r][c] = B; return o; }

test('stages from world 23 on bring the new obstacles; worlds 1 to 22 did not change', () => {
  for (const size of [6, 8, 10]) {
    let hourglass = 0, dynamite = 0, locked = 0, blastZone = 0;
    for (let s = 1; s <= E.CAMPAIGN_STAGE_COUNT; s++) {
      for (const easier of [false, true]) {
        const c = E.createCampaignStageConfig(s, size, { easier });
        const k = E.countObstaclesByKind(c.initialGrid);
        if (c.world < E.HOURGLASS_FIRST_WORLD) assert.equal(k.hourglass, 0);
        if (c.world < E.DYNAMITE_FIRST_WORLD) assert.equal(k.dynamite, 0);
        if (c.world < E.LOCK_FIRST_WORLD) assert.equal(k.lock + k.key, 0);
        if (k.lock > 0) assert.equal(k.key, 1, `stage ${s} (${size}x${size}${easier ? ', easier' : ''}): locks come with their key`);
        if (c.goal.kind === 'obstacles') assert.equal(c.goal.target, E.countObstacles(c.initialGrid));
        if (easier) continue;
        hourglass += k.hourglass; dynamite += k.dynamite;
        if (c.twist === 'locked') { locked++; assert.ok(k.lock >= 2); }
        if (c.twist === 'dynamite') { blastZone++; assert.ok(k.dynamite >= 2); }
      }
    }
    assert.ok(hourglass >= 60 && dynamite >= 30, `${size}x${size}: ${hourglass} hourglasses, ${dynamite} dynamite`);
    assert.ok(locked >= 5 && blastZone >= 5, `${size}x${size}: ${locked} locked stages, ${blastZone} blast zones`);
  }
  assert.equal(E.CAMPAIGN_DESIGN, 4);
  assert.equal(E.CAMPAIGN_DESIGN3_UNCHANGED_BEFORE, 221);
});

test('a game saved with the 1.5.0 stages still loads before world 23', () => {
  const st = memStore();
  const base = { gameMode: 'level', gridSize: 8, grid: E.createEmptyGrid(8), score: 0, blocksInTray: [null, null, null], comboCount: 0, turnsPlayed: 1, momentum: 0, pressure: 0, multiplier: { active: false, duration: 0 }, stats: { linesCleared: 0, blocksPlaced: 1, maxCombo: 0, megaClears: 0, isNewBest: false }, sessionTime: 0 };
  const key = E.getSessionStorageKey('level', 8);
  const asDesign3 = (stage: number) => {
    E.saveIsolatedSession(st, { ...base, campaignStage: stage });
    const raw = JSON.parse(st.getItem(key)!);
    st.setItem(key, JSON.stringify({ ...raw, campaignDesign: 3 }));
  };
  asDesign3(220);
  assert.equal(E.loadIsolatedSession(st, 'level', 8)?.campaignStage, 220);
  asDesign3(221);
  assert.equal(E.loadIsolatedSession(st, 'level', 8), null, 'stage 221 changed: it starts again');
  E.saveIsolatedSession(st, { ...base, campaignStage: 300, movesBack: 6 });
  assert.equal(E.loadIsolatedSession(st, 'level', 8)?.movesBack, 6, 'moves back are saved');
});

test('the bot can win stages with each new obstacle', () => {
  for (const twist of ['locked', 'dynamite'] as const) {
    let s = 1;
    while (E.createCampaignStageConfig(s, 8).twist !== twist) s++;
    const c = E.createCampaignStageConfig(s, 8);
    let wins = 0;
    for (let k = 1; k <= 8; k++) if (playStage(c, k * 101).won) wins++;
    assert.ok(wins >= 1, `${twist} stage ${s}: ${wins} of 8`);
  }
});

test('the new obstacles have 3D pictures, names, first-time cards, guide rows, map icons and sounds', async () => {
  const { readFileSync, existsSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const Art = await import('../game/ObstacleArt');
  const { OBSTACLE_GUIDE } = await import('../game/ObstacleGuide');
  for (const look of ['hourglass', 'dynamite', 'lock', 'key'] as const) {
    const file = join(process.cwd(), 'public', Art.obstacleImage(look));
    assert.ok(existsSync(file) && statSync(file).size < 20 * 1024, `${look} has a small 3D picture`);
    assert.ok(Art.OBSTACLE_NAMES[look]);
  }
  assert.deepEqual(Art.NEW_OBSTACLES.slice(5), ['hourglass', 'dynamite', 'lock']);
  assert.match(Art.NEW_OBSTACLE_INTRO.hourglass.body, /3 extra moves/);
  assert.match(Art.NEW_OBSTACLE_INTRO.lock.body, /Clear the key and every lock/);
  for (const intro of Object.values(Art.NEW_OBSTACLE_INTRO)) assert.doesNotMatch(intro.title + intro.body, /!/);
  // a key on the board brings the lock card (they come together)
  const store = memStore();
  assert.equal(Art.nextObstacleIntro([[E.KEY_CELL_VALUE]], E.obstacleKind, store), 'lock');
  assert.deepEqual(OBSTACLE_GUIDE.find(o => o.kind === 'lock')!.steps, ['key', 'lock']);
  const src = (f: string) => f === 'GameBoard.tsx' ? readGameScreen() : readFileSync(join(process.cwd(), 'src', f), 'utf8');
  assert.match(src('game/CampaignMap.tsx'), /dynamite: 'dynamite', locked: 'lock'/);
  const audio = src('AudioEngine.ts');
  for (const k of ['hourglass', 'dynamite', 'key', 'lock']) assert.match(audio, new RegExp(`has\\('${k}'\\)`));
  assert.match(src('game/WorldCleared.tsx'), /\[LOCK_FIRST_WORLD\]: 'lock'/);
  // themed textures stay off obstacles whatever their number
  assert.doesNotMatch(src('GameBoard.tsx'), /value < 90 &&/);
  assert.match(src('GameBoard.tsx'), /\+\$\{back\} moves/);
});

test('1.6.0 release notes fit Play Console', () => {
  const notes = readFileSync(join(process.cwd(), 'docs', 'RELEASE.md'), 'utf8');
  const m = notes.match(/What's new in 1\.6\.0 \(versionCode 8\)[\s\S]*?```\n([\s\S]*?)```/);
  assert.ok(m);
  assert.ok(m![1].length < 500);
  assert.doesNotMatch(m![1], /!/);
});
