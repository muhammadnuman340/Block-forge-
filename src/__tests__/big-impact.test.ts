// Big-impact round (1.4.0): docs/PLAN-BIG-IMPACT.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as E from '../GameEngine';
import { obstacleLookOf, obstacleImage, NEW_OBSTACLE_INTRO, NEW_OBSTACLES, OBSTACLE_NAMES } from '../game/ObstacleArt';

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

/** A 6x6 board with one row full except column 5. */
const nearlyFullRow = (cell: number, at = 0) => {
  const g = E.createEmptyGrid(6);
  for (let c = 0; c < 5; c++) g[2][c] = 1;
  g[2][at] = cell;
  return g;
};
const dot: E.BlockShape = { id: 'dot', grid: [[1]], color: 2, rarity: 'common', type: 'standard' } as E.BlockShape;
const place = (grid: number[][], r: number, c: number) => E.evaluatePlacementMove({
  grid, block: dot, row: r, col: c, gridSize: grid.length, gameMode: 'level', comboCount: 0, turnsPlayed: 0,
  momentum: 0, pressure: 0, sessionTime: 0, multiplier: { active: false, duration: 0 },
});

test('Steel: three clears, dents in between, two at once where a row and a column cross', () => {
  const whole = E.steelCell(E.STEEL_HITS);
  assert.equal(E.obstacleKind(whole), 'steel');
  assert.equal(E.steelHitsLeft(whole), 3);
  let g = nearlyFullRow(whole);
  let res = place(g, 2, 5);
  assert.equal(res.linesCleared, 1, 'steel fills its square, so the row clears');
  assert.equal(res.finalGrid[2][0], E.steelCell(2), 'one clear dents it');
  assert.equal(res.obstaclesCleared, 1, 'and scores');
  assert.deepEqual(E.findBrokenObstacles(g, res.finalGrid), [{ r: 2, c: 0, kind: 'steel' }], 'a dent shows the break effect');
  assert.equal(E.countObstacles(res.finalGrid), 1, 'dented steel is still an obstacle to break');
  assert.equal(obstacleLookOf(E.steelCell(2)), 'steel-dented');
  assert.equal(obstacleLookOf(E.steelCell(1)), 'steel-cracked');
  g = nearlyFullRow(E.steelCell(1));
  res = place(g, 2, 5);
  assert.equal(res.finalGrid[2][0], 0, 'the last hit breaks it');
  assert.equal(E.countObstacles(res.finalGrid), 0);
  // a row and a column through the same plate: two hits at once
  const cross = E.createEmptyGrid(6);
  for (let i = 0; i < 6; i++) { cross[0][i] = 1; cross[i][0] = 1; }
  cross[0][0] = whole; cross[0][5] = 0; cross[5][0] = 0;
  const lines = E.checkLines(E.placeBlock(E.placeBlock(cross, dot, 0, 5), dot, 5, 0));
  assert.equal(lines.grid[0][0], E.steelCell(1));
});

test('Balloons: a piece next to one pops it (not diagonally), and a line clear pops it too', () => {
  const g = E.createEmptyGrid(6);
  g[3][3] = E.BALLOON_CELL_VALUE;
  g[0][0] = E.BALLOON_CELL_VALUE;
  let res = place(g, 3, 2);
  assert.equal(res.finalGrid[3][3], 0, 'placed beside it: pop');
  assert.equal(res.obstaclesCleared, 1, 'a pop scores like a break');
  assert.equal(res.finalGrid[0][0], E.BALLOON_CELL_VALUE, 'a balloon far away stays');
  assert.deepEqual(E.findBrokenObstacles(g, res.finalGrid), [{ r: 3, c: 3, kind: 'balloon' }]);
  res = place(g, 1, 1);
  assert.equal(res.finalGrid[0][0], E.BALLOON_CELL_VALUE, 'diagonal does not pop');
  res = place(nearlyFullRow(E.BALLOON_CELL_VALUE, 2), 2, 5);
  assert.equal(res.linesCleared, 1, 'a balloon fills its square for the line');
  assert.equal(res.finalGrid[2][2], 0);
  const next = E.createEmptyGrid(2); next[0][0] = E.BALLOON_CELL_VALUE;
  assert.equal(E.popBalloonsNextTo(next, dot, 1, 0), 1);
});

