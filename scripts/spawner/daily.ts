/**
 * Read-only Daily check. A simple greedy bot plays whole Daily runs (one per seed) and, for every
 * tray it is dealt, notes how full the board was and whether the tray had a piece that fits nowhere
 * or could not be played out in any order. Each run's replay is then checked with the replay
 * validator, so the numbers come from runs the game itself would accept.
 *   npx tsx scripts/spawner/daily.ts [root] [size=8] [seeds=300]
 * [root] is a checkout of the game (default: this one), so an older commit can be compared.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(new URL(import.meta.url).pathname), '../..'));
const size = Number(process.argv[3] ?? 8);
const seeds = Number(process.argv[4] ?? 300);
const E = await import(pathToFileURL(path.join(root, 'src/GameEngine.ts')).href);
const P = await import(pathToFileURL(path.join(root, 'src/PRNG.ts')).href);
const R = await import(pathToFileURL(path.join(root, 'src/ReplayValidator.ts')).href);

const CROWDED = 0.6;
const fitsNow = (g: number[][], b: any) => {
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g.length; c++) if (E.canPlaceBlock(g, b, r, c)) return true;
  return false;
};
const filled = (g: number[][]) => g.flat().filter(v => v !== 0).length / (g.length * g.length);

/** Lines first, then a compact board with few closed holes and room for big pieces. */
function rate(after: number[][], lines: number): number {
  const n = after.length;
  let s = lines * 100;
  let holes = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (after[r][c]) continue;
    let closed = 0;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n || after[rr][cc]) closed++;
    }
    if (closed === 4) holes++;
    else if (closed === 3) s -= 4;
  }
  s -= holes * 25;
  s -= filled(after) * 60;
  // room for a 3x3 and a 5-long bar
  for (const [h, w, bonus] of [[3, 3, 15], [1, 5, 8], [5, 1, 8]]) {
    let ok = false;
    for (let r = 0; r + h <= n && !ok; r++) for (let c = 0; c + w <= n && !ok; c++) {
      let free = true;
      for (let i = 0; i < h && free; i++) for (let j = 0; j < w && free; j++) if (after[r + i][c + j]) free = false;
      ok = free;
    }
    if (ok) s += bonus;
  }
  return s;
}


const BEAM = 8;
/** Plans the rest of the tray with a small beam search and returns its first move. A plan that
 *  places every piece beats one that gets stuck; among those, the best board wins. */
function planTray(grid: number[][], tray: any[]): { i: number; r: number; c: number } | null {
  type Node = { g: number[][]; left: number[]; lines: number; first: { i: number; r: number; c: number } | null; s: number };
  let beam: Node[] = [{ g: grid, left: tray.map((b, i) => (b ? i : -1)).filter(i => i >= 0), lines: 0, first: null, s: 0 }];
  let best: Node | null = null;
  const depth = beam[0].left.length;
  for (let d = 0; d < depth; d++) {
    const next: Node[] = [];
    for (const node of beam) {
      for (const i of node.left) {
        const b = tray[i];
        const seen = new Set<string>();
        for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
          if (!E.canPlaceBlock(node.g, b, r, c)) continue;
          const placed = E.placeBlock(node.g, b, r, c);
          const { grid: after, clearedRows, clearedCols } = E.checkLines(placed);
          const key = after.map((row: number[]) => row.map(v => (v ? 1 : 0)).join('')).join('|') + i;
          if (seen.has(key)) continue;
          seen.add(key);
          const lines = node.lines + clearedRows.length + clearedCols.length;
          next.push({ g: after, left: node.left.filter(k => k !== i), lines, first: node.first ?? { i, r, c }, s: rate(after, lines) });
        }
      }
    }
    if (!next.length) break;
    next.sort((a, b) => b.s - a.s);
    beam = next.slice(0, BEAM);
    best = beam[0];
  }
  return best?.first ?? null;
}

type TrayNote = { fill: number; deadNow: boolean; unplayable: boolean };

