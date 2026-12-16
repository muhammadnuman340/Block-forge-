import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPAIGN_STAGE_COUNT, CAMPAIGN_WORLDS, CAMPAIGN_WORLD_SIZE, ICE_CELL_VALUE, STONE_CELL_VALUE,
  campaignGoalProgress, campaignStars, countObstacles, countObstaclesByKind, createCampaignStageConfig, createEmptyGrid,
  describeCampaignGoal, isCampaignGoalMet, campaignStageLabel, CAMPAIGN_TWISTS, CAMPAIGN_PATTERNS,
} from '../GameEngine';
import { playStage } from './campaignBot';
import {
  CAMPAIGN_LAST_STAGE, completeCampaignStage, getCampaignStage, getCampaignStarTotal, getCampaignStars,
  recordCampaignStars, setCampaignStage,
} from '../EconomyManager';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

class MemStore implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}

const SIZES = [6, 8, 10] as const;

test('Campaign: 400 stages in 40 named worlds, a boss at the end of each', () => {
  assert.equal(CAMPAIGN_STAGE_COUNT, 400);
  assert.equal(new Set(CAMPAIGN_WORLDS).size, 40, 'every world has its own name');
  assert.deepEqual(CAMPAIGN_WORLDS.slice(20), ['Aurora', 'Basalt', 'Coral', 'Delta', 'Ember', 'Fjord', 'Geyser', 'Hollow', 'Isles', 'Jungle', 'Kiln', 'Lumen', 'Mesa', 'Nimbus', 'Oasis', 'Prism', 'Quartz', 'Rift', 'Steppe', 'Zenith']);
  assert.equal(CAMPAIGN_WORLDS.length, CAMPAIGN_STAGE_COUNT / CAMPAIGN_WORLD_SIZE);
  for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
    const c = createCampaignStageConfig(s, 8);
    assert.equal(c.world, Math.ceil(s / 10));
    assert.equal(c.worldName, CAMPAIGN_WORLDS[c.world - 1]);
    assert.equal(c.isBoss, s % 10 === 0);
    if (c.isBoss) {
      assert.ok(c.moveLimit > 0, `boss ${s} has a move limit`);
      assert.equal(c.rewardCoins, (120 + Math.min(s, 200) * 15 + Math.max(0, s - 200) * 5) * 2, 'boss pays double');
    }
  }
});

test('Campaign: every world mixes all four goals and several layouts', () => {
  for (let w = 1; w <= CAMPAIGN_WORLDS.length; w++) {
    const stages = Array.from({ length: 10 }, (_, i) => createCampaignStageConfig((w - 1) * 10 + i + 1, 8));
    assert.deepEqual(new Set(stages.map(s => s.goal.kind)), new Set(['score', 'lines', 'obstacles', 'combo']), `world ${w}`);
    assert.ok(new Set(stages.map(s => s.layout)).size >= 4, `world ${w} varies its layouts`);
    assert.ok(stages.filter(s => s.moveLimit > 0).length >= 3, `world ${w} has move-limit stages`);
  }
});

test('Campaign: no stage is a copy of the one before (design 2)', () => {
  for (const size of SIZES) {
    let prev: ReturnType<typeof createCampaignStageConfig> | null = null;
    for (let w = 1; w <= CAMPAIGN_WORLDS.length; w++) {
      const stages = Array.from({ length: 10 }, (_, i) => createCampaignStageConfig((w - 1) * 10 + i + 1, size));
      const shapes = stages.map(c => c.layout).filter(l => l !== 'scatter');
      assert.equal(new Set(shapes).size, shapes.length, `${size}x${size} world ${w}: no shape twice in a world`);
      assert.equal(new Set(stages.map(c => JSON.stringify(c.initialGrid))).size, 10, `${size}x${size} world ${w}: ten different boards`);
      if (w >= 2) {
        assert.ok(new Set(stages.map(c => c.twist)).size >= 4, `${size}x${size} world ${w} has several twists`);
        assert.ok(stages.filter(c => c.twist === 'plain').length >= 2, `${size}x${size} world ${w} keeps plain stages`);
      }
      assert.equal(stages[9].twist, 'boss');
      for (const c of stages) {
        if (prev) {
          assert.ok(c.layout !== prev.layout || c.layout === 'scatter', `${size}x${size} stage ${c.stage} has a new shape`);
          if (c.twist !== 'plain') assert.notEqual(c.twist, prev.twist, `${size}x${size} stage ${c.stage}: the same twist twice in a row`);
        }
        prev = c;
      }
    }
    // the goal order changes from world to world
    const orders = new Set(Array.from({ length: 40 }, (_, w) => Array.from({ length: 10 }, (_, i) => createCampaignStageConfig(w * 10 + i + 1, size).goal.kind).join()));
    assert.ok(orders.size >= 30, `${size}x${size}: worlds run their goals in many orders (${orders.size})`);
  }
});

