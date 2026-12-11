// "Upgrade all to 10", steps 2 and 3: star bars measured by the bot, extra moves for the few
// stages it found far harder, and the obstacle guide. docs/PLAN-REWARDS.md sections 8 and 9.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCampaignStageConfig, CAMPAIGN_STAGE_COUNT, CRATE_FIRST_WORLD, BOMB_FIRST_WORLD, VINE_FIRST_WORLD, BALLOON_FIRST_WORLD, STEEL_FIRST_WORLD, HOURGLASS_FIRST_WORLD, DYNAMITE_FIRST_WORLD, LOCK_FIRST_WORLD } from '../GameEngine';
import { CAMPAIGN_STAR_BARS, CAMPAIGN_EXTRA_MOVES } from '../campaignStarTable';
import { OBSTACLE_GUIDE } from '../game/ObstacleGuide';
import { playStage } from './campaignBot';

const read = (f: string) => readFileSync(join(process.cwd(), 'src', f), 'utf8');
const SIZES = [6, 8, 10] as const;

test('the star table covers every stage on every board size', () => {
  for (const size of SIZES) {
    assert.equal(CAMPAIGN_STAR_BARS[size].length, CAMPAIGN_STAGE_COUNT, `${size}x${size}`);
    const measured = CAMPAIGN_STAR_BARS[size].filter(v => v > 0).length;
    assert.ok(measured >= CAMPAIGN_STAGE_COUNT * 0.95, `${size}x${size}: ${measured} stages measured`);
  }
});

test('three stars follow the bot, kept near the estimate; two stars and the limit do not move', () => {
  for (const size of SIZES) {
    for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
      const c = createCampaignStageConfig(s, size);
      const raw = createCampaignStageConfig(s, size, { raw: true });
      const estimate = raw.starMoves[0];
      assert.equal(c.starMoves[1], raw.starMoves[1], `stage ${s}: two stars as before`);
      assert.ok(c.starMoves[0] < c.starMoves[1], `stage ${s}: three stars under two`);
      assert.ok(c.starMoves[0] >= Math.ceil(estimate * 0.55) - 1 && c.starMoves[0] <= Math.ceil(estimate * 1.25), `stage ${s} (${size}x${size}): ${c.starMoves[0]} near ${estimate}`);
      const extra = CAMPAIGN_EXTRA_MOVES[size][s] ?? 0;
      assert.equal(c.moveLimit, raw.moveLimit + (raw.moveLimit ? extra : 0), `stage ${s}: limit plus its extra moves`);
      assert.ok(extra <= Math.ceil(raw.moveLimit * 0.4), `stage ${s}: at most 40% more`);
      if (c.moveLimit) assert.ok(c.moveLimit > c.starMoves[1]);
    }
  }
});

test('only a few stages need extra moves, and the easier version keeps them', () => {
  for (const size of SIZES) {
    const n = Object.keys(CAMPAIGN_EXTRA_MOVES[size]).length;
    assert.ok(n <= 20, `${size}x${size}: ${n} stages with extra moves`);
    for (const s of Object.keys(CAMPAIGN_EXTRA_MOVES[size]).map(Number)) {
      const c = createCampaignStageConfig(s, size), e = createCampaignStageConfig(s, size, { easier: true });
      assert.ok(e.moveLimit >= c.moveLimit, `stage ${s}: easier has at least as many moves`);
      assert.deepEqual(e.starMoves, c.starMoves, 'same star bar');
    }
  }
});

test('the stages the bot found hardest are now won at least 1 time in 4 (same games as the table)', () => {
  for (const size of [8] as const) {
    for (const s of Object.keys(CAMPAIGN_EXTRA_MOVES[size]).map(Number).slice(0, 3)) {
      const c = createCampaignStageConfig(s, size);
      let wins = 0;
      for (let k = 1; k <= 16; k++) { const r = playStage(c, s * 7919 + k * 31 + size); if (r.won && r.moves <= c.moveLimit) wins++; }
      assert.ok(wins >= 4, `stage ${s}: ${wins} of 16`);
    }
  }
});

test('obstacle guide: all ten, in the order they come, with the world each starts in', () => {
  assert.deepEqual(OBSTACLE_GUIDE.map(o => o.kind), ['stone', 'ice', 'crate', 'bomb', 'vine', 'balloon', 'steel', 'hourglass', 'dynamite', 'lock']);
  assert.deepEqual(OBSTACLE_GUIDE.map(o => o.world), [1, 1, CRATE_FIRST_WORLD, BOMB_FIRST_WORLD, VINE_FIRST_WORLD, BALLOON_FIRST_WORLD, STEEL_FIRST_WORLD, HOURGLASS_FIRST_WORLD, DYNAMITE_FIRST_WORLD, LOCK_FIRST_WORLD]);
  for (const o of OBSTACLE_GUIDE) assert.doesNotMatch(o.breaks, /!/);
  // what it says is what the engine does
  const steel = OBSTACLE_GUIDE.find(o => o.kind === 'steel')!;
  assert.match(steel.breaks, /^Takes 3 clears/);
  assert.deepEqual(steel.steps, ['steel', 'steel-dented', 'steel-cracked']);
  const guide = read('game/ObstacleGuide.tsx');
  assert.match(guide, /New ones come every 4 worlds, from world 3 to world 31\./);
  assert.match(guide, /Opens in world \$\{o\.world\}/);
});

test('the guide opens from the Campaign map, and How to play shows it in a Campaign game', () => {
  const map = read('game/CampaignMap.tsx');
  assert.match(map, /data-open-guide>\s*<BookOpen[^>]*\/> Obstacles\s*<\/button>/);
  assert.match(map, /\{guideOpen && <ObstacleGuideSheet reached=\{Math\.ceil\(firstOpen \/ CAMPAIGN_WORLD_SIZE\)\}/);
  const how = read('game/HowToPlay.tsx');
  assert.match(how, /campaign \? \[\.\.\.STEPS, CAMPAIGN_STEP\] : STEPS/);
  assert.match(how, /Tap Obstacles on the Campaign map/);
  assert.match(read('GameBoard.tsx'), /<HowToPlayModal isOpen=\{showHowTo\} onClose=\{closeHowTo\} campaign=\{isCampaignGame\} \/>/);
});
