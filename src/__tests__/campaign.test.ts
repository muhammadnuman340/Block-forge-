import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPAIGN_STAGE_COUNT, CAMPAIGN_WORLDS, CAMPAIGN_WORLD_SIZE, ICE_CELL_VALUE, STONE_CELL_VALUE,
  campaignGoalProgress, campaignStars, countObstacles, countObstaclesByKind, createCampaignStageConfig, createEmptyGrid,
  describeCampaignGoal, isCampaignGoalMet,
} from '../GameEngine';
import { playStage } from './campaignBot';
import {
  CAMPAIGN_LAST_STAGE, completeCampaignStage, getCampaignStage, getCampaignStarTotal, getCampaignStars,
  recordCampaignStars, setCampaignStage,
} from '../EconomyManager';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
  // later worlds ask for more
  const a = createCampaignStageConfig(1, 8), b = createCampaignStageConfig(191, 8);
  assert.ok(b.goal.target > a.goal.target && countObstacles(b.initialGrid) > countObstacles(a.initialGrid));
});

test('Campaign: stages 1-200 are exactly as they were before 1.3.0', () => {
  // Fingerprint of every stage 1-200 on every size, normal and easier, taken from 1.2 (0 changes).
  const h = createHash('sha256');
  for (const size of SIZES) for (let s = 1; s <= 200; s++) for (const easier of [false, true]) {
    h.update(JSON.stringify(createCampaignStageConfig(s, size, { easier })));
  }
  assert.equal(h.digest('hex'), '973d4dd1dc960b40a5efa3fe9ea76cbef65f137c9db6f61fa8c82949e3c4206e');
});

test('Campaign: stages 201-400 mix every obstacle, ask for more and give fewer moves', () => {
  for (const size of SIZES) {
    for (let w = 21; w <= 40; w++) {
      const stages = Array.from({ length: 10 }, (_, i) => createCampaignStageConfig((w - 1) * 10 + i + 1, size));
      const sum = (f: (c: typeof stages[number]) => number) => stages.reduce((n, c) => n + f(c), 0);
      assert.ok(sum(c => c.iceCount) > 0 && sum(c => c.crateCount) > 0, `${size}x${size} world ${w} has ice and crates`);
      assert.ok(sum(c => c.bombCount) >= 3 && sum(c => c.vineCount) >= 3, `${size}x${size} world ${w} has bombs and vines`);
      assert.ok(stages.filter(c => c.goal.kind !== 'combo').every(c => c.moveLimit > 0), `${size}x${size} world ${w}: every goal but lines-in-a-row has a move limit`);
      assert.ok(stages[9].isBoss && stages[9].moveLimit > 0, `world ${w} ends with a boss`);
    }
    // The same place in a world asks for more in the second round, with fewer spare moves
    for (let s = 1; s <= 200; s++) {
      const a = createCampaignStageConfig(s, size), b = createCampaignStageConfig(s + 200, size);
      assert.equal(a.goal.kind, b.goal.kind);
      if (a.goal.kind === 'score' || a.goal.kind === 'lines') assert.ok(b.goal.target > a.goal.target, `${size}x${size} stage ${s + 200} has a bigger goal than ${s}`);
      if (a.moveLimit && b.moveLimit) {
        // spare moves over the expected count (rounding can add one move)
        const spare = (c: typeof a) => (c.moveLimit - 1) / c.starMoves[0];
        assert.ok(spare(b) <= a.moveLimit / a.starMoves[0], `${size}x${size} stage ${s + 200} gives fewer spare moves than ${s}`);
      }
    }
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
      const all = countObstacles(c.initialGrid);
      assert.equal(all, ice + stone + c.crateCount + c.bombCount + c.vineCount);
      assert.ok(all <= Math.floor(size * size * 0.15), `stage ${s} (${size}x${size}) keeps obstacles under 15%`);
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
      assert.ok(stageWins > 0, `${size}x${size} stage ${s} (${describeCampaignGoal(c)}) was never cleared in ${tries} tries`);
    }
    assert.ok(wins / games >= 0.65, `${size}x${size}: the bot clears ${Math.round((wins / games) * 100)}% (want 65%+)`);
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
