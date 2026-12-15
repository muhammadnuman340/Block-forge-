// Audit Phase 3: campaign balance (no repeated stages, move limits after stage 100, measured star
// bars everywhere), the Grid contrast setting and Zen's coin cap.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createCampaignStageConfig, campaignTurnShift, CAMPAIGN_STAGE_COUNT, CAMPAIGN_UNLIMITED_UNTIL,
  countObstacles, isObstacleCell,
} from '../GameEngine';
import { CAMPAIGN_STAR_BARS } from '../campaignStarTable';
import { zenMinuteCoins, ZEN_COIN_CAP, ZEN_COINS_PER_MINUTE } from '../game/zenRewards';

const SIZES = [6, 8, 10] as const;
const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'src', f), 'utf8');
const boardKey = (s: number, size: number) => {
  const c = createCampaignStageConfig(s, size);
  return `${c.goal.kind}:${c.goal.target}|${JSON.stringify(c.initialGrid)}`;
};

test('no two stages on a board size share the same start board and goal', () => {
  for (const size of SIZES) {
    const seen = new Map<string, number>();
    for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
      const key = boardKey(s, size);
      assert.equal(seen.get(key), undefined, `${size}x${size}: stage ${s} repeats stage ${seen.get(key)}`);
      seen.set(key, s);
    }
  }
});

test('only a stage that would repeat an earlier one is moved, and moved boards stay valid', () => {
  for (const size of SIZES) {
    const earlier = new Set<string>();
    for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
      const unmoved = createCampaignStageConfig(s, size, { turnShift: 0 });
      const unmovedKey = `${unmoved.goal.kind}:${unmoved.goal.target}|${JSON.stringify(unmoved.initialGrid)}`;
      if (campaignTurnShift(s, size) > 0) assert.ok(earlier.has(unmovedKey), `${size}x${size} stage ${s} moved only because it repeated an earlier stage`);
      else assert.equal(boardKey(s, size), unmovedKey, `${size}x${size} stage ${s} keeps its board`);
      earlier.add(boardKey(s, size));
      for (const easier of [false, true]) {
        const c = createCampaignStageConfig(s, size, { easier });
        const m = size / 2;
        for (const [r, cc] of [[m - 1, m - 1], [m - 1, m], [m, m - 1], [m, m]]) assert.equal(c.initialGrid[r][cc], 0, `${size} stage ${s}: middle is empty`);
        assert.ok(c.initialGrid.every(row => row.some(v => v === 0)), `${size} stage ${s}: no full row`);
        for (let col = 0; col < size; col++) assert.ok(c.initialGrid.some(row => row[col] === 0), `${size} stage ${s}: no full column`);
        if (c.goal.kind === 'obstacles') assert.equal(c.goal.target, c.initialGrid.flat().filter(isObstacleCell).length, `${size} stage ${s}: target is the obstacles on the board`);
        assert.ok(countObstacles(c.initialGrid) >= 0);
      }
    }
  }
});

test('first stages keep their boards: a stage seen first never shifts', () => {
  for (const size of SIZES) {
    assert.equal(campaignTurnShift(1, size), 0);
    // stage 10 (the first boss) was never a repeat
    assert.equal(campaignTurnShift(10, size), 0);
  }
});

test('every stage after 100 has a move limit, normal and easier', () => {
  assert.equal(CAMPAIGN_UNLIMITED_UNTIL, 100);
  for (const size of SIZES) {
    for (let s = CAMPAIGN_UNLIMITED_UNTIL + 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
      assert.ok(createCampaignStageConfig(s, size).moveLimit > 0, `${size}x${size} stage ${s} has a limit`);
      assert.ok(createCampaignStageConfig(s, size, { easier: true }).moveLimit > 0, `${size}x${size} stage ${s} easier has a limit`);
    }
    // teaching stages keep no limit
    assert.equal(createCampaignStageConfig(1, size).moveLimit, 0);
  }
});

test('every stage has a measured three-star bar (no zeros in the table)', () => {
  for (const size of SIZES) {
    const bars = CAMPAIGN_STAR_BARS[size];
    assert.equal(bars.length, CAMPAIGN_STAGE_COUNT);
    const zeros = bars.map((v, i) => (v > 0 ? 0 : i + 1)).filter(Boolean);
    assert.deepEqual(zeros, [], `${size}x${size} stages with no measured bar`);
  }
});

test('Zen pays only for minutes with a piece placed, up to the cap', () => {
  assert.equal(zenMinuteCoins(0, 0), 0, 'an idle minute pays nothing');
  assert.equal(zenMinuteCoins(3, 0), ZEN_COINS_PER_MINUTE);
  assert.equal(zenMinuteCoins(1, ZEN_COIN_CAP - 20), 20, 'the last payment stops at the cap');
  assert.equal(zenMinuteCoins(1, ZEN_COIN_CAP), 0);
  assert.equal(zenMinuteCoins(Number.NaN, 0), 0);
  assert.equal(zenMinuteCoins(2, Number.NaN), 0, 'a broken total pays nothing');
  let paid = 0;
  for (let minute = 0; minute < 60; minute++) paid += zenMinuteCoins(minute % 2, paid); // active every other minute
  assert.equal(paid, ZEN_COIN_CAP, 'an hour of play stops at the cap');
});

test('Zen timer uses the capped reward and the mode card says so', () => {
  const board = read('GameBoard.tsx');
  assert.ok(board.includes('zenMinuteCoins(zenPlacedRef.current - zenMarkRef.current, zenPaidRef.current)'));
  assert.ok(!board.includes('addCoins(50);'), 'no flat 50 coins a minute');
  assert.ok(read('GameModesSystem.tsx').includes('up to 500 a game'));
});

test('Grid contrast is wired to the board, with a style for both light and dark themes', () => {
  const board = read('GameBoard.tsx');
  assert.ok(board.includes('settings.gridContrast && "nx-grid-contrast"'));
  assert.ok(board.includes('"nx-empty-well"'));
  const css = read('index.css');
  assert.match(css, /\.nx-grid-contrast \.nx-empty-well \{[^}]*background-image[^}]*border-color/);
});