function playRun(seed: number) {
  P.setUsePRNG(true, seed);
  const dealVersion = P.getPRNGState().dealVersion;
  let grid = E.createEmptyGrid(size);
  let tray: any[] = E.getRandomBlocks(3, grid, false, 0);
  const trays: TrayNote[] = [];
  const note = () => trays.push({ fill: filled(grid), deadNow: tray.some(b => b && !fitsNow(grid, b)), unplayable: !E.isTrayFair(grid, tray) });
  note();
  let score = 0, combo = 0, turns = 0, momentum = 0, pressure = 0, multiplier = { active: false, duration: 0 };
  const actions: any[] = [];
  for (let t = 0; t < 5000; t++) {
    const plan = planTray(grid, tray);
    if (!plan) break;
    const { i, r, c } = plan;
    const ev = E.evaluatePlacementMove({ grid, block: tray[i], row: r, col: c, gridSize: size, gameMode: 'daily', comboCount: combo, turnsPlayed: turns, momentum, pressure, sessionTime: 0, multiplier });
    if (!ev.valid) break;
    actions.push({ r, c, blockId: tray[i].id, slotIndex: i, timestamp: t, scoreDelta: ev.pointsEarned });
    tray[i] = null;
    grid = ev.finalGrid; score += ev.pointsEarned; combo = ev.newCombo; turns = ev.newTurnsPlayed;
    momentum = ev.newMomentum; pressure = ev.newPressure; multiplier = ev.newMultiplier;
    if (tray.every(b => b === null)) { tray = E.getRandomBlocks(3, grid, false, momentum); note(); }
  }
  P.setUsePRNG(false);
  const check = R.validateDailyReplayDetailed(seed, actions, score, size, 'daily', undefined, dealVersion);
  const stuck = tray.filter(b => b).map(b => `${b.grid.flat().filter(Boolean).length}sq ${b.grid.length}x${b.grid[0].length}`);
  return { score, pieces: actions.length, trays, valid: check.valid, reason: check.reason, endFill: filled(grid), stuck };
}

const runs = [];
for (let i = 0; i < seeds; i++) runs.push(playRun(20270101 + i * 37));
const all = runs.flatMap(r => r.trays);
const crowded = all.filter(t => t.fill >= CROWDED);
const pct = (x: number, n: number) => `${n ? ((100 * x) / n).toFixed(1) : '0.0'}%`;
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
console.log(`checkout: ${root}`);
console.log(`Daily ${size}x${size}, ${seeds} seeds, deal version ${P.getPRNGState().dealVersion}`);
console.log(`  replays valid: ${runs.filter(r => r.valid).length}/${runs.length}${runs.find(r => !r.valid) ? ` (first fail: ${runs.find(r => !r.valid)!.reason})` : ''}`);
console.log(`  pieces placed per run: median ${median(runs.map(r => r.pieces))}, mean ${mean(runs.map(r => r.pieces)).toFixed(1)}`);
console.log(`  score per run: median ${median(runs.map(r => r.score))}, mean ${mean(runs.map(r => r.score)).toFixed(0)}`);
console.log(`  all trays (${all.length}): piece with nowhere to go ${pct(all.filter(t => t.deadNow).length, all.length)}, not playable in any order ${pct(all.filter(t => t.unplayable).length, all.length)}`);
for (const [lo, hi] of [[0, 0.4], [0.4, 0.6]]) {
  const b = all.filter(t => t.fill >= lo && t.fill < hi);
  console.log(`  trays on boards ${lo * 100}-${hi * 100}% full (${b.length}): piece with nowhere to go ${pct(b.filter(t => t.deadNow).length, b.length)}, not playable in any order ${pct(b.filter(t => t.unplayable).length, b.length)}`);
}
console.log(`  trays on boards ${CROWDED * 100}%+ full (${crowded.length}): piece with nowhere to go ${pct(crowded.filter(t => t.deadNow).length, crowded.length)}, not playable in any order ${pct(crowded.filter(t => t.unplayable).length, crowded.length)}`);
console.log(`  board fill when the run ended: median ${(100 * median(runs.map(r => r.endFill))).toFixed(0)}%`);
const stuck = new Map<string, number>();
for (const r of runs) for (const k of new Set(r.stuck)) stuck.set(k, (stuck.get(k) ?? 0) + 1);
console.log(`  pieces left stuck at the end (runs): ${[...stuck].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', ')}`);
