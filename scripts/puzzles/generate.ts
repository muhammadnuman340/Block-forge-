// Makes Puzzle lab puzzles 31-100 and writes src/puzzleData.ts. Run: npm run puzzles
//
// Each puzzle is built backwards from a solution on a 6x6 core: start from the last state, then for
// each of the 3 moves (last first) pick lines that were just cleared and a piece that completed
// them. That gives a puzzle with a known answer. The solver (puzzleOrdersThatWork) then checks it
// on 6x6, 8x8 and 10x10 and counts how many of the 6 orders of the pieces can win:
//   Master (31-65): at least one order fails on every board size.
//   Genius (66-100): at most two orders work on every board size.
// The same seed always gives the same puzzles.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  BASE_SHAPES, EXTRA_SHAPES, PUZZLE_CORE, buildGeneratedPuzzle, puzzleOrdersThatWork, type PuzzleDefinition,
} from '../../src/GameEngine';
import type { GeneratedPuzzle } from '../../src/puzzleData';

const N = PUZZLE_CORE;
const MASTER = 35, GENIUS = 35;
let seed = 20261211;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];

// Shapes from the game's own piece list that fit the 6x6 board (no single block: too easy to slot in).
const SHAPES = [...BASE_SHAPES, ...EXTRA_SHAPES]
  .filter(s => !s.minGridSize && s.grid.flat().filter(Boolean).length >= 2)
  .map(s => s.grid);

type Line = { kind: 'r' | 'c'; i: number };
const lineCells = (l: Line): number[] => Array.from({ length: N }, (_, k) => (l.kind === 'r' ? l.i * N + k : k * N + l.i));
const ALL_LINES: Line[] = [...Array.from({ length: N }, (_, i) => ({ kind: 'r' as const, i })), ...Array.from({ length: N }, (_, i) => ({ kind: 'c' as const, i }))];
const key = (l: Line) => `${l.kind}${l.i}`;
const fullLines = (cells: Set<number>) => ALL_LINES.filter(l => lineCells(l).every(x => cells.has(x)));

function pieceCells(shape: number[][], r: number, c: number): number[] | null {
  const out: number[] = [];
  for (let i = 0; i < shape.length; i++) for (let j = 0; j < shape[i].length; j++) {
    if (!shape[i][j]) continue;
    if (r + i >= N || c + j >= N) return null;
    out.push((r + i) * N + c + j);
  }
  return out;
}

function candidate(): GeneratedPuzzle | null {
  // Final state: a few leftover blocks that are not part of any line.
  let state = new Set<number>();
  const leftovers = Math.floor(rnd() * 4);
  for (let k = 0; k < leftovers; k++) state.add(Math.floor(rnd() * N * N));
  if (fullLines(state).length) return null;
  const used = new Set<string>();
  const tray: number[][][] = [];
  let lastPiece: number[] = [];
  for (let step = 3; step >= 1; step--) {
    let done = false;
    for (let attempt = 0; attempt < 60 && !done; attempt++) {
      const open = ALL_LINES.filter(l => !used.has(key(l)) && lineCells(l).every(x => !state.has(x)));
      // Prefer lines over the next piece's squares: that piece can only go there after this clear.
      const near = open.filter(l => lineCells(l).some(x => lastPiece.includes(x)));
      const count = rnd() < 0.55 ? 1 : 2;
      const lines: Line[] = [];
      for (let k = 0; k < count; k++) {
        const pool = (k === 0 && near.length && rnd() < 0.8 ? near : open).filter(l => !lines.some(m => key(m) === key(l)));
        if (pool.length) lines.push(pick(pool));
      }
      if (!lines.length) break;
      const lineSet = new Set(lines.flatMap(lineCells));
      const before = new Set([...state, ...lineSet]);
      const shape = pick(SHAPES);
      const spots: number[][] = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const cells = pieceCells(shape, r, c);
        if (!cells || !cells.every(x => before.has(x))) continue;
        const prev = new Set([...before].filter(x => !cells.includes(x)));
        const fullBefore = fullLines(before).map(key).sort().join();
        if (fullBefore !== lines.map(key).sort().join()) continue;
        if (fullLines(prev).length) continue;
        spots.push(cells);
      }
      if (!spots.length) continue;
      const cells = pick(spots);
      state = new Set([...before].filter(x => !cells.includes(x)));
      lines.forEach(l => used.add(key(l)));
      tray.unshift(shape);
      lastPiece = cells;
      done = true;
    }
    if (!done) return null;
  }
  const rows = [...used].filter(k => k[0] === 'r').map(k => +k.slice(1)).sort((a, b) => a - b);
  const cols = [...used].filter(k => k[0] === 'c').map(k => +k.slice(1)).sort((a, b) => a - b);
  // Shuffle the tray so the answer is not simply left to right.
  for (let i = tray.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [tray[i], tray[j]] = [tray[j], tray[i]]; }
  const core = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => (state.has(r * N + c) ? '1' : '0')).join(''));
  return { core, rows, cols, tray, lines: used.size, orders: [0, 0, 0] };
}

