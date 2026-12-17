import test from 'node:test';
import assert from 'node:assert/strict';
import {
  comboBonusPoints,
  COMBO_BONUS_CAP,
  createEmptyGrid,
  evaluatePlacementMove,
  POINT_SCALE,
  type BlockShape,
} from '../GameEngine';

const shown = (combo: number) => comboBonusPoints(combo) / POINT_SCALE;

/** One-line clear on an 8×8 board (a stray square stops a board clear), with the streak so far. */
const clearOne = (comboCount: number, extra: Partial<Parameters<typeof evaluatePlacementMove>[0]> = {}) => {
  const grid = createEmptyGrid(8);
  for (let c = 1; c < 8; c++) grid[0][c] = 1;
  grid[7][7] = 1;
  const block: BlockShape = { id: 'b', grid: [[1]], color: 1, rarity: 'common', type: 'standard' } as BlockShape;
  return evaluatePlacementMove({
    grid, block, row: 0, col: 0, gridSize: 8, gameMode: 'classic', comboCount,
    turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0, multiplier: { active: false, duration: 0 },
    ...extra,
  });
};

test('Combo bonus doubles each step: 10, 20, 40, 80, then 100 per clear', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 12, 50].map(shown), [0, 10, 20, 40, 80, 100, 100, 100, 100]);
  assert.equal(shown(0), 0);
});

test('Combo bonus never shrinks as the streak grows and stops at the cap', () => {
  let prev = 0;
  for (let n = 1; n <= 200; n++) {
    const v = shown(n);
    assert.ok(v >= prev, `combo ${n}`);
    assert.ok(v <= COMBO_BONUS_CAP, `combo ${n}`);
    prev = v;
  }
});

test('Combo bonus is safe for bad or huge inputs', () => {
  for (const bad of [NaN, -5, Infinity, -Infinity]) assert.equal(comboBonusPoints(bad), 0);
  assert.equal(shown(1e300), COMBO_BONUS_CAP);
  const r = clearOne(1e300);
  assert.equal(Number.isSafeInteger(r.pointsEarned), true);
});

test('A clear scores the new combo bonus on top of the line and square points', () => {
  // 10 for the line, 1 for the square
  assert.equal(clearOne(0).pointsEarned, 11);
  assert.equal(clearOne(1).pointsEarned, 11 + 10);
  assert.equal(clearOne(2).pointsEarned, 11 + 20);
  assert.equal(clearOne(3).pointsEarned, 11 + 40);
  assert.equal(clearOne(4).pointsEarned, 11 + 80);
  assert.equal(clearOne(5).pointsEarned, 11 + 100);
  assert.equal(clearOne(40).pointsEarned, 11 + 100);
});

test('A 5-clear streak now scores 150 bonus points, up from 50', () => {
  let bonus = 0;
  for (let combo = 0; combo < 5; combo++) bonus += clearOne(combo).pointsEarned - 11;
  assert.equal(bonus, 10 + 20 + 40 + 80);
});

test('Combo scoring is deterministic, so Daily and Weekly scores stay comparable', () => {
  for (const mode of ['daily', 'weekly', 'classic']) {
    const a = clearOne(3, { gameMode: mode });
    const b = clearOne(3, { gameMode: mode });
    assert.equal(a.pointsEarned, b.pointsEarned, mode);
  }
});

test('A score multiplier still doubles the clear, combo bonus included (unchanged rule)', () => {
  const plain = clearOne(4);
  const doubled = clearOne(4, { multiplier: { active: true, duration: 2 } });
  // line 10 + combo 80 doubled, square point not doubled
  assert.equal(doubled.pointsEarned - plain.pointsEarned, 10 + 80);
});

test('A move without a clear ends the streak and earns no combo bonus', () => {
  const grid = createEmptyGrid(8);
  const block: BlockShape = { id: 'b', grid: [[1]], color: 1, rarity: 'common', type: 'standard' } as BlockShape;
  const r = evaluatePlacementMove({
    grid, block, row: 3, col: 3, gridSize: 8, gameMode: 'classic', comboCount: 6,
    turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0, multiplier: { active: false, duration: 0 },
  });
  assert.equal(r.newCombo, 0);
  assert.equal(r.pointsEarned, 1);
});
