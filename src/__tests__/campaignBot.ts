// A simple greedy player for campaign stages, used to check that every stage can be cleared
// inside its move limit. It is not clever: it clears lines when it can, keeps the board
// compact, and aims at obstacles on obstacle stages. A real player does better.
import {
  advanceCampaignObstacles, bombTimer, canPlaceBlock, checkLines, evaluatePlacementMove, getRandomBlocks,
  isCampaignGoalMet, isObstacleCell, VINE_CELL_VALUE, KEY_CELL_VALUE, HOURGLASS_CELL_VALUE,
  findBrokenObstacles, movesBackFor, countObstaclesCleared, type BlockShape, type CampaignStageConfig,
} from '../GameEngine';
import { setUsePRNG } from '../PRNG';

function placeQuick(grid: number[][], b: BlockShape, r0: number, c0: number): number[][] {
  const g = grid.map(row => row.slice());
  for (let r = 0; r < b.grid.length; r++) for (let c = 0; c < b.grid[r].length; c++) if (b.grid[r][c]) g[r0 + r][c0 + c] = b.color || 1;
  return g;
}

function rate(grid: number[][], b: BlockShape, r0: number, c0: number, aimObstacles: boolean): number {
  const size = grid.length;
  const placed = placeQuick(grid, b, r0, c0);
  const { grid: after, clearedRows, clearedCols } = checkLines(placed);
  const lines = clearedRows.length + clearedCols.length;
  let score = lines * 100;
  if (aimObstacles) {
    let before = 0, left = 0;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      if (isObstacleCell(grid[r][c])) before++;
      if (isObstacleCell(after[r][c])) left++;
    }
    score += (before - left) * 60;
    // fill rows and columns that hold obstacles
    for (let r = 0; r < size; r++) if (grid[r].some(isObstacleCell)) score += placed[r].filter(Boolean).length * 0.6;
  }
  // On every goal: defuse bombs (sooner the closer they are to 0) and cut vines back
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    const v0 = grid[r][c];
    if (after[r][c] !== 0 || v0 === 0) continue;
    const t = bombTimer(v0);
    if (t > 0) score += 90 + (10 - t) * 25;
    else if (v0 === VINE_CELL_VALUE) score += 45;
    else if (v0 === KEY_CELL_VALUE) score += 120; // opens every lock
    else if (v0 === HOURGLASS_CELL_VALUE) score += 40; // moves back
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === KEY_CELL_VALUE) {
        // work towards the key's row or column
        const rowFill = placed[r].filter(Boolean).length, colFill = placed.reduce((n, row) => n + (row[c] ? 1 : 0), 0);
        score += Math.max(rowFill, colFill) * 4;
      }
      const t = bombTimer(grid[r][c]);
      if (t > 0) {
        // fill the bomb's row or column, the fuller one first
        const rowFill = placed[r].filter(Boolean).length, colFill = placed.reduce((n, row) => n + (row[c] ? 1 : 0), 0);
        score += Math.max(rowFill, colFill) * (11 - t) * 1.2;
      }
    }
  }
  // compactness: touching walls and filled squares, few lonely holes
  for (let r = 0; r < b.grid.length; r++) for (let c = 0; c < b.grid[r].length; c++) {
    if (!b.grid[r][c]) continue;
    const R = r0 + r, C = c0 + c;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = R + dr, cc = C + dc;
      if (rr < 0 || cc < 0 || rr >= size || cc >= size || after[rr][cc]) score += 2;
    }
  }
  let holes = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    if (after[r][c]) continue;
    let closed = 0;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= size || cc >= size || after[rr][cc]) closed++;
    }
    if (closed === 4) holes++;
  }
  // keep room for the big pieces: a 3x3 square and 5-long bars
  let room = 0;
  for (const [h, w] of [[3, 3], [1, 5], [5, 1], [2, 2]]) {
    let fits = false;
    for (let r = 0; r + h <= size && !fits; r++) for (let c = 0; c + w <= size && !fits; c++) {
      let ok = true;
      for (let y = 0; y < h && ok; y++) for (let x = 0; x < w && ok; x++) if (after[r + y][c + x]) ok = false;
      if (ok) fits = true;
    }
    if (fits) room += h * w === 9 ? 40 : 18;
  }
  return score - holes * 12 + room;
}