function definition(p: GeneratedPuzzle, size: number): PuzzleDefinition {
  const b = buildGeneratedPuzzle(p, size, '');
  return {
    stage: 0, name: '', description: '', moveLimit: b.tray.length, targetLines: b.targetLines, gridSize: size, initialGrid: b.grid,
    tray: b.tray.map((g, i) => ({ id: `g${i}`, grid: g, color: 1, rarity: 'common', type: 'standard' })),
  };
}

function measure(p: GeneratedPuzzle): boolean {
  for (const [k, size] of [6, 8, 10].entries()) {
    const sols = puzzleOrdersThatWork(definition(p, size));
    // Every piece has to be used: no order may win in fewer than 3 moves.
    if (!sols.length || sols.some(s => s.moves.length < 3)) return false;
    p.orders[k] = sols.length;
  }
  return true;
}

const master: GeneratedPuzzle[] = [], genius: GeneratedPuzzle[] = [];
const seen = new Set<string>();
let tries = 0;
while ((master.length < MASTER || genius.length < GENIUS) && tries < 400000) {
  tries++;
  const p = candidate();
  if (!p || p.lines < 3) continue;
  const id = p.core.join('') + JSON.stringify(p.tray);
  if (seen.has(id)) continue;
  seen.add(id);
  if (!measure(p)) continue;
  const most = Math.max(...p.orders);
  if (most <= 2 && p.lines >= 4 && genius.length < GENIUS) genius.push(p);
  else if (most < 6 && most > 2 && master.length < MASTER) master.push(p);
}
if (master.length < MASTER || genius.length < GENIUS) throw new Error(`Only ${master.length} master and ${genius.length} genius after ${tries} tries`);

// Easier first inside each tier: more orders that work, then fewer lines.
const ease = (a: GeneratedPuzzle, b: GeneratedPuzzle) =>
  b.orders.reduce((x, y) => x + y) - a.orders.reduce((x, y) => x + y) || a.lines - b.lines;
master.sort(ease); genius.sort(ease);

const all = [...master, ...genius];
const body = all.map(p => `  { core: ${JSON.stringify(p.core)}, rows: ${JSON.stringify(p.rows)}, cols: ${JSON.stringify(p.cols)}, tray: ${JSON.stringify(p.tray)}, lines: ${p.lines}, orders: ${JSON.stringify(p.orders)} },`).join('\n');
const out = fileURLToPath(new URL('../../src/puzzleData.ts', import.meta.url));
writeFileSync(out, `// Generated by scripts/puzzles/generate.ts (npm run puzzles). Do not edit by hand.
// Puzzles 31-100 of the Puzzle lab. Each is a 6x6 core ('1' = filled) placed in the middle of the
// board; rows and cols are the core's target lines, which run across the whole board.

export interface GeneratedPuzzle {
  core: string[];
  rows: number[];
  cols: number[];
  tray: number[][][];
  lines: number;
  /** How many of the 6 orders of the pieces can win, on 6x6, 8x8 and 10x10. */
  orders: [number, number, number];
}

export const GENERATED_PUZZLES: GeneratedPuzzle[] = [
${body}
];
`);
console.log(`Wrote ${all.length} puzzles (${master.length} master, ${genius.length} genius) after ${tries} tries.`);