test('Campaign: twists do what their names say', () => {
  assert.equal(CAMPAIGN_PATTERNS.length, 34, 'DESIGN.md names 34 shapes');
  for (const size of SIZES) for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
    const c = createCampaignStageConfig(s, size);
    const all = countObstacles(c.initialGrid);
    let junk = 0;
    for (const row of c.initialGrid) for (const v of row) if (v >= 1 && v <= 9) junk++;
    assert.equal(junk, c.junkCount);
    assert.equal(c.twist === 'clutter', junk > 0, `stage ${s}: blocks at the start only on Cluttered stages`);
    assert.equal(c.vineEvery, c.twist === 'overgrown' ? 2 : 3);
    if (c.twist === 'frozen') assert.equal(c.iceCount, all);
    if (c.twist === 'crates') assert.equal(c.crateCount, all);
    if (c.twist === 'fortress') assert.equal(c.stoneCount, all);
    if (c.twist === 'bombs') assert.ok(c.bombCount >= 2, `stage ${s}: a bomb rush has several bombs`);
    if (c.twist === 'overgrown') assert.ok(c.vineCount >= 2);
    if (c.twist !== 'plain') assert.equal(campaignStageLabel(c), CAMPAIGN_TWISTS[c.twist].label);
    else assert.equal(campaignStageLabel(c), c.worldName);
    // a boss carries every obstacle met so far
    if (c.isBoss) {
      assert.ok(c.iceCount > 0 && c.stoneCount + c.crateCount > 0, `boss ${s} has ice and stone`);
      if (c.world >= 7) assert.ok(c.bombCount > 0, `boss ${s} has a bomb`);
      if (c.world >= 11) assert.ok(c.vineCount > 0, `boss ${s} has a vine`);
    }
  }
});

test('Campaign: goals and obstacles rise and moves get tighter over the 400 stages', () => {
  for (const size of SIZES) {
    const bands = Array.from({ length: 8 }, (_, b) => Array.from({ length: 50 }, (_, i) => createCampaignStageConfig(b * 50 + i + 1, size)));
    const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / Math.max(1, xs.length);
    const stats = bands.map(cs => ({
      score: mean(cs.filter(c => c.goal.kind === 'score').map(c => c.goal.target)),
      lines: mean(cs.filter(c => c.goal.kind === 'lines').map(c => c.goal.target)),
      obstacles: mean(cs.map(c => countObstacles(c.initialGrid))),
      // "Three clears in a row" stages only got move limits from stage 101 (audit Phase 3) and run on
      // their own, looser curve, so the tightening is measured on the other goals
      spare: mean(cs.filter(c => c.moveLimit > 0 && c.goal.kind !== 'combo').map(c => c.moveLimit / c.starMoves[1])),
      limited: cs.filter(c => c.moveLimit > 0).length,
    }));
    for (let b = 1; b < 8; b++) {
      assert.ok(stats[b].score > stats[b - 1].score && stats[b].lines > stats[b - 1].lines, `${size}x${size} band ${b}: bigger goals`);
      assert.ok(stats[b].obstacles > stats[b - 1].obstacles * 0.97, `${size}x${size} band ${b}: obstacles keep up (${stats[b].obstacles} vs ${stats[b - 1].obstacles})`);
      assert.ok(stats[b].spare < stats[b - 1].spare + 0.02, `${size}x${size} band ${b}: no more spare moves than before`);
    }
    assert.ok(stats[7].obstacles > stats[0].obstacles * 2.5, `${size}x${size}: late stages have far more obstacles`);
    assert.ok(stats[1].limited >= 40, `${size}x${size}: from world 2 most stages have a move limit`);
  }
});

