/**
 * Read-only spawner check (Phase 2 verification). Builds crowded boards by random play, deals
 * trays on them and counts dead and repeated trays. Run: npx tsx scripts/spawner/check.ts [root]
 * where [root] is a checkout of the game (default: this one), so an older commit can be compared.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(new URL(import.meta.url).pathname), '../..'));
const E = await import(pathToFileURL(path.join(root, 'src/GameEngine.ts')).href);
const P = await import(pathToFileURL(path.join(root, 'src/PRNG.ts')).href);

// Our own seeded stream for building boards, so both checkouts are measured on the same boards
let s = 0x12345;
const rand = () => { s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0; return (s >>> 8) / 16777216; };

const area = (b: any) => b.grid.flat().filter(Boolean).length;
const fitsNow = (g: number[][], b: any) => {
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g.length; c++) if (E.canPlaceBlock(g, b, r, c)) return true;
  return false;
};

/** Random play with random catalogue pieces until the board is about `fill` full. */
function crowdedBoard(n: number, fill: number): number[][] {
  for (;;) {
    let g = E.createEmptyGrid(n);
    const shapes = E.BASE_SHAPES.filter((sh: any) => !sh.minGridSize || n >= sh.minGridSize);
    for (let step = 0; step < 400; step++) {
      const filled = g.flat().filter((v: number) => v !== 0).length;
      if (filled >= fill * n * n) return g;
      const sh = shapes[Math.floor(rand() * shapes.length)];
      const b = { ...sh, id: 'b' };
      const spots: [number, number][] = [];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (E.canPlaceBlock(g, b, r, c)) spots.push([r, c]);
      if (!spots.length) continue;
      const [r, c] = spots[Math.floor(rand() * spots.length)];
      g = E.checkLines(E.placeBlock(g, b, r, c)).grid;
    }
  }
}

function measure(label: string, n: number, boards: number, seeded: boolean) {
  let deadNow = 0, longBar = 0, triple = 0, unfair = 0, worst = 0;
  const times: number[] = [];
  for (let i = 0; i < boards; i++) {
    const g = crowdedBoard(n, 0.72);
    if (seeded) P.setUsePRNG(true, 20261214 + i); else P.setUsePRNG(false);
    const t0 = performance.now();
    const tray = E.getRandomBlocks(3, g, false, 0);
    const dt = performance.now() - t0;
    times.push(dt); worst = Math.max(worst, dt);
    if (tray.some((b: any) => !fitsNow(g, b))) deadNow++;
    if (tray.some((b: any) => Math.max(b.grid.length, b.grid[0].length) >= 4)) longBar++;
    const keys = tray.map((b: any) => JSON.stringify(b.grid) + b.type);
    if (keys[0] === keys[1] && keys[1] === keys[2]) triple++;
    if (E.isTrayFair && !E.isTrayFair(g, tray)) unfair++;
  }
  P.setUsePRNG(false);
  times.sort((a, b) => a - b);
  const pct = (x: number) => `${((100 * x) / boards).toFixed(1)}%`;
  console.log(`${label} ${n}x${n} crowded x${boards}: piece with nowhere to go now ${pct(deadNow)}, 4+ bar ${pct(longBar)}, ` +
    `not playable in any order ${E.isTrayFair ? pct(unfair) : 'n/a'}, triple-identical ${triple}, ` +
    `p99 ${times[Math.floor(boards * 0.99)].toFixed(1)} ms, worst ${worst.toFixed(1)} ms`);
}

function emptyBoardTriples(n: number, deals: number, seeded: boolean) {
  let triple = 0;
  P.setUsePRNG(seeded, 20261214);
  for (let i = 0; i < deals; i++) {
    const tray = E.getRandomBlocks(3, E.createEmptyGrid(n), false, 0);
    const keys = tray.map((b: any) => JSON.stringify(b.grid) + b.type);
    if (keys[0] === keys[1] && keys[1] === keys[2]) triple++;
  }
  P.setUsePRNG(false);
  console.log(`${seeded ? 'seeded' : 'normal'} empty ${n}x${n} x${deals}: triple-identical trays ${triple}`);
}

const boards = Number(process.env.BOARDS ?? 3000);
const deals = Number(process.env.DEALS ?? 20000);
console.log(`checkout: ${root}`);
for (const n of [8, 10]) measure('normal', n, boards, false);
measure('seeded', 8, Math.min(boards, 1000), true);
emptyBoardTriples(8, deals, false);
emptyBoardTriples(8, deals, true);