test('Campaign: balloons from world 15 and steel from world 19; earlier stages unchanged in kind', () => {
  let balloons = 0, steel = 0, balloonTwist = 0, steelTwist = 0;
  for (const size of [6, 8, 10]) {
    for (let s = 1; s <= E.CAMPAIGN_STAGE_COUNT; s++) {
      const c = E.createCampaignStageConfig(s, size);
      if (c.world < E.BALLOON_FIRST_WORLD) assert.equal(c.balloonCount, 0, `stage ${s}: no balloons yet`);
      if (c.world < E.STEEL_FIRST_WORLD) assert.equal(c.steelCount, 0, `stage ${s}: no steel yet`);
      assert.ok(c.twist !== 'balloons' || c.world >= E.BALLOON_FIRST_WORLD);
      assert.ok(c.twist !== 'steel' || c.world >= E.STEEL_FIRST_WORLD);
      balloons += c.balloonCount; steel += c.steelCount;
      if (c.twist === 'balloons') { balloonTwist++; assert.ok(c.balloonCount >= 1, `stage ${s}: a balloon party has balloons`); }
      if (c.twist === 'steel') { steelTwist++; assert.ok(c.steelCount >= 1, `stage ${s}: a steel yard has steel`); }
    }
  }
  assert.ok(balloons > 200 && steel > 100, `plenty of both (${balloons} balloons, ${steel} steel)`);
  assert.ok(balloonTwist >= 30 && steelTwist >= 20, `both twists come up (${balloonTwist}, ${steelTwist})`);
  assert.equal(E.CAMPAIGN_UNCHANGED_BEFORE, 141);
  assert.ok(E.CAMPAIGN_TWISTS.balloons.text.includes('next to'));
  assert.ok(E.CAMPAIGN_TWISTS.steel.text.includes('three clears'));
});

test('Campaign: a game saved mid-stage before 1.4.0 still loads on stages that did not change', () => {
  const st = memStore();
  const base = { gameMode: 'level', gridSize: 8, grid: E.createEmptyGrid(8), score: 0, blocksInTray: [null, null, null], comboCount: 0, turnsPlayed: 1, momentum: 0, pressure: 0, multiplier: { active: false, duration: 0 }, stats: { linesCleared: 0, blocksPlaced: 1, maxCombo: 0, megaClears: 0, isNewBest: false }, sessionTime: 0 };
  const key = E.getSessionStorageKey('level', 8);
  const asDesign2 = (stage: number) => {
    E.saveIsolatedSession(st, { ...base, campaignStage: stage });
    const raw = JSON.parse(st.getItem(key)!);
    st.setItem(key, JSON.stringify({ ...raw, campaignDesign: 2 }));
  };
  asDesign2(63);
  assert.equal(E.loadIsolatedSession(st, 'level', 8)?.campaignStage, 63, 'stage 63 is the same board: it loads');
  asDesign2(150);
  assert.equal(E.loadIsolatedSession(st, 'level', 8), null, 'stage 150 has new obstacles: it starts again');
  E.saveIsolatedSession(st, { ...base, campaignStage: 150 });
  assert.equal(E.loadIsolatedSession(st, 'level', 8)?.campaignStage, 150, 'a 1.4.0 save loads');
  const g = E.createEmptyGrid(2); g[0][0] = E.BALLOON_CELL_VALUE; g[0][1] = E.steelCell(2);
  assert.deepEqual(E.sanitizeSessionGrid(g, 2, 'level'), g);
  assert.deepEqual(E.sanitizeSessionGrid(g, 2, 'classic'), [[0, 0], [0, 0]]);
});

test('Balloon and steel: 3D pictures, names, one-time cards, sounds, effects and rules text', () => {
  for (const look of ['balloon', 'steel', 'steel-dented', 'steel-cracked'] as const) {
    const file = join(process.cwd(), 'public', obstacleImage(look));
    assert.ok(existsSync(file), `${look} has a 3D picture`);
    assert.ok(statSync(file).size < 20 * 1024, `${look} stays small`);
  }
  assert.equal(OBSTACLE_NAMES.balloon, 'Balloon');
  assert.equal(OBSTACLE_NAMES.steel, 'Steel');
  assert.deepEqual(NEW_OBSTACLES.slice(0, 5), ['crate', 'bomb', 'vine', 'balloon', 'steel']);
  assert.match(NEW_OBSTACLE_INTRO.balloon.body, /next to a balloon/);
  assert.match(NEW_OBSTACLE_INTRO.steel.body, new RegExp(`${E.STEEL_HITS} clears`));
  for (const t of [NEW_OBSTACLE_INTRO.balloon, NEW_OBSTACLE_INTRO.steel]) assert.doesNotMatch(t.title + t.body, /!/);
  const audio = read('AudioEngine.ts');
  assert.match(audio, /has\('balloon'\)/); assert.match(audio, /has\('steel'\)/);
  const css = read('index.css');
  for (const c of ['nx-shard-balloon', 'nx-shard-steel', 'nx-burst-balloon', 'nx-burst-steel', 'nx-balloon-live']) assert.ok(css.includes(`.${c}`), c);
  assert.match(css, /\.nx-bomb-live, \.nx-vine-live, \.nx-balloon-live, \.nx-balloon-soon \{ animation: none; \}/, 'the float stops with reduced motion');
  const modes = read('GameModesSystem.tsx');
  assert.match(modes, /Each scores 12 when it breaks/, 'the rules say the points the game gives');
  assert.match(modes, /From world 15, balloons/); assert.match(modes, /From world 19, steel/);
  assert.equal(E.OBSTACLE_POINTS, 12);
});