test('Campaign: boards are fair, deterministic and fit every size', () => {
  for (const size of SIZES) {
    for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
      const c = createCampaignStageConfig(s, size);
      assert.deepEqual(createCampaignStageConfig(s, size), c, 'same stage, same board');
      assert.equal(c.initialGrid.length, size);
      const m = Math.floor(size / 2);
      for (const [r, cc] of [[m - 1, m - 1], [m - 1, m], [m, m - 1], [m, m]]) assert.equal(c.initialGrid[r][cc], 0, `stage ${s}: centre starts empty`);
      let ice = 0, stone = 0;
      for (const row of c.initialGrid) for (const v of row) { if (v === ICE_CELL_VALUE) ice++; if (v === STONE_CELL_VALUE) stone++; }
      assert.equal(ice, c.iceCount); assert.equal(stone, c.stoneCount);
      const byKind = countObstaclesByKind(c.initialGrid);
      assert.equal(byKind.crate, c.crateCount); assert.equal(byKind.bomb, c.bombCount); assert.equal(byKind.vine, c.vineCount);
      assert.equal(byKind.balloon, c.balloonCount); assert.equal(byKind.steel, c.steelCount);
      const all = countObstacles(c.initialGrid);
      assert.equal(all, ice + stone + c.crateCount + c.bombCount + c.vineCount + c.balloonCount + c.steelCount + byKind.hourglass + byKind.dynamite + byKind.lock + byKind.key);
      assert.ok(all <= Math.floor(size * size * 0.25), `stage ${s} (${size}x${size}) keeps obstacles under 25%`);
      for (let i = 0; i < size; i++) assert.ok(c.initialGrid[i].some(v => v === 0) && c.initialGrid.some(row => row[i] === 0), `stage ${s}: no full line at the start`);
      if (c.goal.kind === 'obstacles') assert.equal(c.goal.target, all, 'obstacle goal = break them all');
      assert.ok(c.starMoves[0] < c.starMoves[1]);
      if (c.moveLimit) assert.ok(c.moveLimit > c.starMoves[1], 'two stars is reachable inside the limit');
    }
  }
});

test('Campaign: goal progress, stars and the goal line', () => {
  const lines = createCampaignStageConfig(2, 8); // world 1 stage 2: clear lines
  assert.equal(lines.goal.kind, 'lines');
  const p = { score: 0, lines: lines.goal.target - 1, bestCombo: 0, grid: lines.initialGrid };
  assert.equal(isCampaignGoalMet(lines, p), false);
  assert.equal(isCampaignGoalMet(lines, { ...p, lines: lines.goal.target }), true);
  const obst = createCampaignStageConfig(3, 8);
  assert.equal(obst.goal.kind, 'obstacles');
  assert.deepEqual(campaignGoalProgress(obst, { ...p, grid: obst.initialGrid }), { current: 0, target: obst.goal.target, met: false });
  assert.equal(isCampaignGoalMet(obst, { ...p, grid: createEmptyGrid(8) }), true, 'all obstacles gone = cleared');
  assert.equal(campaignStars(lines, lines.starMoves[0]), 3);
  assert.equal(campaignStars(lines, lines.starMoves[1]), 2);
  assert.equal(campaignStars(lines, lines.starMoves[1] + 1), 1);
  assert.equal(describeCampaignGoal(lines), `Clear ${lines.goal.target} lines`);
  const boss = createCampaignStageConfig(10, 8);
  assert.match(describeCampaignGoal(boss), new RegExp(`^Break all ${boss.goal.target} obstacles in ${boss.moveLimit} moves$`));
});