type Move = { i: number; r: number; c: number; v: number };
function candidates(grid: number[][], tray: BlockShape[], aim: boolean): Move[] {
  const out: Move[] = [];
  for (let i = 0; i < tray.length; i++) {
    const b = tray[i];
    for (let r = 0; r <= grid.length - b.grid.length; r++) for (let c = 0; c <= grid.length - b.grid[0].length; c++) {
      if (canPlaceBlock(grid, b, r, c)) out.push({ i, r, c, v: rate(grid, b, r, c, aim) });
    }
  }
  return out.sort((a, b) => b.v - a.v);
}

/** Best next move, looking one placement further inside the same tray. */
function chooseMove(grid: number[][], tray: BlockShape[], aim: boolean): Move | null {
  const first = candidates(grid, tray, aim);
  if (first.length === 0) return null;
  if (tray.length === 1) return first[0];
  let best: Move | null = null, bestTotal = -Infinity;
  for (const m of first.slice(0, 8)) {
    const after = checkLines(placeQuick(grid, tray[m.i], m.r, m.c)).grid;
    const rest = tray.filter((_, k) => k !== m.i);
    const next = candidates(after, rest, aim)[0];
    const total = m.v + (next ? next.v : -500); // a dead end is very bad
    if (total > bestTotal) { bestTotal = total; best = m; }
  }
  return best;
}

/** Seeded stand-in for Math.random, so the real dealer (with its fit checks) is repeatable. */
function withSeededRandom<T>(seed: number, fn: () => T): T {
  const real = Math.random;
  let s = (seed * 2654435761 + 12345) >>> 0;
  Math.random = () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return s / 4294967296; };
  try { return fn(); } finally { Math.random = real; }
}

export function playStage(cfg: CampaignStageConfig, seed: number, cap = 600): { won: boolean; moves: number } {
  setUsePRNG(false);
  return withSeededRandom(seed, () => {
    let grid = cfg.initialGrid.map(r => r.slice());
    let score = 0, lines = 0, combo = 0, bestCombo = 0, turns = 0, moves = 0, placedCount = 0;
    let tray: BlockShape[] = [];
    let vineMoves = 0, obstaclesBroken = 0;
    const aim = cfg.goal.kind === 'obstacles';
    while (placedCount < cap) {
      if (tray.length === 0) tray = getRandomBlocks(3, grid, false);
      const best = chooseMove(grid, tray, aim);
      if (!best) return { won: false, moves };
      const res = evaluatePlacementMove({
        grid, block: tray[best.i], row: best.r, col: best.c, gridSize: grid.length, gameMode: 'level',
        comboCount: combo, turnsPlayed: turns, momentum: 0, pressure: 0, sessionTime: 0,
        multiplier: { active: false, duration: 0 },
      });
      const back = movesBackFor(findBrokenObstacles(grid, res.finalGrid)); // hourglasses
      // the game counts breaks before bombs tick and vines grow, so new obstacles never undo progress
      obstaclesBroken += countObstaclesCleared(grid, res.finalGrid);
      const tick = advanceCampaignObstacles(grid, res.finalGrid, vineMoves, cfg.stage * 977 + placedCount + 1, cfg.vineEvery);
      grid = tick.grid; vineMoves = tick.vineMoves; score += res.pointsEarned; lines += res.linesCleared;
      combo = res.newCombo; bestCombo = Math.max(bestCombo, combo); turns = res.newTurnsPlayed;
      tray.splice(best.i, 1);
      moves += 1 - back;
      placedCount++;
      if (isCampaignGoalMet(cfg, { score, lines, bestCombo, grid, obstaclesBroken })) return { won: true, moves };
    }
    return { won: false, moves };
  });
}