test('Map: 3D scenery, a castle by every boss stage and drifting clouds that respect reduced motion', async () => {
  const { propImage, castleSpot } = await import('../game/MapScenery');
  for (const p of ['tree', 'bush', 'pine', 'palm', 'cactus', 'rock', 'rocks', 'crystal', 'reeds', 'flowers', 'deadtree', 'castle', 'cloud']) {
    const file = join(process.cwd(), 'public', propImage(p));
    assert.ok(existsSync(file), `${p} has a 3D picture`);
    assert.ok(statSync(file).size < 16 * 1024, `${p} stays small`);
  }
  const pts = [{ x: 0.5, y: 92 }, { x: 0.7, y: 184 }, { x: 0.3, y: 276 }];
  assert.deepEqual(castleSpot(pts), { x: 0.62, y: 258 }, 'beside the last stop, across from the road');
  const sc = read('game/MapScenery.tsx');
  assert.match(sc, /onError=\{\(\) => setFailed\(true\)\}/, 'a prop falls back to its flat drawing');
  assert.match(sc, /data-map-castle/);
  assert.match(sc, /alt="" draggable=\{false\}/, 'scenery is decoration');
  const map = read('game/CampaignMap.tsx');
  assert.match(map, /<MapClouds world=\{world\} height=\{height\} \/>/);
  const css = read('index.css');
  assert.match(css, /\.nx-cloud \{ animation: nx-cloud-drift 90s linear infinite; \}/);
  assert.match(css, /html\.reduce-motion \.nx-cloud,\nhtml\.battery-saver \.nx-cloud \{ animation: none;/);
  assert.match(css, /@keyframes nx-cloud-drift \{\n  from \{ transform: translateX\(-30%\); \}/, 'clouds move with transform only');
});

test('Small touches: pictures load ahead, the goal text wraps, a balloon about to pop wobbles', async () => {
  const { obstaclePicturesFor } = await import('../game/ObstacleArt');
  const { landPictures } = await import('../game/MapScenery');
  const g = E.createEmptyGrid(3);
  g[0][0] = E.ICE_CELL_VALUE; g[0][1] = E.steelCell(3); g[1][1] = E.bombCell(5); g[2][2] = E.BALLOON_CELL_VALUE;
  const pics = obstaclePicturesFor(g);
  for (const look of ['ice', 'cracked-ice', 'steel', 'steel-dented', 'steel-cracked', 'bomb', 'bomb-hot', 'stone', 'balloon']) {
    assert.ok(pics.some(p => p.endsWith(`obstacle-${look}.webp`)), `${look} is loaded ahead`);
  }
  for (const p of pics) assert.ok(existsSync(join(process.cwd(), 'public', p)), `${p} exists`);
  const world = landPictures(17);
  assert.ok(world.length >= 4 && world.every(p => existsSync(join(process.cwd(), 'public', p))), 'every world picture exists');
  const board = read('GameBoard.tsx');
  assert.match(board, /preloadImages\(\[\.\.\.obstaclePicturesFor\(campaignConfig\.initialGrid\), \.\.\.WIN_PICTURES[,\]]/);
  assert.match(board, /balloonWouldPop && "nx-balloon-soon"/);
  assert.match(read('game/CampaignMap.tsx'), /line-clamp-2" data-campaign-goal/, 'the next goal wraps instead of being cut short');
  assert.match(read('game/CampaignMap.tsx'), /flatMap\(landPictures\)/, 'the worlds either side load ahead');
  const css = read('index.css');
  assert.match(css, /\.nx-balloon-soon \{\n  border-radius: var\(--radius-cell\);\n  box-shadow: inset 0 0 0 2\.5px var\(--color-violet\);/, 'the ring stays as the sign without motion');
  assert.match(css, /html\.reduce-motion \.nx-balloon-soon,\nhtml\.battery-saver \.nx-balloon-soon \{ animation: none; \}/);
});