test('Campaign: a simple bot can clear every sampled stage inside its move limit', () => {
  // [size, every n-th stage, tries per stage]. 8x8 is checked most; all 400 stages on every
  // size were checked by hand with the same bot (scripts in the PR notes).
  const plan: [number, number, number][] = [[8, 3, 6], [6, 7, 6], [10, 9, 12]];
  for (const [size, step, tries] of plan) {
    let wins = 0, games = 0;
    for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s += step) {
      const c = createCampaignStageConfig(s, size);
      let stageWins = 0;
      for (let k = 1; k <= tries; k++) {
        const r = playStage(c, s * 1000 + k);
        games++;
        if (r.won && (!c.moveLimit || r.moves <= c.moveLimit)) { stageWins++; wins++; }
      }
      // A hard stage (some late ones are, on purpose) gets more tries before it counts as unwinnable
      for (let k = 1; stageWins === 0 && k <= 30; k++) {
        const r = playStage(c, s * 1000 + 500 + k);
        if (r.won && (!c.moveLimit || r.moves <= c.moveLimit)) stageWins++;
      }
      assert.ok(stageWins > 0, `${size}x${size} stage ${s} (${describeCampaignGoal(c)}) was never cleared in ${tries + 30} tries`);
    }
    assert.ok(wins / games >= 0.6, `${size}x${size}: the bot clears ${Math.round((wins / games) * 100)}% (want 60%+)`);
  }
});

test('Campaign: progress reaches stage 400 and keeps the best stars', () => {
  const store = new MemStore();
  assert.equal(CAMPAIGN_LAST_STAGE, CAMPAIGN_STAGE_COUNT);
  assert.equal(setCampaignStage(150, store), 150);
  assert.equal(setCampaignStage(999, store), 400);
  assert.equal(getCampaignStage(store), 400);
  const fresh = new MemStore();
  assert.equal(completeCampaignStage(199, 10, fresh).nextStage, 200);
  assert.equal(completeCampaignStage(200, 10, fresh).nextStage, 201, 'stage 200 now opens the second round');
  assert.equal(completeCampaignStage(399, 10, fresh).nextStage, 400);
  assert.equal(completeCampaignStage(400, 10, fresh).nextStage, 400, 'nothing past the last stage');
  assert.equal(recordCampaignStars(12, 2, store), 2);
  assert.equal(recordCampaignStars(12, 1, store), 2, 'a worse run keeps the best');
  assert.equal(recordCampaignStars(12, 3, store), 3);
  recordCampaignStars(15, 2, store);
  recordCampaignStars(25, 1, store);
  assert.equal(getCampaignStars(12, store), 3);
  assert.equal(getCampaignStarTotal(2, store), 5);
  assert.equal(getCampaignStarTotal(undefined, store), 6);
});

test('Campaign: the board wins on the goal, ends when moves run out, and shows stars', () => {
  const src = (f: string) => readFileSync(join(process.cwd(), 'src', f), 'utf8');
  const board = src('GameBoard.tsx');
  assert.ok(!/campaignConfig\.targetScore/.test(board.replace('campaignGoalText', '')), 'no score-only win checks left');
  assert.equal((board.match(/checkCampaignAfterMove\(\{/g) || []).length, 3, 'drop and both power-up paths check the goal');
  assert.match(board, /isCampaignGoalMet\(campaignConfig, progress\)/);
  assert.match(board, /movesUsed >= campaignConfig\.moveLimit/);
  assert.match(board, /recordCampaignStars\(campaignConfig\.stage, stars\)/);
  assert.ok(!/Math\.min\(50,/.test(board));
  const hud = src('game/TopHud.tsx');
  assert.ok(!/of 50/.test(hud));
  assert.match(hud, /campaignStatus\.movesLeft/);
  const over = src('game/GameOverlays.tsx');
  assert.match(over, /data-campaign-stars/);
  assert.match(over, /!campaignOutOfMoves/, 'no Continue after running out of moves');
  const map = src('game/CampaignMap.tsx');
  assert.match(map, /CAMPAIGN_WORLDS/);
  assert.match(map, /describeCampaignGoal/);
});
