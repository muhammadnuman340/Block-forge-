// Game Engine logic for 8x8 block puzzle

export type CellValue = number; // 0 = empty, 1-6 = colors, 7+ = specials

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type BlockType = 'standard' | 'bomb' | 'gold' | 'multiplier';

export interface BlockShape {
  id: string;
  grid: number[][]; // e.g. [[1, 1], [1, 1]] for a 2x2 square
  color: number;
  rarity?: Rarity;
  type?: BlockType;
  minGridSize?: number;
  maxGridSize?: number;
}

export const GRID_SIZE = 10;

// Fallback block styles (themes normally supply 1-6) and the special blocks 7-9, all NumanX tokens.
export const COLORS = [
  'bg-transparent',
  'bg-accent border-2 border-ink rounded-cell block-pop',
  'bg-ink border-2 border-ink rounded-cell block-pop',
  'bg-surface border-2 border-ink rounded-cell block-pop',
  'bg-accent nx-block-grid border-2 border-ink rounded-cell block-pop',
  'bg-accent-soft border-2 border-ink rounded-cell block-pop',
  'bg-surface nx-block-stripes border-2 border-ink rounded-cell block-pop',
  // Specials: bomb (coral, a bonus), gold (tangerine, like coins), x2 (violet). Each also has a text badge.
  'bg-coral-soft border-2 border-ink rounded-cell block-pop',
  'bg-tangerine-soft border-2 border-ink rounded-cell block-pop',
  'bg-violet-soft border-2 border-ink rounded-cell block-pop',
];

export const BASE_SHAPES: Omit<BlockShape, 'id'>[] = [
  // 1x1
  { grid: [[1]], color: 1, rarity: 'common', type: 'standard' },
  // 1x2 and 2x1
  { grid: [[1, 1]], color: 2, rarity: 'common', type: 'standard' },
  { grid: [[1], [1]], color: 2, rarity: 'common', type: 'standard' },
  // 1x3 and 3x1
  { grid: [[1, 1, 1]], color: 3, rarity: 'common', type: 'standard' },
  { grid: [[1], [1], [1]], color: 3, rarity: 'common', type: 'standard' },
  // 1x4 and 4x1
  { grid: [[1, 1, 1, 1]], color: 4, rarity: 'rare', type: 'standard' },
  { grid: [[1], [1], [1], [1]], color: 4, rarity: 'rare', type: 'standard' },
  // 1x5 and 5x1
  { grid: [[1, 1, 1, 1, 1]], color: 5, rarity: 'epic', type: 'standard' },
  { grid: [[1], [1], [1], [1], [1]], color: 5, rarity: 'epic', type: 'standard' },
  // Squares
  { grid: [[1, 1], [1, 1]], color: 2, rarity: 'common', type: 'standard' },
  { grid: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], color: 6, rarity: 'rare', type: 'standard' },
  // L Shapes
  { grid: [[1, 0], [1, 1]], color: 3, rarity: 'common', type: 'standard' },
  { grid: [[0, 1], [1, 1]], color: 4, rarity: 'common', type: 'standard' },
  { grid: [[1, 1], [1, 0]], color: 5, rarity: 'common', type: 'standard' },
  { grid: [[1, 1], [0, 1]], color: 1, rarity: 'common', type: 'standard' },
  // Big L
  { grid: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], color: 2, rarity: 'rare', type: 'standard' },
  { grid: [[0, 0, 1], [0, 0, 1], [1, 1, 1]], color: 3, rarity: 'rare', type: 'standard' },
  { grid: [[1, 1, 1], [1, 0, 0], [1, 0, 0]], color: 4, rarity: 'rare', type: 'standard' },
  { grid: [[1, 1, 1], [0, 0, 1], [0, 0, 1]], color: 5, rarity: 'rare', type: 'standard' },
  // T Shapes
  { grid: [[1, 1, 1], [0, 1, 0]], color: 6, rarity: 'common', type: 'standard' },
  { grid: [[0, 1, 0], [1, 1, 1]], color: 1, rarity: 'common', type: 'standard' },
  { grid: [[1, 0], [1, 1], [1, 0]], color: 2, rarity: 'common', type: 'standard' },
  { grid: [[0, 1], [1, 1], [0, 1]], color: 3, rarity: 'common', type: 'standard' },
  // Zigzag (S/Z)
  { grid: [[0, 1, 1], [1, 1, 0]], color: 4, rarity: 'rare', type: 'standard' },
  { grid: [[1, 1, 0], [0, 1, 1]], color: 5, rarity: 'rare', type: 'standard' },
  { grid: [[1, 0], [1, 1], [0, 1]], color: 6, rarity: 'rare', type: 'standard' },
  { grid: [[0, 1], [1, 1], [1, 0]], color: 1, rarity: 'rare', type: 'standard' },
  // U shape
  { grid: [[1, 0, 1], [1, 1, 1]], color: 2, rarity: 'epic', type: 'standard' },
  { grid: [[1, 1, 1], [1, 0, 1]], color: 3, rarity: 'epic', type: 'standard' },
  { grid: [[1, 1], [0, 1], [1, 1]], color: 4, rarity: 'epic', type: 'standard' },
  { grid: [[1, 1], [1, 0], [1, 1]], color: 5, rarity: 'epic', type: 'standard' },
  // Cross mini
  { grid: [[0, 1, 0], [1, 1, 1], [0, 1, 0]], color: 6, rarity: 'epic', type: 'standard' },
  // Big blocks
  { grid: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]], color: 2, rarity: 'legendary', type: 'standard', minGridSize: 10 },
  { grid: [[0, 1, 0], [1, 1, 1], [0, 1, 0], [0, 1, 0]], color: 1, rarity: 'epic', type: 'standard', minGridSize: 8 },
  // Giant Lines
  { grid: [[1, 1, 1, 1, 1, 1]], color: 3, rarity: 'legendary', type: 'standard', minGridSize: 10 },
  { grid: [[1], [1], [1], [1], [1], [1]], color: 3, rarity: 'legendary', type: 'standard', minGridSize: 10 },
];

// Shapes added after launch. Seeded runs (Daily, weekly, replays) keep using BASE_SHAPES only,
// so a seed always produces the same pieces and old replays stay valid.
export const EXTRA_SHAPES: Omit<BlockShape, 'id'>[] = [
  // 4-block L and J (all 8 orientations)
  { grid: [[1, 0], [1, 0], [1, 1]], color: 6, rarity: 'common', type: 'standard' },
  { grid: [[0, 1], [0, 1], [1, 1]], color: 1, rarity: 'common', type: 'standard' },
  { grid: [[1, 1], [1, 0], [1, 0]], color: 2, rarity: 'common', type: 'standard' },
  { grid: [[1, 1], [0, 1], [0, 1]], color: 3, rarity: 'common', type: 'standard' },
  { grid: [[1, 1, 1], [1, 0, 0]], color: 4, rarity: 'common', type: 'standard' },
  { grid: [[1, 1, 1], [0, 0, 1]], color: 5, rarity: 'common', type: 'standard' },
  { grid: [[1, 0, 0], [1, 1, 1]], color: 6, rarity: 'common', type: 'standard' },
  { grid: [[0, 0, 1], [1, 1, 1]], color: 1, rarity: 'common', type: 'standard' },
  // Rectangles
  { grid: [[1, 1, 1], [1, 1, 1]], color: 4, rarity: 'rare', type: 'standard' },
  { grid: [[1, 1], [1, 1], [1, 1]], color: 5, rarity: 'rare', type: 'standard' },
];

export const SPECIAL_BLOCKS: Omit<BlockShape, 'id'>[] = [
  { grid: [[1]], color: 7, rarity: 'epic', type: 'bomb' }, // Bomb
  { grid: [[1]], color: 8, rarity: 'legendary', type: 'gold' }, // Gold
  { grid: [[1]], color: 9, rarity: 'epic', type: 'multiplier' }, // Multiplier
];

import { gameRandom, getPRNGState, DEAL_VERSION_LEGACY, DEAL_VERSION_V2 } from './PRNG';
import { isTrayPlayable, toFairnessPiece, piecesThatFitNow } from './game/trayFairness';
import { GENERATED_PUZZLES, type GeneratedPuzzle } from './puzzleData';
import { CAMPAIGN_STAR_BARS, CAMPAIGN_EXTRA_MOVES } from './campaignStarTable';

// --- Gentle start for new players ---
// The first few trays of a new player's first games use simpler pieces (up to 4 blocks, nothing
// wider or taller than 3), so beginners learn the rules before the big shapes arrive.
// Never applies to seeded runs, so Daily/weekly seeds and replays stay identical.
export const GENTLE_FIRST_GAMES = 3;
export const GENTLE_TRAYS_PER_GAME = 4;
const GENTLE_MODES = new Set(['classic', 'endless', 'zen']);
let gentleTraysLeft = 0;

export function isGentleStartEligible(gameMode: string, finishedGames: number): boolean {
  return GENTLE_MODES.has(gameMode) && finishedGames < GENTLE_FIRST_GAMES;
}
/** Call when a new game starts: grants gentle trays if eligible, otherwise turns them off. */
export function startGentleDeals(gameMode: string, finishedGames: number): void {
  gentleTraysLeft = isGentleStartEligible(gameMode, finishedGames) ? GENTLE_TRAYS_PER_GAME : 0;
}
export function stopGentleDeals(): void {
  gentleTraysLeft = 0;
}
export function getGentleTraysLeft(): number {
  return gentleTraysLeft;
}
const isGentleShape = (s: Omit<BlockShape, 'id'>) =>
  s.grid.flat().filter(Boolean).length <= 4 && s.grid.length <= 3 && s.grid[0].length <= 3;

/** How many times a dead tray is dealt again before the dealer repairs it piece by piece. */
export const FAIR_REDEALS = 12;
/** No tray holds the same shape more than this many times (deal version 2). */
export const MAX_SAME_SHAPE_PER_TRAY = 2;

// --- Seeded tray limits (deal version 3: Daily and Weekly) ---
// Seeded trays never look at the board, so every player gets the same pieces. These limits only
// change which shapes the shared stream can put together: a seeded tray holds at most one big
// piece, and the solid 3x3 and 4x4 squares come half as often. Big pieces were what ended most
// Daily runs (a 3x3 square or a 4x4 square with nowhere to go on a half-full board).
/** A piece this many squares or more counts as big. */
export const SEEDED_BIG_AREA = 5;
/** Big pieces allowed in one seeded tray. */
export const SEEDED_MAX_BIG_PER_TRAY = 1;
/** How likely the solid 3x3 and 4x4 squares are in seeded trays, against 1 for every other shape. */
export const SEEDED_SQUARE_WEIGHT = 0.5;

const isAnywhereBlock = (b: { type?: BlockType }) => b.type === 'bomb' || b.type === 'gold' || b.type === 'multiplier';
const blockToFairness = (b: { grid: number[][]; type?: BlockType }) => toFairnessPiece(b.grid, isAnywhereBlock(b));
const shapeArea = (s: { grid: number[][] }) => s.grid.flat().filter(Boolean).length;

/** True when the pieces can all be placed, in some order, on this board (lines clear between them). */
export function isTrayFair(grid: number[][], tray: ReadonlyArray<BlockShape | null>): boolean {
  if (!isValidSquareGrid(grid)) return true;
  return isTrayPlayable(grid, tray.map(b => (b ? blockToFairness(b) : null)), { isSticky: isObstacleCell }).playable;
}

/** 'ideal': every piece fits now and the tray can be played out; 'playable': it can be played
 *  out, but a piece only fits after a line clears; 'dead': no order works. */
export function trayVerdict(grid: number[][], tray: ReadonlyArray<BlockShape | null>): 'ideal' | 'playable' | 'dead' {
  if (!isValidSquareGrid(grid)) return 'ideal';
  const pieces = tray.map(b => (b ? blockToFairness(b) : null));
  if (!isTrayPlayable(grid, pieces, { isSticky: isObstacleCell }).playable) return 'dead';
  return piecesThatFitNow(grid, pieces).every(Boolean) ? 'ideal' : 'playable';
}

/**
 * Deals pieces for the tray.
 *
 * Deal version 2 (after 1.6.0, every mode): the tray is checked with a 3-piece search that tries every
 * order and lets lines clear between pieces, and each piece is checked against the board as it is
 * now. A tray that fails is dealt again. After FAIR_REDEALS tries the dealer settles for a tray
 * that works once lines clear, or, when none turned up, swaps pieces for smaller ones that work.
 * Crowded boards can still get a piece that has to wait for a clear, which keeps some tension.
 *
 * Seeded runs (Daily, Weekly) never look at the board: every tray comes straight from the shared
 * stream, so every player gets the same pieces in the same order however they play. They still get
 * version 2's limit of two of one shape per tray, and from deal version 3 at most one piece of
 * SEEDED_BIG_AREA+ squares per tray, with the solid 3x3 and 4x4 squares half as likely.
 *
 * Deal version 1 (Daily replays saved by 1.6.0 and earlier) deals exactly as before.
 */
export function getRandomBlocks(count: number, grid?: number[][], isEndless: boolean = false, momentum: number = 0): BlockShape[] {
  const prng = getPRNGState();
  const seeded = prng.usePRNG;
  if (seeded && prng.dealVersion === DEAL_VERSION_LEGACY) {
    return dealRandomBlocks(count, grid, isEndless, momentum, false, { legacy: true, rng: gameRandom, boardAware: false });
  }
  const gentle = !seeded && gentleTraysLeft > 0 && count >= 3;
  if (gentle) gentleTraysLeft--;
  const seededLimits = seeded && prng.dealVersion !== DEAL_VERSION_V2;
  let dealt = dealRandomBlocks(count, grid, isEndless, momentum, gentle, { legacy: false, rng: gameRandom, boardAware: !seeded, seededLimits });
  // Seeded trays are the same for every player, so the board never changes them.
  if (seeded || !isValidSquareGrid(grid)) return dealt;

  // Best: every piece fits right now and all three can go down in some order. Next best: all
  // three can go down in some order once lines clear. Re-deal until the best is found, keep the
  // first next-best as a fallback, and repair the tray only when neither turns up.
  let verdict = trayVerdict(grid, dealt);
  let fallback: BlockShape[] | null = verdict === 'playable' ? dealt : null;
  for (let attempt = 0; attempt < FAIR_REDEALS && verdict !== 'ideal' && dealt.length > 0; attempt++) {
    dealt = dealRandomBlocks(count, grid, isEndless, momentum, gentle, { legacy: false, rng: gameRandom, boardAware: true });
    verdict = trayVerdict(grid, dealt);
    if (verdict === 'playable' && !fallback) fallback = dealt;
  }
  if (verdict !== 'ideal' && dealt.length > 0) {
    dealt = fallback ?? repairTray(grid, dealt, gameRandom);
  }

  // Campaign boards hold obstacles that stay until a line clears them, so a big piece can fit
  // nowhere for many moves (a 4x4 on a striped 10x10). Swap any piece that fits nowhere now for
  // one that does. Boards without obstacles (every other mode) deal as before.
  if (grid.some(row => row.some(isObstacleCell))) {
    const fitsSomewhere = (b: BlockShape) => {
      for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid.length; c++) if (canPlaceBlock(grid, b, r, c)) return true;
      return false;
    };
    const fitting = [...BASE_SHAPES, ...EXTRA_SHAPES]
      .filter(s => (!s.minGridSize || grid.length >= s.minGridSize) && fitsSomewhere({ ...s, id: 'probe' } as BlockShape));
    if (fitting.length > 0) {
      dealt = dealt.map((b, i) => {
        if (fitsSomewhere(b)) return b;
        const pick = fitting[Math.floor(gameRandom() * fitting.length)];
        return { ...pick, id: `fit-${i}-${Math.floor(gameRandom() * 1e9).toString(36)}`, grid: pick.grid.map(r => [...r]) } as BlockShape;
      });
    }
  }
  return dealt;
}

/** True when one shape fills more than MAX_SAME_SHAPE_PER_TRAY slots. */
function tooManyOfOneShape(tray: ReadonlyArray<BlockShape>): boolean {
  const seen = new Map<string, number>();
  for (const b of tray) {
    const k = `${b.type ?? 'standard'}:${JSON.stringify(b.grid)}`;
    const c = (seen.get(k) ?? 0) + 1;
    if (c > MAX_SAME_SHAPE_PER_TRAY) return true;
    seen.set(k, c);
  }
  return false;
}

/**
 * Last resort when FAIR_REDEALS re-deals found no tray that works: swap pieces, last slot first, for the
 * largest small shape (up to 4 squares) that makes the tray playable. If the board is so full that
 * nothing works, at least the first piece fits now, as in 1.6.0.
 */
function repairTray(grid: number[][], tray: BlockShape[], rng: () => number): BlockShape[] {
  const size = grid.length;
  const pool = [...BASE_SHAPES, ...EXTRA_SHAPES]
    .filter(s => shapeArea(s) <= 4 && (!s.minGridSize || size >= s.minGridSize) && (!s.maxGridSize || size <= s.maxGridSize))
    .sort((a, b) => shapeArea(b) - shapeArea(a));
  const out = tray.map(b => ({ ...b, grid: b.grid.map(r => [...r]) }));
  const make = (s: Omit<BlockShape, 'id'>, i: number): BlockShape =>
    ({ ...s, id: `fair-${i}-${Math.floor(rng() * 1e9).toString(36)}`, grid: s.grid.map(r => [...r]) } as BlockShape);
  for (let i = out.length - 1; i >= 0; i--) {
    if (trayVerdict(grid, out) === 'ideal') return out;
    if (isAnywhereBlock(out[i])) continue;
    // Start the scan at a random point among shapes of the same size, so repairs are not always the same piece
    const offset = Math.floor(rng() * pool.length);
    const ordered = [...pool].sort((a, b) => shapeArea(b) - shapeArea(a) || ((pool.indexOf(a) - offset + pool.length) % pool.length) - ((pool.indexOf(b) - offset + pool.length) % pool.length));
    for (const s of ordered) {
      const trial = out.slice();
      trial[i] = make(s, i);
      if (tooManyOfOneShape(trial)) continue;
      if (trayVerdict(grid, trial) === 'ideal') return trial;
    }
    // Nothing works for this slot alone: make it the smallest piece and try the next slot too
    const smallestFitting = [...pool].reverse().find(s => piecesThatFitNow(grid, [toFairnessPiece(s.grid)])[0]);
    if (smallestFitting) out[i] = make(smallestFitting, i);
  }
  if (out.length > 0 && !piecesThatFitNow(grid, out.map(blockToFairness)).some(Boolean)) {
    const smallest = [...pool].reverse().find(s => piecesThatFitNow(grid, [toFairnessPiece(s.grid)])[0]);
    if (smallest) out[0] = make(smallest, 0);
  }
  return out;
}

export function createEmptyGrid(size: number = 10): number[][] {
  const safeSize =
    Number.isFinite(size) && size >= 1 && size <= 20 ? Math.floor(size) : GRID_SIZE;
  return Array.from({ length: safeSize }, () => Array(safeSize).fill(0));
}

export function isValidBlockShape(raw: unknown): raw is BlockShape {
  if (!raw || typeof raw !== 'object') return false;
  const b = raw as Partial<BlockShape>;
  if (typeof b.id !== 'string' || b.id.trim() === '') return false;
  if (!Number.isFinite(b.color) || !Number.isInteger(b.color) || (b.color as number) < 1 || (b.color as number) > 9) {
    return false;
  }
  if (!Array.isArray(b.grid) || b.grid.length === 0 || b.grid.length > 10) return false;
  const cols = Array.isArray(b.grid[0]) ? b.grid[0].length : 0;
  if (cols === 0 || cols > 10) return false;
  let hasFilledCell = false;
  for (let r = 0; r < b.grid.length; r++) {
    const row = b.grid[r];
    if (!Array.isArray(row) || row.length !== cols) return false;
    for (let c = 0; c < cols; c++) {
      const cell = row[c];
      if (!Number.isFinite(cell)) return false;
      if (cell !== 0) hasFilledCell = true;
    }
  }
  return hasFilledCell;
}

export function isValidSquareGrid(rawGrid: unknown, maxSize: number = 20): rawGrid is number[][] {
  if (!Array.isArray(rawGrid) || rawGrid.length < 1 || rawGrid.length > maxSize) return false;
  const size = rawGrid.length;
  for (let r = 0; r < size; r++) {
    const row = rawGrid[r];
    if (!Array.isArray(row) || row.length !== size) return false;
    for (let c = 0; c < size; c++) {
      const cell = row[c];
      if (typeof cell !== 'number' || !Number.isFinite(cell) || !Number.isSafeInteger(cell) || cell < 0) {
        return false;
      }
    }
  }
  return true;
}

interface DealOptions {
  /** Deal version 1: the original rules, kept so old Daily replays deal the same pieces. */
  legacy: boolean;
  rng: () => number;
  /** Weigh shapes by the board (unseeded deals only). */
  boardAware: boolean;
  /** Deal version 3 seeded tray limits (Daily, Weekly). Never reads the board. */
  seededLimits?: boolean;
}

const isSeededBigShape = (s: Omit<BlockShape, 'id'>) => shapeArea(s) >= SEEDED_BIG_AREA;
const isSolidSquare = (s: Omit<BlockShape, 'id'>) =>
  s.grid.length >= 3 && s.grid.length === s.grid[0].length && s.grid.every(row => row.every(Boolean));

/** A shape's weight in a seeded tray (deal version 3), given how many big pieces the tray holds. */
export function seededShapeWeight(s: Omit<BlockShape, 'id'>, bigInTray: number): number {
  if (isSeededBigShape(s) && bigInTray >= SEEDED_MAX_BIG_PER_TRAY) return 0;
  return isSolidSquare(s) ? SEEDED_SQUARE_WEIGHT : 1;
}

/** How likely a shape is on a crowded board (less than 35% empty). Small shapes come most, long
 *  bars rarely, and a shape with nowhere to go now is cut to a quarter. */
function crowdedWeight(s: Omit<BlockShape, 'id'>, fitsNow: boolean): number {
  const area = shapeArea(s);
  const longest = Math.max(s.grid.length, s.grid[0].length);
  let w = longest >= 4 ? 0.25 : area <= 3 ? 3 : area === 4 ? 2 : 1;
  if (!fitsNow) w *= 0.25;
  return w;
}

function dealRandomBlocks(count: number, grid: number[][] | undefined, isEndless: boolean, momentum: number, gentle: boolean, opts: DealOptions): BlockShape[] {
  const safeCount = Number.isFinite(count) && count > 0 ? Math.min(10, Math.floor(count)) : 3;
  const safeMomentum = Number.isFinite(momentum) ? Math.max(0, Math.min(100, momentum)) : 0;
  const result: BlockShape[] = [];
  const rng = opts.rng;
  
  let emptyCount = 100;
  let totalCells = 100;
  let currentGridSize = 10;
  if (isValidSquareGrid(grid)) {
     currentGridSize = grid.length;
     totalCells = grid.length * grid[0].length;
     emptyCount = 0;
     for (let r=0; r<grid.length; r++) {
         for (let c=0; c<grid[r].length; c++) {
             if (grid[r][c] === 0) emptyCount++;
         }
     }
  }

  // Filter shapes based on grid size constraints once
  const seeded = getPRNGState().usePRNG;
  let shapePool = seeded ? BASE_SHAPES : [...BASE_SHAPES, ...EXTRA_SHAPES];
  if (!seeded && gentle) shapePool = shapePool.filter(isGentleShape);
  const sizeFilteredShapes = shapePool.filter(s => {
      if (s.minGridSize && currentGridSize < s.minGridSize) return false;
      if (s.maxGridSize && currentGridSize > s.maxGridSize) return false;
      return true;
  });

  const crowded = isValidSquareGrid(grid) && emptyCount < (totalCells * 0.35);
  // Version 2: shape weights on a crowded board (board-aware deals only)
  let crowdedWeights: number[] | null = null;
  if (!opts.legacy && opts.boardAware && crowded && isValidSquareGrid(grid)) {
    const fitNow = piecesThatFitNow(grid, sizeFilteredShapes.map(s => toFairnessPiece(s.grid)));
    crowdedWeights = sizeFilteredShapes.map((s, i) => crowdedWeight(s, fitNow[i]));
  }
  const usedCount = new Map<Omit<BlockShape, 'id'>, number>();
  let bigInTray = 0;

  for (let i = 0; i < safeCount; i++) {
    let shapeTemplate;
    const rand = rng();
    
    // Calculate rare chance based on momentum (up to 15% with high momentum), disabled if endless.
    // Seeded runs (Daily, weekly) use a fixed chance and ignore the board, so every player gets the
    // same pieces in the same order however they play.
    const rareChance = isEndless ? 0 : seeded ? 0.02 : 0.02 + (safeMomentum / 100) * 0.13;
    
    if (rand < rareChance && !isEndless) {
       shapeTemplate = SPECIAL_BLOCKS[Math.floor(rng() * SPECIAL_BLOCKS.length)];
    } else if (opts.legacy) {
       // Deal version 1, unchanged: crowded unseeded boards favour small shapes but still allow every long bar
       let availableShapes = sizeFilteredShapes;
       if (!seeded && crowded) {
          availableShapes = sizeFilteredShapes.filter(s => {
              const area = s.grid.flat().filter(v => v!==0).length;
              return area <= 3 || s.grid.length >= 4 || s.grid[0].length >= 4;
          });
          if (availableShapes.length === 0) availableShapes = sizeFilteredShapes;
       }
       shapeTemplate = availableShapes[Math.floor(rng() * availableShapes.length)];
    } else {
       // Version 2: no shape more than MAX_SAME_SHAPE_PER_TRAY times in one tray, and board weights
       // when crowded. One draw per piece either way, so seeded streams stay in step.
       const weights = sizeFilteredShapes.map((s, k) =>
         (usedCount.get(s) ?? 0) >= MAX_SAME_SHAPE_PER_TRAY ? 0
           : crowdedWeights ? crowdedWeights[k]
           : opts.seededLimits ? seededShapeWeight(s, bigInTray)
           : 1);
       let total = 0;
       for (const w of weights) total += w;
       const r = rng();
       if (total <= 0) {
         shapeTemplate = sizeFilteredShapes[Math.floor(r * sizeFilteredShapes.length)];
       } else {
         let t = r * total;
         let k = 0;
         for (; k < weights.length - 1; k++) {
           if (t < weights[k]) break;
           t -= weights[k];
         }
         if (weights[k] === 0) { k = weights.length - 1; while (k > 0 && weights[k] === 0) k--; }
         shapeTemplate = sizeFilteredShapes[k];
       }
       usedCount.set(shapeTemplate, (usedCount.get(shapeTemplate) ?? 0) + 1);
       if (isSeededBigShape(shapeTemplate)) bigInTray++;
    }

    const idToken = Math.floor(rng() * 1e9).toString(36);
    result.push({ ...shapeTemplate, id: `block-${i}-${idToken}` });
  }
  return result;
}

export function canPlaceBlock(grid: number[][], block: BlockShape, row: number, col: number): boolean {
  if (!isValidSquareGrid(grid)) return false;
  if (!isValidBlockShape(block)) return false;
  const gridRows = grid.length;
  const gridCols = grid[0].length;
  if (!Number.isSafeInteger(row) || !Number.isSafeInteger(col)) return false;

  // Special 1x1 spells (bomb, gold, multiplier) can be dropped on any valid in-bounds coordinate
  if (block.type === 'bomb' || block.type === 'gold' || block.type === 'multiplier') {
    return row >= 0 && row < gridRows && col >= 0 && col < gridCols;
  }

  for (let r = 0; r < block.grid.length; r++) {
    for (let c = 0; c < block.grid[r].length; c++) {
      if (block.grid[r][c] !== 0) {
        if (row + r < 0 || row + r >= gridRows || col + c < 0 || col + c >= gridCols) {
          return false; // Out of bounds
        }
        if (grid[row + r][col + c] !== 0) {
          return false; // Overlapping
        }
      }
    }
  }
  return true;
}

export function placeBlock(grid: number[][], block: BlockShape, row: number, col: number): number[][] {
  if (!isValidSquareGrid(grid)) {
    return createEmptyGrid(GRID_SIZE);
  }
  const newGrid = grid.map(r => [...r]);
  if (!canPlaceBlock(grid, block, row, col)) {
    return newGrid;
  }
  for (let r = 0; r < block.grid.length; r++) {
    for (let c = 0; c < block.grid[r].length; c++) {
      if (block.grid[r][c] !== 0) {
        newGrid[row + r][col + c] = block.color;
      }
    }
  }
  return newGrid;
}

// Returns { grid, clearedRows, clearedCols }
export function checkLines(grid: number[][]): { grid: number[][], clearedRows: number[], clearedCols: number[] } {
  if (!isValidSquareGrid(grid)) {
    return { grid: [], clearedRows: [], clearedCols: [] };
  }
  const size = grid.length;
  const clearedRows: number[] = [];
  const clearedCols: number[] = [];
  const newGrid = grid.map(r => r.slice(0, size));

  // Check rows
  for (let r = 0; r < size; r++) {
    let full = true;
    for (let c = 0; c < size; c++) {
      if (newGrid[r][c] === 0) {
        full = false;
        break;
      }
    }
    if (full) clearedRows.push(r);
  }

  // Check cols
  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (newGrid[r][c] === 0) {
        full = false;
        break;
      }
    }
    if (full) clearedCols.push(c);
  }

  // Clear them. Obstacles fill their square, so they count towards a full line. Ice (98) breaks on
  // its first clear and leaves cracked ice (96), which is no longer an obstacle and clears like any
  // block. Steel (93, 92, 91) loses one of its 3 hits per clear and stays until the last one.
  // Stone (97), crates (95), vines (94), balloons (90), bombs (101-109), cracked ice and blocks
  // clear to 0. A square where a cleared row and column cross takes two hits (ice shatters).
  for (let r of clearedRows) {
    for (let c = 0; c < size; c++) {
      newGrid[r][c] = afterHits(grid[r][c], clearedCols.includes(c) ? 2 : 1);
    }
  }
  for (let c of clearedCols) {
    for (let r = 0; r < size; r++) {
      if (!clearedRows.includes(r)) newGrid[r][c] = afterHits(grid[r][c], 1);
    }
  }

  return { grid: settleBlasts(grid, newGrid), clearedRows, clearedCols };
}

/**
 * What follows a board change in Campaign (a line clear, the bomb piece or a power-up): dynamite
 * that broke between `before` and `after` blasts the 8 squares around it (blocks go, obstacles take
 * one hit, other dynamite goes off in turn), then, if the board had keys and none is left, every
 * lock opens. Returns `after` itself when nothing happens.
 */
export function settleBlasts(before: number[][], after: number[][]): number[][] {
  const size = after.length;
  let grid = after;
  const blown = new Set<number>();
  const queue: [number, number][] = [];
  let keysBefore = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    if (before[r]?.[c] === KEY_CELL_VALUE) keysBefore++;
    if (before[r]?.[c] === DYNAMITE_CELL_VALUE && after[r][c] !== DYNAMITE_CELL_VALUE) queue.push([r, c]);
  }
  while (queue.length) {
    const [r, c] = queue.shift()!;
    if (blown.has(r * size + c)) continue;
    blown.add(r * size + c);
    if (grid === after) grid = after.map(row => row.slice());
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr === 0 && dc === 0) || rr < 0 || cc < 0 || rr >= size || cc >= size || grid[rr][cc] === 0) continue;
      if (grid[rr][cc] === DYNAMITE_CELL_VALUE) queue.push([rr, cc]);
      grid[rr][cc] = afterHits(grid[rr][cc], 1);
    }
  }
  if (keysBefore > 0 && !grid.some(row => row.includes(KEY_CELL_VALUE)) && grid.some(row => row.includes(LOCK_CELL_VALUE))) {
    grid = grid.map(row => row.map(v => (v === LOCK_CELL_VALUE ? 0 : v)));
  }
  return grid;
}

/** Moves a set of broken obstacles gives back (each hourglass, HOURGLASS_MOVES). */
export function movesBackFor(broken: { kind: string }[]): number {
  return broken.filter(b => b.kind === 'hourglass').length * HOURGLASS_MOVES;
}

/** What a square becomes after `hits` clears go through it at once. */
function afterHits(v: number, hits: number): number {
  if (v === LOCK_CELL_VALUE) return v; // only the key opens it
  if (v === ICE_CELL_VALUE) return hits >= 2 ? 0 : CRACKED_ICE_CELL_VALUE;
  const steel = steelHitsLeft(v);
  if (steel > hits) return steelCell(steel - hits);
  return 0;
}

/** Balloons on the squares next to a placed piece (above, below, left, right) pop: they go to 0.
 *  Changes `grid` in place and returns how many popped. */
export function popBalloonsNextTo(grid: number[][], block: BlockShape, row: number, col: number): number {
  const size = grid.length;
  let popped = 0;
  for (let r = 0; r < block.grid.length; r++) {
    for (let c = 0; c < block.grid[r].length; c++) {
      if (!block.grid[r][c]) continue;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const rr = row + r + dr, cc = col + c + dc;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size || grid[rr][cc] !== BALLOON_CELL_VALUE) continue;
        grid[rr][cc] = 0;
        popped++;
      }
    }
  }
  return popped;
}

// Check what lines WOULD be cleared if we place this block here
export function getPotentialClears(grid: number[][], block: BlockShape, row: number, col: number): { rows: number[], cols: number[] } {
  if (!canPlaceBlock(grid, block, row, col)) return { rows: [], cols: [] };
  if (block.type === 'bomb' || block.type === 'gold' || block.type === 'multiplier') {
    return { rows: [], cols: [] };
  }
  const tempGrid = placeBlock(grid, block, row, col);
  const { clearedRows, clearedCols } = checkLines(tempGrid);
  return { rows: clearedRows, cols: clearedCols };
}

export const STONE_CELL_VALUE = 97;
export const ICE_CELL_VALUE = 98;
/** What ice leaves after its first clear: already broken (it counts as broken for the goal and
 *  scored when it cracked), it clears like any block. Campaign only, like stone and ice. */
export const CRACKED_ICE_CELL_VALUE = 96;
export const VIRUS_CELL_VALUE = 99;
/** A wooden crate: one clear opens it and drops CRATE_COINS coins. Campaign only, from world 3. */
export const CRATE_CELL_VALUE = 95;
/** A vine: one clear removes it, but every VINE_GROW_EVERY moves without clearing a vine, one
 *  vine grows into an empty square next to it. Campaign only, from world 11. */
export const VINE_CELL_VALUE = 94;
/** A bomb is BOMB_CELL_BASE + the moves it has left (1 to 9), so the board alone is the whole
 *  state and saved games need nothing extra. At 0 it bursts: the 8 squares around it turn to
 *  stone (not game over). Campaign only, from world 7. */
export const BOMB_CELL_BASE = 100;
/** A balloon: it pops when a piece is placed on a square next to it (above, below, left or right),
 *  or when a line clears it. Campaign only, from world 15. */
export const BALLOON_CELL_VALUE = 90;
/** Steel takes STEEL_HITS clears: 93 whole, 92 dented, 91 cracked, then gone. The board alone is
 *  the whole state, like bombs. Campaign only, from world 19. */
export const STEEL_HITS = 3;
const STEEL_CELL_BASE = 90;
/** An hourglass: clear it and you get HOURGLASS_MOVES moves back (fewer moves used, for the limit
 *  and the stars). Campaign only, from world 23. */
export const HOURGLASS_CELL_VALUE = 89;
export const HOURGLASS_MOVES = 3;
/** Dynamite: when it breaks it blasts the 8 squares around it. Blocks there go, obstacles take a
 *  hit like a clear, and more dynamite goes off in turn. Campaign only, from world 27. */
export const DYNAMITE_CELL_VALUE = 88;
/** A lock: line clears go through it without breaking it (its line still clears around it). When
 *  no key is left on the board, every lock opens. A key breaks like stone. From world 31. */
export const LOCK_CELL_VALUE = 87;
export const KEY_CELL_VALUE = 86;
export const BOMB_MAX_TIMER = 9;
export const CRATE_COINS = 10;
export const VINE_GROW_EVERY = 3;
/** Points for each obstacle a line clear breaks (the "+120" that rises from the square). */
/** Points are shown 10× smaller than the raw sums below (1.3.0): a line is 10, not 100. Every
 *  point total leaves the engine through scalePoints(). Coins and XP do not change. */
export const POINT_SCALE = 10;
export const scalePoints = (raw: number): number => Math.round(raw / POINT_SCALE);
/** Points for each obstacle a clear breaks (shown value). */
export const OBSTACLE_POINTS = 12;
/** Points for each obstacle a bomb piece breaks (shown value). */
export const BOMB_PIECE_OBSTACLE_POINTS = 8;
/** Shown bonus for the 2nd, 3rd, 4th and 5th clear in a row; it doubles each step. */
export const COMBO_BONUS_STEPS = [10, 20, 40, 80] as const;
/** Highest shown combo bonus for one clear, reached on the 6th clear in a row and kept after. */
export const COMBO_BONUS_CAP = 100;
/** Raw combo bonus for a clear that makes the streak `combo` long (1 = first clear, no bonus).
 *  Deterministic and capped, so Daily and Weekly scores stay comparable and long streaks
 *  cannot run away. Shown values: 0, 10, 20, 40, 80, then 100 per clear. */
export function comboBonusPoints(combo: number): number {
  if (!Number.isFinite(combo) || combo < 2) return 0;
  const step = Math.floor(combo) - 2;
  const shown = step < COMBO_BONUS_STEPS.length ? COMBO_BONUS_STEPS[step] : COMBO_BONUS_CAP;
  return shown * POINT_SCALE;
}
export const BLITZ_DURATION_SECONDS = 180;
/** Seconds Blitz adds for a clear of 2 lines or more, and for a cross (a row and a column). */
export const BLITZ_DOUBLE_BONUS = 2;
export const BLITZ_CROSS_BONUS = 3;
/** Classic: a Milestone moment every this many points. */
export const CLASSIC_MILESTONE = 500;

export type ObstacleKind = 'stone' | 'ice' | 'crate' | 'bomb' | 'vine' | 'balloon' | 'steel' | 'hourglass' | 'dynamite' | 'lock' | 'key';

/** Clears a steel square still takes (0 if the square is not steel). */
export function steelHitsLeft(v: number): number {
  return v > STEEL_CELL_BASE && v <= STEEL_CELL_BASE + STEEL_HITS ? v - STEEL_CELL_BASE : 0;
}

export function steelCell(hits: number): number {
  return STEEL_CELL_BASE + Math.max(1, Math.min(STEEL_HITS, Math.floor(hits)));
}

export function isBombCell(v: number): boolean {
  return v > BOMB_CELL_BASE && v <= BOMB_CELL_BASE + BOMB_MAX_TIMER;
}

/** Moves a bomb has left (0 if the square is not a bomb). */
export function bombTimer(v: number): number {
  return isBombCell(v) ? v - BOMB_CELL_BASE : 0;
}

export function bombCell(timer: number): number {
  return BOMB_CELL_BASE + Math.max(1, Math.min(BOMB_MAX_TIMER, Math.floor(timer)));
}

/** Which obstacle a square holds, or null (empty, a block, cracked ice). */
export function obstacleKind(v: number): ObstacleKind | null {
  if (v === STONE_CELL_VALUE) return 'stone';
  if (v === ICE_CELL_VALUE) return 'ice';
  if (v === CRATE_CELL_VALUE) return 'crate';
  if (v === VINE_CELL_VALUE) return 'vine';
  if (v === BALLOON_CELL_VALUE) return 'balloon';
  if (steelHitsLeft(v) > 0) return 'steel';
  if (isBombCell(v)) return 'bomb';
  if (v === HOURGLASS_CELL_VALUE) return 'hourglass';
  if (v === DYNAMITE_CELL_VALUE) return 'dynamite';
  if (v === LOCK_CELL_VALUE) return 'lock';
  if (v === KEY_CELL_VALUE) return 'key';
  return null;
}

/** Still an obstacle to break: stone, whole ice, steel, a crate, a balloon, a vine, a bomb, an
 *  hourglass, dynamite, a lock or a key. Cracked ice is broken. */
export function isObstacleCell(v: number): boolean {
  return obstacleKind(v) !== null;
}

/** Any Campaign-only square (the obstacles and cracked ice), for saved games and old saves. */
export function isCampaignCell(v: number): boolean {
  return v === CRACKED_ICE_CELL_VALUE || isObstacleCell(v);
}

export interface NeonZoneCell {
  r: number;
  c: number;
}

export type DnaMutationType = 'explosive_combos' | 'double_gold' | 'volatile_gravity';

export function applyGravityCompaction(grid: number[][]): { grid: number[][]; movedCount: number } {
  if (!isValidSquareGrid(grid)) {
    return { grid: [], movedCount: 0 };
  }
  const size = grid.length;
  const nextGrid = createEmptyGrid(size);
  let movedCount = 0;

  for (let c = 0; c < size; c++) {
    let writeRow = size - 1;
    for (let r = size - 1; r >= 0; r--) {
      if (grid[r][c] !== 0) {
        nextGrid[writeRow][c] = grid[r][c];
        if (writeRow !== r) movedCount++;
        writeRow--;
      }
    }
  }

  return { grid: nextGrid, movedCount };
}

export interface MoveEvaluationInput {
  grid: number[][];
  block: BlockShape;
  row: number;
  col: number;
  gridSize: number;
  gameMode: string;
  comboCount: number;
  turnsPlayed: number;
  momentum: number;
  pressure: number;
  sessionTime: number;
  multiplier: { active: boolean; duration: number };
  dnaMutation?: DnaMutationType | null;
  neonZones?: NeonZoneCell[];
}

export interface MoveEvaluationResult {
  valid: boolean;
  placedGrid: number[][];
  finalGrid: number[][];
  clearedRows: number[];
  clearedCols: number[];
  linesCleared: number;
  isCross: boolean;
  isMega: boolean;
  isPerfect: boolean;
  isRisk: boolean;
  virusesCleared: number;
  obstaclesCleared: number;
  clearedNeonZoneCells: number;
  eventTokensEarned: number;
  pressureReduction: number;
  pointsEarned: number;
  newCombo: number;
  newMomentum: number;
  newPressure: number;
  newTurnsPlayed: number;
  newMultiplier: { active: boolean; duration: number };
  awardedCoins: number;
  placedSize: number;
  precisionBonus: number;
}

/**
 * Shared deterministic turn evaluation used by both GameBoard and ReplayValidator.
 */
export function evaluatePlacementMove(input: MoveEvaluationInput): MoveEvaluationResult {
  const {
    grid,
    block,
    row,
    col,
    gridSize: rawGridSize,
    gameMode,
    comboCount: rawComboCount,
    turnsPlayed: rawTurnsPlayed,
    momentum: rawMomentum,
    pressure: rawPressure,
    sessionTime: rawSessionTime,
    multiplier: rawMultiplier,
    dnaMutation,
    neonZones,
  } = input;

  const gridSize =
    isValidSquareGrid(grid)
      ? grid.length
      : Number.isFinite(rawGridSize) && rawGridSize >= 1 && rawGridSize <= 20
      ? Math.floor(rawGridSize)
      : GRID_SIZE;
  const comboCount = Number.isFinite(rawComboCount)
    ? Math.min(1_000_000, Math.max(0, Math.floor(rawComboCount)))
    : 0;
  const turnsPlayed = Number.isFinite(rawTurnsPlayed)
    ? Math.min(1_000_000, Math.max(0, Math.floor(rawTurnsPlayed)))
    : 0;
  const momentum = Number.isFinite(rawMomentum) ? Math.max(0, Math.min(100, rawMomentum)) : 0;
  const pressure = Number.isFinite(rawPressure) ? Math.max(0, Math.min(100, rawPressure)) : 0;
  const sessionTime = Number.isFinite(rawSessionTime)
    ? Math.min(1_000_000, Math.max(0, Math.floor(rawSessionTime)))
    : 0;
  const multiplier = {
    active: Boolean(rawMultiplier?.active),
    duration: Number.isFinite(rawMultiplier?.duration)
      ? Math.min(1_000, Math.max(0, Math.floor(rawMultiplier.duration)))
      : 0,
  };

  if (!canPlaceBlock(grid, block, row, col)) {
    return {
      valid: false,
      placedGrid: grid,
      finalGrid: grid,
      clearedRows: [],
      clearedCols: [],
      linesCleared: 0,
      isCross: false,
      isMega: false,
      isPerfect: false,
      isRisk: false,
      virusesCleared: 0,
      obstaclesCleared: 0,
      clearedNeonZoneCells: 0,
      eventTokensEarned: 0,
      pressureReduction: 0,
      pointsEarned: 0,
      newCombo: comboCount,
      newMomentum: momentum,
      newPressure: pressure,
      newTurnsPlayed: turnsPlayed,
      newMultiplier: { ...multiplier },
      awardedCoins: 0,
      placedSize: 0,
      precisionBonus: 0,
    };
  }

  let placedGrid = grid.map(r => [...r]);
  let finalGrid = placedGrid;
  let clearedRows: number[] = [];
  let clearedCols: number[] = [];
  let linesCleared = 0;
  let isCross = false;
  let isMega = false;
  let isPerfect = false;
  let isRisk = false;
  let virusesCleared = 0;
  let obstaclesCleared = 0;
  let clearedNeonZoneCells = 0;
  let eventTokensEarned = 0;
  let pressureReduction = 0;
  let pointsEarned = 0;
  let newCombo = comboCount;
  let newMomentum = momentum;
  let newPressure = pressure;
  let newTurnsPlayed = turnsPlayed;
  let newMultiplier = { ...multiplier };
  let awardedCoins = 0;
  let placedSize = 0;
  let precisionBonus = 0;

  if (block.type === 'bomb') {
    for (let r = -1; r <= 1; r++) {
      for (let c = -1; c <= 1; c++) {
        const nr = row + r;
        const nc = col + c;
        if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
          if (isObstacleCell(placedGrid[nr][nc])) {
            obstaclesCleared++;
          }
          placedGrid[nr][nc] = 0;
        }
      }
    }
    finalGrid = settleBlasts(grid, placedGrid);
    obstaclesCleared += findBrokenObstacles(placedGrid, finalGrid).filter(b => b.kind !== 'cracked-ice').length;
    pointsEarned = 100 + obstaclesCleared * BOMB_PIECE_OBSTACLE_POINTS * POINT_SCALE;
    if (gameMode === 'hardcore') pointsEarned *= 2;
  } else if (block.type === 'gold') {
    pointsEarned = 500;
    if (gameMode === 'survival') {
      newPressure = Math.max(0, pressure - 30);
    } else if (gameMode === 'classic' || gameMode === 'hardcore') {
      newMomentum = Math.min(100, momentum + 30);
    }
    if (gameMode === 'hardcore') pointsEarned *= 2;
  } else if (block.type === 'multiplier') {
    newMultiplier = { active: true, duration: 3 };
    pointsEarned = 0;
  } else {
    // Standard block placement
    placedGrid = placeBlock(grid, block, row, col);
    const lineCheck = checkLines(placedGrid);
    finalGrid = lineCheck.grid;
    clearedRows = lineCheck.clearedRows;
    clearedCols = lineCheck.clearedCols;
    linesCleared = clearedRows.length + clearedCols.length;
    // Every obstacle that broke: in the lines, in dynamite blasts and locks a key opened
    obstaclesCleared += findBrokenObstacles(placedGrid, finalGrid).filter(b => b.kind !== 'cracked-ice').length;
    // Campaign: balloons next to the piece pop (after the lines, so a balloon still fills its line)
    obstaclesCleared += popBalloonsNextTo(finalGrid, block, row, col);

    if (linesCleared > 0) {
      for (const r of clearedRows) {
        for (let c = 0; c < gridSize; c++) {
          if (gameMode === 'survival' && placedGrid[r][c] === VIRUS_CELL_VALUE) virusesCleared++;
        }
      }
      for (const c of clearedCols) {
        for (let r = 0; r < gridSize; r++) {
          if (!clearedRows.includes(r)) {
            if (gameMode === 'survival' && placedGrid[r][c] === VIRUS_CELL_VALUE) virusesCleared++;
          }
        }
      }
    }

    placedSize = block.grid.flat().filter(v => v !== 0).length;

    if (linesCleared > 0) {
      isCross = clearedRows.length > 0 && clearedCols.length > 0;
      isMega = linesCleared >= 4;
      newCombo = comboCount + 1;

      // DNA Lab: Explosive Combos removes up to 2 blocks right next to the cleared lines on combo >= 2
      if (gameMode === 'dna' && dnaMutation === 'explosive_combos' && newCombo >= 2) {
        const nextTo: [number, number][] = [];
        for (const r of clearedRows) {
          for (const rr of [r - 1, r + 1]) {
            if (rr < 0 || rr >= gridSize || clearedRows.includes(rr)) continue;
            for (let c = 0; c < gridSize; c++) nextTo.push([rr, c]);
          }
        }
        for (const c of clearedCols) {
          for (const cc of [c - 1, c + 1]) {
            if (cc < 0 || cc >= gridSize || clearedCols.includes(cc)) continue;
            for (let r = 0; r < gridSize; r++) nextTo.push([r, cc]);
          }
        }
        let blasted = 0;
        for (const [r, c] of nextTo) {
          if (blasted >= 2) break;
          if (finalGrid[r][c] !== 0) {
            finalGrid[r][c] = 0;
            blasted++;
          }
        }
      }

      // DNA Lab: Volatile Gravity compacts remaining blocks downward when rows clear
      if (gameMode === 'dna' && dnaMutation === 'volatile_gravity' && clearedRows.length > 0) {
        const compacted = applyGravityCompaction(finalGrid);
        finalGrid = compacted.grid;
      }

      let emptyCount = 0;
      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if (finalGrid[r][c] === 0) emptyCount++;
        }
      }
      isPerfect = emptyCount === gridSize * gridSize;

      const baseScores = [0, 100, 250, 400, 600, 800, 1000];
      let clearPoints = baseScores[Math.min(linesCleared, 6)] || linesCleared * 150;
      if (isCross) clearPoints = Math.floor(clearPoints * 1.5);

      if (isMega || isPerfect || newCombo >= 3) {
        awardedCoins =
          (isPerfect ? 10 : 0) +
          (isMega ? 5 : 0) +
          (newCombo >= 3 ? Math.floor(newCombo / 2) : 0);
      }

      clearPoints += comboBonusPoints(newCombo);
      if (multiplier.active) clearPoints *= 2;

      const placementPoints = placedSize * 10;

      let initialEmptyCount = 0;
      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if (grid[r][c] === 0) initialEmptyCount++;
        }
      }
      isRisk = initialEmptyCount < gridSize * gridSize * 0.25;
      const riskBonus = isRisk ? 300 : 0;
      precisionBonus = placedSize >= 6 ? 200 : 0;

      const survivalBonus =
        gameMode === 'survival'
          ? Math.floor(sessionTime / 10) * 20 + Math.floor(pressure / 10) * 10
          : Math.floor(turnsPlayed / 10) * 10;

      let momentumGained = 15;
      if (isMega) momentumGained += 15;
      else if (isCross) momentumGained += 10;
      newMomentum = Math.min(100, momentum + momentumGained);

      if (gameMode === 'survival') {
        pressureReduction += 15 + linesCleared * 5;
        if (virusesCleared > 0) {
          pressureReduction += virusesCleared * 10;
        }
        if (newCombo >= 3) pressureReduction += 10;
        if (isPerfect) pressureReduction += 30;
        newPressure = Math.max(0, pressure - pressureReduction);
      }

      const momentumBonus = Math.floor(clearPoints * (momentum / 100));
      pointsEarned =
        clearPoints +
        placementPoints +
        riskBonus +
        precisionBonus +
        survivalBonus +
        momentumBonus +
        (gameMode === 'survival' ? virusesCleared * 500 : 0) +
        obstaclesCleared * OBSTACLE_POINTS * POINT_SCALE;

      if (gameMode === 'survival' && pressure > 80) {
        pointsEarned = Math.floor(pointsEarned * 1.5);
      } else if (gameMode === 'classic' && momentum >= 90) {
        pointsEarned = Math.floor(pointsEarned * 1.5);
      }

      if (isPerfect) pointsEarned += 2000;

      // Mode-specific multipliers & bonuses
      if (gameMode === 'dna') {
        if (dnaMutation === 'explosive_combos') {
          pointsEarned = Math.floor(pointsEarned * 1.35);
        } else if (dnaMutation === 'double_gold') {
          pointsEarned = Math.floor(pointsEarned * 1.15) + (linesCleared >= 2 ? 250 : 0);
          awardedCoins = Math.max(10, awardedCoins * 2 + linesCleared * 5);
        } else if (dnaMutation === 'volatile_gravity') {
          pointsEarned = Math.floor(pointsEarned * 1.5);
          awardedCoins = Math.max(awardedCoins, linesCleared * 3);
        }
      }

      if (gameMode === 'event' && Array.isArray(neonZones) && neonZones.length > 0) {
        for (const z of neonZones) {
          if (clearedRows.includes(z.r) || clearedCols.includes(z.c)) {
            clearedNeonZoneCells++;
          }
        }
        if (clearedNeonZoneCells > 0) {
          pointsEarned += clearedNeonZoneCells * 150;
          eventTokensEarned = clearedNeonZoneCells * 5;
        }
      }

      if (gameMode === 'hardcore') {
        pointsEarned *= 2;
      }

      newTurnsPlayed = turnsPlayed + 1;
    } else {
      newCombo = 0;
      pointsEarned = placedSize * 10;
      precisionBonus = placedSize >= 6 ? 50 : 0;
      const survivalBonus =
        gameMode === 'survival'
          ? Math.floor(sessionTime / 10) * 10 + Math.floor(pressure / 10) * 5
          : Math.floor(turnsPlayed / 10) * 10;

      newMomentum = Math.min(100, momentum + 5);
      const momentumBonus = Math.floor(pointsEarned * (momentum / 100));
      pointsEarned += precisionBonus + survivalBonus + momentumBonus;

      if (gameMode === 'survival' && pressure > 80) {
        pointsEarned = Math.floor(pointsEarned * 1.5);
      } else if (gameMode === 'classic' && momentum >= 90) {
        pointsEarned = Math.floor(pointsEarned * 1.5);
      }

      if (gameMode === 'hardcore') {
        pointsEarned *= 2;
      }

      newTurnsPlayed = turnsPlayed + 1;
    }
  }

  // Decrement active multiplier duration on any non-multiplier move
  if (multiplier.active && block.type !== 'multiplier') {
    if (multiplier.duration <= 1) {
      newMultiplier = { active: false, duration: 0 };
    } else {
      newMultiplier = { active: true, duration: multiplier.duration - 1 };
    }
  }

  return {
    valid: true,
    placedGrid,
    finalGrid,
    clearedRows,
    clearedCols,
    linesCleared,
    isCross,
    isMega,
    isPerfect,
    isRisk,
    virusesCleared,
    obstaclesCleared,
    clearedNeonZoneCells,
    eventTokensEarned,
    pressureReduction,
    pointsEarned: scalePoints(pointsEarned),
    newCombo,
    newMomentum,
    newPressure,
    newTurnsPlayed,
    newMultiplier,
    awardedCoins,
    placedSize,
    precisionBonus,
  };
}

// --- Phase 2: Mode Rules & Deterministic Generators ---

export function isCountdownMode(gameMode: string): boolean {
  return gameMode === 'time_attack' || gameMode === 'weekly';
}

export function getInitialSessionTime(gameMode: string): number {
  return isCountdownMode(gameMode) ? BLITZ_DURATION_SECONDS : 0;
}

export function isHardcoreMode(gameMode: string): boolean {
  return gameMode === 'hardcore';
}

export function canShowGhostPreview(gameMode: string): boolean {
  return gameMode !== 'hardcore';
}

export function arePowerUpsAllowedInMode(gameMode: string): boolean {
  // Puzzle lab: only the 3 given pieces may be used, so no power-ups or hints there either.
  return gameMode !== 'hardcore' && gameMode !== 'daily' && gameMode !== 'puzzle';
}

export function doesModeDrainMomentumFatal(gameMode: string): boolean {
  // Step 2A & 2H: Classic is endless without fatal draining energy bar; Hardcore has fatal draining momentum
  return gameMode === 'hardcore';
}

// --- Campaign: 400 stages in 40 worlds of 10 ------------------------------------------------
// Every stage is built from its number, so it is the same on every device. Since 1.3.0 (design 2)
// no stage is a bigger copy of the one before: each has its own obstacle shape (a hook in every
// corner, an X, pillars, a pinwheel, a diamond...), turned or mirrored, and its own twist (a
// cluttered board, all ice, a bomb rush, fast vines...). Inside a world no shape repeats, and the
// order of the goals changes from world to world. Goals, obstacles and move limits rise over all
// 400 stages; every world ends with a boss. The central 2x2 always starts empty.
// src/__tests__/campaign.test.ts plays stages with a simple bot to check that each one can be
// cleared inside its move limit.

export const CAMPAIGN_STAGE_COUNT = 400;
/** The stages from before 1.3.0 (stage numbers, stars and coins earned on them are kept). */
export const CAMPAIGN_FIRST_ROUND = 200;
/** Version of the stage design. A game saved in the middle of a stage with another design starts
 *  that stage again (its board would not match the new goal). */
export const CAMPAIGN_DESIGN = 4;
export const CAMPAIGN_WORLD_SIZE = 10;
export const CAMPAIGN_WORLDS = [
  'Meadow', 'Harbour', 'Quarry', 'Orchard', 'Canyon', 'Glacier', 'Bazaar', 'Lagoon', 'Foundry', 'Summit',
  'Dunes', 'Grove', 'Reef', 'Citadel', 'Tundra', 'Marsh', 'Volcano', 'Skyway', 'Nebula', 'Forge',
  'Aurora', 'Basalt', 'Coral', 'Delta', 'Ember', 'Fjord', 'Geyser', 'Hollow', 'Isles', 'Jungle',
  'Kiln', 'Lumen', 'Mesa', 'Nimbus', 'Oasis', 'Prism', 'Quartz', 'Rift', 'Steppe', 'Zenith',
] as const;

export type CampaignGoalKind = 'score' | 'lines' | 'obstacles' | 'combo';
export interface CampaignGoal {
  kind: CampaignGoalKind;
  /** Points, lines, combo length; for obstacles the number of obstacle squares to break (all of them). */
  target: number;
}

/** The shape the obstacles start in (see CAMPAIGN_PATTERNS). */
export type CampaignLayout = string;
/** What makes a stage different besides its shape and goal. */
export type CampaignTwist = 'plain' | 'clutter' | 'frozen' | 'crates' | 'fortress' | 'bombs' | 'overgrown' | 'balloons' | 'steel' | 'dynamite' | 'locked' | 'boss';

/** Short name and one sentence for each twist (top bar, Campaign card). Plain stages show the world. */
export const CAMPAIGN_TWISTS: Record<Exclude<CampaignTwist, 'plain'>, { label: string; text: string }> = {
  clutter: { label: 'Cluttered', text: 'Some squares start with blocks on them.' },
  frozen: { label: 'Frozen', text: 'Every obstacle is ice: two clears each.' },
  crates: { label: 'Crate hoard', text: 'Every obstacle is a crate with coins inside.' },
  fortress: { label: 'Stone fort', text: 'Every obstacle is stone.' },
  bombs: { label: 'Bomb rush', text: 'Several bombs, each with its own count.' },
  overgrown: { label: 'Overgrown', text: 'Vines grow every 2 moves.' },
  balloons: { label: 'Balloon party', text: 'Lots of balloons. Place a piece next to one to pop it.' },
  steel: { label: 'Steel yard', text: 'Lots of steel. Each plate takes three clears.' },
  dynamite: { label: 'Blast zone', text: 'Lots of dynamite. Clear one and it blasts the squares around it.' },
  locked: { label: 'Locked', text: 'Line clears can\u2019t break the locks. Clear the key to open them all.' },
  boss: { label: 'Boss', text: 'Every obstacle you have met so far, and a move limit.' },
};

export interface CampaignStageConfig {
  stage: number;
  world: number;
  worldName: string;
  /** Stage number inside its world, 1 to 10. */
  worldStage: number;
  isBoss: boolean;
  goal: CampaignGoal;
  /** Moves allowed, 0 = no limit. */
  moveLimit: number;
  /** Moves for 3 stars and for 2 stars (clearing at all is 1 star). */
  starMoves: [number, number];
  /** The obstacle shape (an id from CAMPAIGN_PATTERNS, or 'scatter'). */
  layout: CampaignLayout;
  twist: CampaignTwist;
  /** The score goal's target, 0 for other goals (kept for the score bar and old saves). */
  targetScore: number;
  iceCount: number;
  stoneCount: number;
  /** Crates (from world 3), bombs (from world 7), vines (from world 11), balloons (from world 15)
   *  and steel (from world 19). */
  crateCount: number;
  bombCount: number;
  vineCount: number;
  balloonCount: number;
  steelCount: number;
  /** Moves the first bomb starts with (0 when the stage has no bombs); in a bomb rush the others
   *  start 2 and 4 moves later. */
  bombTimer: number;
  /** A vine grows after this many moves without clearing one (2 on Overgrown stages, else 3). */
  vineEvery: number;
  /** Plain blocks already on the board at the start (Cluttered stages). */
  junkCount: number;
  rewardCoins: number;
  initialGrid: number[][];
  /** Rebuilt a little easier after 3 losses: about 20% more moves and fewer obstacles. */
  easier?: boolean;
}

/** How much easier the "Easier version" of a stage is (after 3 losses in a row). */
export const EASIER_MOVE_FACTOR = 1.2;
export const EASIER_OBSTACLE_FACTOR = 0.67;

// World 1 teaches the goals in this order: [kind, has move limit]. Later worlds shuffle it.
const WORLD_PLAN: [CampaignGoalKind, boolean][] = [
  ['score', false], ['lines', false], ['obstacles', false], ['score', true], ['combo', false],
  ['lines', true], ['obstacles', true], ['score', false], ['lines', true], ['obstacles', true],
];

/** First world with each new obstacle, and the stages inside a world that have bombs and vines
 *  on plain and cluttered stages. */
export const CRATE_FIRST_WORLD = 3;
export const BOMB_FIRST_WORLD = 7;
export const VINE_FIRST_WORLD = 11;
export const BALLOON_FIRST_WORLD = 15;
export const STEEL_FIRST_WORLD = 19;
export const HOURGLASS_FIRST_WORLD = 23;
export const DYNAMITE_FIRST_WORLD = 27;
export const LOCK_FIRST_WORLD = 31;
/** Stages before balloons and steel came (1.4.0) did not change, so a game saved mid-stage on one
 *  of them with the 1.3.0 stage design still loads. */
export const CAMPAIGN_UNCHANGED_BEFORE = (BALLOON_FIRST_WORLD - 1) * CAMPAIGN_WORLD_SIZE + 1;
/** 1.6.0 (design 4) changed only the stages from world 23 on (hourglasses, dynamite, locks), so a
 *  game saved with design 3 still loads before them. */
export const CAMPAIGN_DESIGN3_UNCHANGED_BEFORE = (HOURGLASS_FIRST_WORLD - 1) * CAMPAIGN_WORLD_SIZE + 1;
const BOMB_WORLD_STAGES = new Set([3, 4, 8]);
const VINE_WORLD_STAGES = new Set([2, 6, 7]);

function campaignRng(seed: number) {
  let s = (seed * 2654435761 + 1013904223) >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return s / 4294967296;
  };
}

function seededShuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const edgeDist = (r: number, c: number, s: number) => Math.min(r, c, s - 1 - r, s - 1 - c);
const near = (x: number, s: number) => Math.min(x, s - 1 - x);

/**
 * Obstacle shapes, drawn for any board size (6, 8 or 10). A shape never fills a whole row or
 * column (it would clear at once), and the central 2x2 is left out of every shape.
 */
export const CAMPAIGN_PATTERNS: { id: string; on: (r: number, c: number, s: number) => boolean }[] = [
  // small shapes for the first stages
  { id: 'twin-corners', on: (r, c, s) => r === c && near(r, s) === 0 },
  { id: 'twin-posts', on: (r, c, s) => r === c && near(r, s) === 1 },
  { id: 'hook', on: (r, c) => r <= 1 && c <= 1 && !(r === 1 && c === 1) },
  { id: 'steps', on: (r, c) => r + c === 2 },
  { id: 'four-corners', on: (r, c, s) => near(r, s) === 0 && near(c, s) === 0 },
  { id: 'sentinels', on: (r, c, s) => near(r, s) === 1 && near(c, s) === 1 },
  { id: 'tips', on: (r, c, s) => r === c && near(r, s) <= 1 },
  { id: 'twin-bars', on: (r, c, s) => near(r, s) === 1 && c >= 1 && c <= 2 },
  { id: 'edge-marks', on: (r, c, s) => edgeDist(r, c, s) === 0 && (r === s / 2 - 1 || c === s / 2) },
  { id: 'opposite-corners', on: (r, c, s) => (r < s / 2) === (c < s / 2) && near(r, s) + near(c, s) <= 1 },
  { id: 'edge-pairs', on: (r, c, s) => edgeDist(r, c, s) === 0 && (r === s / 2 - 1 || r === s / 2 || c === s / 2 - 1 || c === s / 2) },
  // bigger shapes
  { id: 'corner-hooks', on: (r, c, s) => (near(r, s) === 0 && near(c, s) <= 1) || (near(c, s) === 0 && near(r, s) <= 1) },
  { id: 'corner-blocks', on: (r, c, s) => near(r, s) <= 1 && near(c, s) <= 1 },
  { id: 'cross', on: (r, c, s) => r === c || r + c === s - 1 },
  { id: 'plus', on: (r, c, s) => {
    const m = s / 2, mid = (x: number) => x === m - 1 || x === m, reach = s > 6 ? 1 : 0;
    return (mid(c) && near(r, s) <= reach) || (mid(r) && near(c, s) <= reach);
  } },
  { id: 'pillars', on: (r, c, s) => (c === 1 || c === s - 2) && r >= 1 && r <= s - 2 },
  { id: 'shelves', on: (r, c, s) => (r === 1 || r === s - 2) && c >= 1 && c <= s - 2 },
  { id: 'frame-dots', on: (r, c, s) => edgeDist(r, c, s) === 0 && (r + c) % 2 === 0 },
  { id: 'inner-ring', on: (r, c, s) => edgeDist(r, c, s) === 1 && (s < 10 || (r + c) % 2 === 1 || near(r, s) === near(c, s)) },
  { id: 'diamond', on: (r, c, s) => { const m = (s - 1) / 2, d = Math.abs(r - m) + Math.abs(c - m); return d === s / 2; } },
  { id: 'stairs', on: (r, c) => c === r + 1 || c === r - 2 },
  { id: 'islands', on: (r, c, s) => near(r, s) >= 1 && near(r, s) <= 2 && near(c, s) >= 1 && near(c, s) <= 2 && (s > 6 || (near(r, s) === 1 && near(c, s) === 1)) },
  { id: 'cup', on: (r, c, s) => ((c === 0 || c === s - 1) && r >= 2 && r <= s - 2) || (r === s - 1 && c >= 1 && c <= s - 2) },
  { id: 'tee', on: (r, c, s) => { const m = s / 2; return (r === 0 && c >= 1 && c <= s - 2) || ((c === m - 1 || c === m) && r >= 1 && r <= m - 2); } },
  { id: 'pinwheel', on: (r, c, s) => { const m = s / 2, L = m - 1; return (c === m - 1 && r < L) || (r === m - 1 && c >= s - L) || (c === m && r >= s - L) || (r === m && c < L); } },
  { id: 'dots', on: (r, c, s) => { const k = s === 6 ? 2 : 3, o = s === 8 ? 1 : 0; return r >= o && c >= o && (r - o) % k === 0 && (c - o) % k === 0 && !(s === 6 && (r === 4 || c === 4)); } },
  { id: 'gates', on: (r, c, s) => { const m = s / 2, mid = (x: number) => x === m - 1 || x === m; return edgeDist(r, c, s) === 0 && !mid(r) && !mid(c) && near(r, s) + near(c, s) > 0; } },
  { id: 'zigzag', on: (r, c, s) => { const p = c % 4, row = p === 0 ? 1 : p === 2 ? 3 : 2; return r === row || r === s - 1 - row; } },
  { id: 'hourglass', on: (r, c, s) => (near(r, s) === 0 && c >= 1 && c <= s - 2) || (s > 6 && near(r, s) === 1 && c >= 2 && c <= s - 3) },
  { id: 'chevrons', on: (r, c, s) => { if (s === 6) return false; const m = (s - 1) / 2, d = Math.round(Math.abs(c - m) - 0.5); return r === d || r === d + s / 2 + 1; } },
  { id: 'halves', on: (r, c, s) => { const m = s / 2; return (r < m - 1 && c <= 1) || (r > m && c >= s - 2); } },
  { id: 'checker-corners', on: (r, c, s) => near(r, s) + near(c, s) <= (s > 6 ? 3 : 2) && (r + c) % 2 === 0 },
  { id: 'target', on: (r, c, s) => (near(r, s) === 0 && near(c, s) === 0) || (s > 6 ? edgeDist(r, c, s) === 2 : edgeDist(r, c, s) === 1 && (r + c) % 2 === 1) },
  { id: 'side-combs', on: (r, c, s) => ((c === 0 || c === s - 1) && r % 2 === 1 && r < s - 1) || ((c === 1 || c === s - 2) && r % 2 === 0 && r > 0) },
];

/** The 8 turns and mirrors of a square board. */
function transformCell(r: number, c: number, s: number, t: number): [number, number] {
  let R = r, C = c;
  if (t & 4) [R, C] = [C, R];
  if (t & 1) R = s - 1 - R;
  if (t & 2) C = s - 1 - C;
  return [R, C];
}

const patternCellCache = new Map<string, [number, number][]>();
function patternCells(id: string, s: number): [number, number][] {
  const key = `${id}:${s}`;
  const hit = patternCellCache.get(key);
  if (hit) return hit;
  const p = CAMPAIGN_PATTERNS.find(x => x.id === id);
  const m = s / 2;
  const out: [number, number][] = [];
  if (p) for (let r = 0; r < s; r++) for (let c = 0; c < s; c++) {
    const centre = r >= m - 1 && r <= m && c >= m - 1 && c <= m;
    if (!centre && p.on(r, c, s)) out.push([r, c]);
  }
  patternCellCache.set(key, out);
  return out;
}

interface StagePlan { kind: CampaignGoalKind; plannedLimit: boolean; twist: CampaignTwist }

/** Goals and twists of a world's 10 stages: world 1 teaches, later worlds shuffle both so no two
 *  worlds run in the same order, and the same twist never comes twice in a row. */
const worldPlanCache = new Map<number, StagePlan[]>();
function campaignWorldPlan(world: number): StagePlan[] {
  const hit = worldPlanCache.get(world);
  if (hit) return hit;
  let plan: StagePlan[];
  if (world === 1) {
    plan = WORLD_PLAN.map(([kind, plannedLimit], i) => ({ kind, plannedLimit, twist: i === 9 ? 'boss' : 'plain' }));
  } else {
    const rand = campaignRng(world * 104729 + 17);
    const bossKind: CampaignGoalKind = (['obstacles', 'lines', 'obstacles', 'score'] as const)[world % 4];
    const kinds = WORLD_PLAN.map(([k]) => k);
    kinds.splice(kinds.lastIndexOf(bossKind), 1); // the boss takes one of its kind
    // a warm-up first stage (never lines in a row), then the rest shuffled with no kind twice in a row
    let rest = seededShuffle(kinds, rand);
    for (let tries = 0; tries < 50 && (rest[0] === 'combo' || rest.some((k, i) => i > 0 && k === rest[i - 1]) || rest[8] === bossKind); tries++) rest = seededShuffle(kinds, rand);
    const twists: CampaignTwist[] = ['clutter', 'frozen'];
    if (world >= CRATE_FIRST_WORLD) twists.push('crates');
    if (world >= 4) twists.push('fortress');
    if (world >= BOMB_FIRST_WORLD) twists.push('bombs');
    if (world >= VINE_FIRST_WORLD) twists.push('overgrown');
    if (world >= BALLOON_FIRST_WORLD) twists.push('balloons');
    if (world >= STEEL_FIRST_WORLD) twists.push('steel');
    if (world >= DYNAMITE_FIRST_WORLD) twists.push('dynamite');
    if (world >= LOCK_FIRST_WORLD) twists.push('locked');
    // stages 2-9: six twists (with more than six, a different six each world), at least two plain
    // stages, never one twice in a row
    const pool: CampaignTwist[] = [];
    const first = twists.length > 6 ? (world * 3) % twists.length : 0;
    for (let i = 0; pool.length < 6; i++) pool.push(twists[(first + i) % twists.length]);
    pool.push('plain', 'plain');
    let order = seededShuffle(pool, rand);
    for (let tries = 0; tries < 50 && order.some((t, i) => i > 0 && t !== 'plain' && t === order[i - 1]); tries++) order = seededShuffle(pool, rand);
    plan = [
      ...rest.map((kind, i) => ({ kind, plannedLimit: true, twist: (i === 0 ? 'plain' : order[i - 1]) as CampaignTwist })),
      { kind: bossKind, plannedLimit: true, twist: 'boss' as CampaignTwist },
    ];
  }
  worldPlanCache.set(world, plan);
  return plan;
}

/** Obstacle squares wanted on a stage before a shape is chosen (the shape picked is the closest). */
function campaignObstacleTarget(n: number, size: number): number {
  const world = Math.ceil(n / CAMPAIGN_WORLD_SIZE);
  const ws = n - (world - 1) * CAMPAIGN_WORLD_SIZE;
  const { kind, twist } = campaignWorldPlan(world)[ws - 1];
  const d = (n - 1) / (CAMPAIGN_STAGE_COUNT - 1);
  const share = 0.05 + d * 0.14 + (twist === 'boss' ? 0.05 : 0) + (kind === 'obstacles' ? 0.02 : kind === 'combo' ? -0.03 : 0);
  const k = (twist === 'frozen' ? 0.8 : twist === 'fortress' ? 1.2 : twist === 'crates' ? 1.15 : twist === 'clutter' ? 0.8 : 1) * (size === 10 ? 0.9 : 1);
  return Math.max(2, Math.round(size * size * share * k));
}

/** The shape of each stage of a world: the closest to its obstacle count, never twice in a world
 *  nor the last shape of the world before. */
const worldShapeCache = new Map<string, string[]>();
function campaignWorldShapes(world: number, size: number): string[] {
  const key = `${world}:${size}`;
  const hit = worldShapeCache.get(key);
  if (hit) return hit;
  const prevLast = world > 1 ? campaignWorldShapes(world - 1, size)[CAMPAIGN_WORLD_SIZE - 1] : '';
  const rand = campaignRng(world * 7907 + size * 31);
  const used = new Set<string>();
  const out: string[] = [];
  for (let ws = 1; ws <= CAMPAIGN_WORLD_SIZE; ws++) {
    const want = campaignObstacleTarget((world - 1) * CAMPAIGN_WORLD_SIZE + ws, size);
    let best = 'scatter', bestScore = 0.7; // nothing close enough: obstacles scattered at random
    for (const p of CAMPAIGN_PATTERNS) {
      const cells = patternCells(p.id, size);
      const count = cells.length, same = cells.join(';'); // two shapes can draw the same squares on a small board
      if (count < 2 || count > Math.floor(size * size * 0.25) || used.has(p.id) || used.has(same) || (ws === 1 && p.id === prevLast)) continue;
      const score = Math.abs(count - want) / want + rand() * 0.3;
      if (score < bestScore) { bestScore = score; best = p.id; }
    }
    if (best !== 'scatter') { used.add(best); used.add(patternCells(best, size).join(';')); }
    out.push(best);
  }
  worldShapeCache.set(key, out);
  return out;
}

/** Stages up to this one may have no move limit (teaching stages and early combo goals). */
export const CAMPAIGN_UNLIMITED_UNTIL = 100;

// Each stage's board is turned or mirrored by a seeded pick. Two stages could land on the very same
// board with the very same goal, which plays as a repeat under a new number, so a later stage that
// would repeat an earlier one turns its shape on (one of 8 ways) until it is new. Worked out once per
// board size, in stage order, from the normal (not easier) boards.
const campaignTurnShiftCache = new Map<number, { shifts: number[]; seen: Set<string> }>();
const campaignBoardKey = (c: CampaignStageConfig) => `${c.goal.kind}:${c.goal.target}|${c.initialGrid.map(r => r.join(',')).join(';')}`;

/** 8 turns or mirrors, then the same 8 with half the shape slid one square down, left, up or right. */
const CAMPAIGN_TURN_SHIFTS = 40;
const CAMPAIGN_SLIDES: [number, number][] = [[0, 0], [-1, 0], [0, 1], [1, 0], [0, -1]];

/** How many extra turns stage n's shape takes to avoid repeating an earlier stage (0 almost always). */
export function campaignTurnShift(stage: number, size: number): number {
  let entry = campaignTurnShiftCache.get(size);
  if (!entry) { entry = { shifts: [], seen: new Set() }; campaignTurnShiftCache.set(size, entry); }
  for (let m = entry.shifts.length + 1; m <= stage; m++) {
    let pick = 0, key = '';
    for (let k = 0; k < CAMPAIGN_TURN_SHIFTS; k++) {
      const candidate = campaignBoardKey(createCampaignStageConfig(m, size, { raw: true, turnShift: k }));
      if (k === 0) key = candidate;
      if (!entry.seen.has(candidate)) { pick = k; key = candidate; break; }
    }
    entry.shifts.push(pick);
    entry.seen.add(key);
  }
  return entry.shifts[stage - 1] ?? 0;
}

export function createCampaignStageConfig(stage: number, gridSize: number = 8, opts: { easier?: boolean; raw?: boolean; turnShift?: number } = {}): CampaignStageConfig {
  const n = Number.isFinite(stage) ? Math.max(1, Math.min(CAMPAIGN_STAGE_COUNT, Math.floor(stage))) : 1;
  const size = gridSize === 6 || gridSize === 8 || gridSize === 10 ? gridSize : 8;
  const world = Math.ceil(n / CAMPAIGN_WORLD_SIZE);
  const worldStage = n - (world - 1) * CAMPAIGN_WORLD_SIZE;
  const isBoss = worldStage === CAMPAIGN_WORLD_SIZE;
  const { kind, plannedLimit, twist } = campaignWorldPlan(world)[worldStage - 1];
  // d runs 0 to 1 over all 400 stages: goals, obstacles and the tightness of move limits grow with it
  const d = (n - 1) / (CAMPAIGN_STAGE_COUNT - 1);
  const area = size * size;
  const sizeK = size / 8;
  const easier = opts.easier === true;
  const rand = campaignRng(n * 7919 + size);

  // The shape, turned or mirrored, and its squares from the inside out
  const layout = campaignWorldShapes(world, size)[worldStage - 1];
  const turnShift = Math.max(0, Math.floor(opts.turnShift ?? campaignTurnShift(n, size))) % CAMPAIGN_TURN_SHIFTS;
  const turn = (Math.floor(rand() * 8) + turnShift) % 8;
  const [slideR, slideC] = CAMPAIGN_SLIDES[Math.floor(turnShift / 8)];
  const m = size / 2;
  const isCentre = (r: number, c: number) => r >= m - 1 && r <= m && c >= m - 1 && c <= m;
  let shape: [number, number][];
  if (layout === 'scatter') {
    const free: [number, number][] = [];
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!isCentre(r, c)) free.push([r, c]);
    shape = seededShuffle(free, rand).slice(0, campaignObstacleTarget(n, size));
    if (turnShift > 0) shape = shape.map(([r, c]) => transformCell(r, c, size, turnShift % 8));
  } else {
    shape = patternCells(layout, size).map(([r, c]) => transformCell(r, c, size, turn));
  }
  // A slide (only to break a repeat): the squares on the far half of the board step one square
  // toward the middle, the leading square first; a square whose step is taken (or is the middle) stays
  if (slideR || slideC) {
    const half = size / 2;
    const moves = (r: number, c: number) =>
      (slideC > 0 && c < half) || (slideC < 0 && c >= half) || (slideR > 0 && r < half) || (slideR < 0 && r >= half);
    const taken = new Set(shape.filter(([r, c]) => !moves(r, c)).map(([r, c]) => r * size + c));
    const lead = (x: [number, number]) => x[0] * slideR + x[1] * slideC;
    const slid: [number, number][] = shape.filter(([r, c]) => !moves(r, c));
    for (const [r, c] of shape.filter(([r, c]) => moves(r, c)).sort((a, b) => lead(b) - lead(a) || a[0] - b[0] || a[1] - b[1])) {
      const R = r + slideR, C = c + slideC;
      const to: [number, number] = !isCentre(R, C) && !taken.has(R * size + C) ? [R, C] : [r, c];
      taken.add(to[0] * size + to[1]);
      slid.push(to);
    }
    shape = slid;
  }
  const fromCentre = (x: [number, number]) => Math.abs(x[0] - (size - 1) / 2) + Math.abs(x[1] - (size - 1) / 2);
  shape.sort((a, b) => fromCentre(a) - fromCentre(b) || a[0] - b[0] || a[1] - b[1]);
  // The easier version keeps every third square of the shape out (at least 1 is left)
  const normalCount = shape.length;
  const cells = easier ? shape.filter((_, i) => i % 3 !== 2) : shape;
  const placed = Math.max(1, cells.length);

  // What goes on the squares
  const unlockedBombs = world >= BOMB_FIRST_WORLD, unlockedVines = world >= VINE_FIRST_WORLD, unlockedCrates = world >= CRATE_FIRST_WORLD;
  const unlockedBalloons = world >= BALLOON_FIRST_WORLD, unlockedSteel = world >= STEEL_FIRST_WORLD;
  const unlockedHourglass = world >= HOURGLASS_FIRST_WORLD, unlockedDynamite = world >= DYNAMITE_FIRST_WORLD, unlockedLocks = world >= LOCK_FIRST_WORLD;
  const iceShare = 0.3 + d * 0.2;
  const mix = (count: number) => {
    let bombs = 0, vines = 0, ice = 0, crates = 0, balloons = 0, steel = 0;
    let hourglass = 0, dynamite = 0, locks = 0, keys = 0;
    switch (twist) {
      case 'frozen': ice = count; break;
      case 'crates': crates = count; break;
      case 'fortress': break;
      case 'bombs': bombs = Math.min(count, size === 6 ? 2 : 3); break;
      case 'overgrown': vines = Math.min(count, size === 6 ? 2 : 3); break;
      case 'balloons': balloons = Math.min(count, Math.max(size === 6 ? 2 : 3, Math.round(count * 0.5))); break;
      case 'steel': steel = Math.max(1, Math.round(count * 0.4)); break;
      case 'dynamite': dynamite = Math.min(count, Math.max(2, Math.round(count * 0.3))); break;
      case 'locked': keys = 1; locks = Math.min(count - 1, Math.max(2, Math.round(count * 0.35))); break;
      case 'boss':
        bombs = unlockedBombs ? Math.min(count, world >= 13 ? 2 : 1) : 0;
        vines = unlockedVines ? Math.min(count - bombs, world >= 15 ? 2 : 1) : 0;
        if (unlockedLocks && count - bombs - vines >= 6) { keys = 1; locks = 2; }
        break;
      default:
        bombs = unlockedBombs && BOMB_WORLD_STAGES.has(worldStage) ? 1 : 0;
        vines = unlockedVines && VINE_WORLD_STAGES.has(worldStage) ? Math.min(1, count - bombs) : 0;
    }
    if (twist !== 'frozen' && twist !== 'crates' && twist !== 'fortress') {
      let left = count - bombs - vines - balloons - steel - dynamite - locks - keys;
      // from their worlds on: an hourglass and a stick of dynamite on most mixed stages
      if (unlockedHourglass && left >= 4) { hourglass = 1; left--; }
      if (unlockedDynamite && twist !== 'dynamite' && left >= 6) { dynamite = size === 10 && left >= 10 ? 2 : 1; left -= dynamite; }
      // from their worlds on, some balloons and a little steel on every mixed stage
      if (unlockedBalloons && twist !== 'balloons') { balloons = Math.round(left * 0.2); left -= balloons; }
      if (unlockedSteel && twist !== 'steel') { steel = Math.min(Math.round(left * 0.12), size === 6 ? 1 : 2); left -= steel; }
      ice = Math.min(left, Math.round(left * iceShare));
      crates = unlockedCrates ? Math.round((left - ice) * (twist === 'boss' ? 0.3 : 0.4)) : 0;
    }
    return { bombs, vines, ice, crates, balloons, steel, hourglass, dynamite, locks, keys,
      stone: count - bombs - vines - ice - crates - balloons - steel - hourglass - dynamite - locks - keys };
  };
  const mixed = mix(placed);
  const normalMix = mix(normalCount);

  // Bombs start with 8 moves, down to 5 by stage 400; one more on 10x10 and in a bomb rush, two more in the easier version
  const bombTimer = mixed.bombs > 0 ? Math.min(BOMB_MAX_TIMER, 8 - Math.round(d * 3) + (size === 10 ? 1 : 0) + (twist === 'bombs' ? 1 : 0) + (easier ? 2 : 0)) : 0;
  const vineEvery = twist === 'overgrown' ? 2 : VINE_GROW_EVERY;

  const grid = createEmptyGrid(size);
  const free = cells.map(x => x);
  const take = (pick: (x: [number, number], i: number) => boolean, count: number, value: (i: number) => number) => {
    let got = 0;
    for (let i = 0; i < free.length && got < count; i++) {
      if (!pick(free[i], i)) continue;
      const [r, c] = free[i];
      grid[r][c] = value(got);
      free.splice(i, 1); i--; got++;
    }
    return got;
  };
  // Bombs nearest the middle, never next to each other (a bomb rush starts 2 and 4 moves apart)
  const bombsAt: [number, number][] = [];
  take(x => bombsAt.every(b => Math.max(Math.abs(b[0] - x[0]), Math.abs(b[1] - x[1])) >= 2) && (bombsAt.push(x), true), mixed.bombs,
    i => bombCell(bombTimer + (twist === 'bombs' ? i * 2 : 0)));
  if (bombsAt.length < mixed.bombs) take(() => true, mixed.bombs - bombsAt.length, () => bombCell(bombTimer));
  // Steel next nearest the middle (three lines through it are easier there), vines at the far ends
  // of the shape, ice on every other square, balloons and crates spread through the rest
  take(() => true, mixed.steel, () => steelCell(STEEL_HITS));
  // The key near the middle, where it is easy to reach; dynamite spread among the rest of the shape
  take(() => true, mixed.keys, () => KEY_CELL_VALUE);
  const dynamiteGot = take((_, i) => i % 3 === 1, mixed.dynamite, () => DYNAMITE_CELL_VALUE);
  take(() => true, mixed.dynamite - dynamiteGot, () => DYNAMITE_CELL_VALUE);
  free.reverse();
  // the far ends: vines, the locks (out of the way until the key opens them) and the hourglass
  take(() => true, mixed.vines, () => VINE_CELL_VALUE);
  take(() => true, mixed.locks, () => LOCK_CELL_VALUE);
  const hourglassGot = take((_, i) => i % 2 === 1, mixed.hourglass, () => HOURGLASS_CELL_VALUE);
  take(() => true, mixed.hourglass - hourglassGot, () => HOURGLASS_CELL_VALUE);
  free.reverse();
  const iceGot = take(([r, c]) => (r + c) % 2 === 0, mixed.ice, () => ICE_CELL_VALUE);
  take(() => true, mixed.ice - iceGot, () => ICE_CELL_VALUE);
  const balloonGot = take((_, i) => i % 2 === 1, mixed.balloons, () => BALLOON_CELL_VALUE);
  take(() => true, mixed.balloons - balloonGot, () => BALLOON_CELL_VALUE);
  take((_, i) => i % 2 === 0, mixed.crates, () => CRATE_CELL_VALUE);
  take(() => true, free.length, () => STONE_CELL_VALUE);
  const counts = countObstaclesByKind(grid);

  // Cluttered: plain blocks on some empty squares (never a full row or column)
  let junkCount = 0;
  if (twist === 'clutter') {
    const want = Math.round(area * (0.06 + d * 0.04) * (easier ? 0.5 : 1));
    const spots: [number, number][] = [];
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!isCentre(r, c) && grid[r][c] === 0) spots.push([r, c]);
    for (const [r, c] of seededShuffle(spots, rand)) {
      if (junkCount >= want) break;
      grid[r][c] = 1 + Math.floor(rand() * 6);
      if (grid[r].every(v => v !== 0) || grid.every(row => row[c] !== 0)) { grid[r][c] = 0; continue; }
      junkCount++;
    }
  }

  // Goal
  let target: number;
  switch (kind) {
    case 'score': target = Math.round((70 + d * 580) * sizeK / 5) * 5; break;
    case 'lines': target = Math.round(5 + d * 17); break;
    case 'combo': target = d < 0.1 ? 2 : 3; break;
    default: target = placed; // break every obstacle
  }
  const goal: CampaignGoal = { kind, target };

  // Moves and stars come from the normal stage, so the easier version keeps the same star bar.
  // Bombs and vines cost a few moves more (clear the bomb in time, cut the vines back).
  const normalGoal: CampaignGoal = kind === 'obstacles' ? { kind, target: normalCount } : goal;
  const edgeCount = shape.filter(([r, c]) => edgeDist(r, c, size) === 0).length;
  // each steel plate needs two clears more than stone, ice one more
  const expected = estimateCampaignMoves(normalGoal, size, normalMix.ice + normalMix.steel * (STEEL_HITS - 1), edgeCount)
    + (normalMix.bombs * 2 + normalMix.vines * (vineEvery === 2 ? 4 : 3)) * sizeK * sizeK;
  // World 1 follows its teaching plan; after that every goal but lines in a row has a move limit,
  // and from stage 101 on every stage has one.
  // The limit tightens over the 400 stages (less on 10x10) and always stays above the two-star bar.
  const limited = isBoss || (world === 1 ? plannedLimit : kind !== 'combo' || n > CAMPAIGN_UNLIMITED_UNTIL);
  const factor = 1.75 - d * (size === 10 ? 0.15 : 0.3) + (kind === 'combo' ? 0.3 : 0);
  // A few stages the bot found far harder than the rest get some extra moves (measured, see below).
  const extraMoves = opts.raw ? 0 : CAMPAIGN_EXTRA_MOVES[size as 6 | 8 | 10]?.[n] ?? 0;
  const normalLimit = limited ? Math.ceil(expected * factor) + extraMoves : 0;
  const moveLimit = easier && normalLimit > 0 ? Math.ceil(normalLimit * EASIER_MOVE_FACTOR) : normalLimit;
  // Three stars: the moves a simple bot needed on this very stage (its median win), so roughly half
  // of good games earn three stars in every world. Kept near the estimate and always under two stars.
  const twoStar = Math.ceil(expected * 1.3);
  const measured = (opts.raw ? 0 : CAMPAIGN_STAR_BARS[size as 6 | 8 | 10]?.[n - 1]) || Math.ceil(expected);
  const threeStar = Math.min(twoStar - 1, Math.ceil(expected * 1.25), Math.max(Math.ceil(expected * 0.55), measured));
  const starMoves: [number, number] = [threeStar, twoStar];

  return {
    stage: n,
    world,
    worldName: CAMPAIGN_WORLDS[world - 1],
    worldStage,
    isBoss,
    goal,
    moveLimit,
    starMoves,
    layout,
    twist,
    targetScore: kind === 'score' ? target : 0,
    iceCount: counts.ice,
    stoneCount: counts.stone,
    crateCount: counts.crate,
    bombCount: counts.bomb,
    vineCount: counts.vine,
    balloonCount: counts.balloon,
    steelCount: counts.steel,
    bombTimer,
    vineEvery,
    junkCount,
    // 15 more coins a stage up to 200, then 5 more a stage
    rewardCoins: (120 + Math.min(n, CAMPAIGN_FIRST_ROUND) * 15 + Math.max(0, n - CAMPAIGN_FIRST_ROUND) * 5) * (isBoss ? 2 : 1),
    initialGrid: grid,
    ...(easier ? { easier: true } : {}),
  };
}

/** The twist's name for the top bar, or the world's name on a plain stage ("Easier version" wins). */
export function campaignStageLabel(config: CampaignStageConfig): string {
  if (config.easier) return 'Easier version';
  return config.twist === 'plain' ? config.worldName : CAMPAIGN_TWISTS[config.twist].label;
}

/** Typical moves a steady player needs for a goal (tuned with the bot in campaign.test.ts). */
export function estimateCampaignMoves(goal: CampaignGoal, size: number, iceCount: number, edgeCount = 0): number {
  const sizeK = size / 8;
  switch (goal.kind) {
    case 'score': return Math.max(8, goal.target / 11);
    case 'lines': return Math.max(8, goal.target * 2.3 * sizeK);
    case 'combo': return 8 + goal.target * 6;
    // obstacles on the edge of the board take longer: only one line through them is easy to fill
    default: return Math.max(8, (goal.target + iceCount + edgeCount * 0.7) * 1.3 * sizeK * sizeK + 5);
  }
}

export interface CampaignProgress {
  score: number;
  lines: number;
  bestCombo: number;
  grid: number[][];
  /** Obstacles broken so far this stage. Bursting bombs and growing vines add obstacles, so the
   *  goal counts what was broken rather than what is left; without it (old saves, the test bot)
   *  progress falls back to target minus what is left on the board. */
  obstaclesBroken?: number;
}

/** What broke in a square: an obstacle, or cracked ice going (already broken, so not scored). */
export type BrokenKind = ObstacleKind | 'cracked-ice';
export interface BrokenObstacle { r: number; c: number; kind: BrokenKind }

/** Obstacle squares that broke between two boards (a line clear, a bomb piece or a power-up), for
 *  the break effect, sounds and score pops: stone, crates, vines and bombs that went, ice that
 *  cracked or shattered, steel that took a hit, and cracked ice that went. Compare before the
 *  bombs tick (a bomb that
 *  bursts is not broken). */
export function findBrokenObstacles(before: number[][], after: number[][]): BrokenObstacle[] {
  const out: BrokenObstacle[] = [];
  for (let r = 0; r < before.length; r++) {
    for (let c = 0; c < (before[r]?.length ?? 0); c++) {
      const was = before[r][c];
      const now = after[r]?.[c];
      if (was === ICE_CELL_VALUE) {
        if (now !== ICE_CELL_VALUE) out.push({ r, c, kind: 'ice' });
      } else if (was === CRACKED_ICE_CELL_VALUE) {
        if (now === 0) out.push({ r, c, kind: 'cracked-ice' });
      } else if (steelHitsLeft(was) > 0) {
        if (steelHitsLeft(now ?? 0) < steelHitsLeft(was)) out.push({ r, c, kind: 'steel' });
      } else {
        const kind = obstacleKind(was);
        if (kind && now === 0) out.push({ r, c, kind });
      }
    }
  }
  return out;
}

/** Obstacle squares that stopped being obstacles between two boards (fully broken: steel on its
 *  last hit, ice once it cracks). Compare before the bombs tick, so new stone and vines don't count. */
export function countObstaclesCleared(before: number[][], after: number[][]): number {
  let n = 0;
  for (let r = 0; r < before.length; r++) {
    for (let c = 0; c < (before[r]?.length ?? 0); c++) {
      if (isObstacleCell(before[r][c]) && !isObstacleCell(after[r]?.[c] ?? 0)) n++;
    }
  }
  return n;
}

/** Obstacles still to break (steel until its last hit). Cracked ice is broken. */
export function countObstacles(grid: number[][]): number {
  let n = 0;
  for (const row of grid) for (const v of row) if (isObstacleCell(v)) n++;
  return n;
}

/** Obstacles still to break, by type, for the goal line (a swatch and a number each). */
export function countObstaclesByKind(grid: number[][]): Record<ObstacleKind, number> {
  const out: Record<ObstacleKind, number> = { stone: 0, ice: 0, crate: 0, bomb: 0, vine: 0, balloon: 0, steel: 0, hourglass: 0, dynamite: 0, lock: 0, key: 0 };
  for (const row of grid) for (const v of row) {
    const k = obstacleKind(v);
    if (k) out[k]++;
  }
  return out;
}

/** The obstacle types a board holds, in the order the goal line lists them. */
export const OBSTACLE_ORDER: ObstacleKind[] = ['stone', 'ice', 'steel', 'crate', 'balloon', 'bomb', 'vine', 'dynamite', 'hourglass', 'key', 'lock'];

export interface ObstacleTick {
  grid: number[][];
  /** Moves since a vine was last cleared or grew (it grows at VINE_GROW_EVERY). */
  vineMoves: number;
  /** Bombs that reached 0 with this move and burst. */
  burst: { r: number; c: number }[];
  /** Squares the bursts turned to stone. */
  petrified: { r: number; c: number }[];
  /** The square a vine grew into, if one grew. */
  grown: { r: number; c: number } | null;
  /** A bomb has just come down to 3 moves. */
  bombWarning: boolean;
}

/**
 * What the board does after each placed piece in Campaign (power-ups don't use a move, so they
 * don't call this). `before` is the board before the piece went down and `after` the board once
 * its lines cleared. Every bomb left loses a move; one at 0 bursts and turns the 8 squares around
 * it to stone (empty squares, blocks and cracked ice; other obstacles stay as they are). Vines:
 * after VINE_GROW_EVERY moves in a row without clearing a vine, one vine grows into an empty
 * square next to a vine. `seed` (stage and move number) picks the square, so it is repeatable.
 */
export function advanceCampaignObstacles(
  before: number[][],
  after: number[][],
  vineMoves: number,
  seed: number,
  /** Moves without a vine clear before one grows (CampaignStageConfig.vineEvery). */
  growEvery: number = VINE_GROW_EVERY
): ObstacleTick {
  const size = after.length;
  const grid = after.map(row => row.slice());
  const burst: { r: number; c: number }[] = [];
  let bombWarning = false;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const t = bombTimer(grid[r][c]);
      if (t === 0) continue;
      if (t <= 1) burst.push({ r, c });
      else {
        grid[r][c] = bombCell(t - 1);
        if (t - 1 === 3) bombWarning = true;
      }
    }
  }
  for (const b of burst) grid[b.r][b.c] = 0;
  const petrified: { r: number; c: number }[] = [];
  for (const b of burst) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = b.r + dr, c = b.c + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const v = grid[r][c];
        if (v === 0 || (v >= 1 && v <= 9) || v === CRACKED_ICE_CELL_VALUE) {
          grid[r][c] = STONE_CELL_VALUE;
          petrified.push({ r, c });
        }
      }
    }
  }

  let vineCleared = false;
  let vinesLeft = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (before[r]?.[c] === VINE_CELL_VALUE && grid[r][c] !== VINE_CELL_VALUE) vineCleared = true;
      if (grid[r][c] === VINE_CELL_VALUE) vinesLeft++;
    }
  }
  let nextVineMoves = vinesLeft === 0 || vineCleared ? 0 : Math.max(0, Math.floor(vineMoves) || 0) + 1;
  let grown: { r: number; c: number } | null = null;
  if (nextVineMoves >= Math.max(1, Math.floor(growEvery) || VINE_GROW_EVERY)) {
    nextVineMoves = 0;
    const seen = new Set<number>();
    const spots: { r: number; c: number }[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] !== VINE_CELL_VALUE) continue;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size || grid[rr][cc] !== 0 || seen.has(rr * size + cc)) continue;
          seen.add(rr * size + cc);
          spots.push({ r: rr, c: cc });
        }
      }
    }
    spots.sort((a, b) => a.r - b.r || a.c - b.c);
    if (spots.length > 0) {
      grown = spots[Math.floor(campaignRng(seed)() * spots.length)];
      grid[grown.r][grown.c] = VINE_CELL_VALUE;
    }
  }
  return { grid, vineMoves: nextVineMoves, burst, petrified, grown, bombWarning };
}

/** How far along the goal is: `current` of `target` (obstacles: broken of total). */
export function campaignGoalProgress(config: CampaignStageConfig, p: CampaignProgress): { current: number; target: number; met: boolean } {
  const g = config.goal;
  let current: number;
  if (g.kind === 'score') current = p.score;
  else if (g.kind === 'lines') current = p.lines;
  else if (g.kind === 'combo') current = p.bestCombo;
  else {
    const left = countObstacles(p.grid);
    const broken = typeof p.obstaclesBroken === 'number' && Number.isFinite(p.obstaclesBroken)
      ? Math.max(0, Math.floor(p.obstaclesBroken))
      : 0;
    // Broken obstacles count up and never go back; a clear board is always a win.
    current = left === 0 ? g.target : Math.max(broken, g.target - left);
  }
  return { current: Math.min(current, g.target), target: g.target, met: current >= g.target };
}

export function isCampaignGoalMet(config: CampaignStageConfig, p: CampaignProgress): boolean {
  return campaignGoalProgress(config, p).met;
}

/** Stars for a clear: 3 within the first threshold of moves, 2 within the second, else 1. */
export function campaignStars(config: CampaignStageConfig, movesUsed: number): 1 | 2 | 3 {
  if (movesUsed <= config.starMoves[0]) return 3;
  if (movesUsed <= config.starMoves[1]) return 2;
  return 1;
}

/** One line saying what to do, for the map, the stage screen and the top bar. */
export function describeCampaignGoal(config: CampaignStageConfig): string {
  const g = config.goal;
  const what =
    g.kind === 'score' ? `Score ${g.target.toLocaleString()} points`
    : g.kind === 'lines' ? `Clear ${g.target} lines`
    : g.kind === 'combo' ? `Clear lines ${g.target} moves in a row`
    : `Break all ${g.target} obstacles`;
  return config.moveLimit > 0 ? `${what} in ${config.moveLimit} moves` : what;
}

export interface PuzzleDefinition {
  stage: number;
  name: string;
  description: string;
  moveLimit: number;
  targetLines: number;
  gridSize: number;
  initialGrid: number[][];
  tray: BlockShape[];
}

// Puzzle Lab: 100 puzzles in five tiers. Puzzles 1-30 are hand-made: each is built for any board
// size (6, 8 or 10) from target lines with holes; the tray has exactly the pieces to fill them.
// Puzzles 31-100 come from scripts/puzzles/generate.ts (src/puzzleData.ts): a 6x6 core placed in
// the middle of the board, with its target lines running across the whole board. In Master
// (31-65) at least one order of the three pieces fails; in Genius (66-100) at most two work.
// Tests solve every puzzle on every board size (phase13, next-round).
type Cell = [number, number];
/** Side of the generated puzzles' core (fits the 6x6 board). */
export const PUZZLE_CORE = 6;
interface PuzzleSpec {
  name: string;
  description: string;
  build: (s: number, m: number) => { rows: number[]; cols: number[]; holes: Cell[]; tray: number[][][]; targetLines?: number };
}

export const PUZZLE_COUNT = 30 + GENERATED_PUZZLES.length;

/** The picker groups puzzles into these tiers. They cover 1..PUZZLE_COUNT with no gaps. */
export const PUZZLE_TIERS: { name: string; first: number; last: number }[] = [
  { name: 'Starter', first: 1, last: 10 },
  { name: 'Tricky', first: 11, last: 20 },
  { name: 'Expert', first: 21, last: 30 },
  { name: 'Master', first: 31, last: 65 },
  { name: 'Genius', first: 66, last: 100 },
];

export function getPuzzleTier(stage: number): { name: string; first: number; last: number } {
  return PUZZLE_TIERS.find(t => stage >= t.first && stage <= t.last) ?? PUZZLE_TIERS[PUZZLE_TIERS.length - 1];
}

// Piece shapes used by the puzzles from 11 on (all are in the game's own piece list).
const P_I1 = [[1]], P_I2 = [[1, 1]], P_I2V = [[1], [1]], P_I3V = [[1], [1], [1]], P_I4V = [[1], [1], [1], [1]];
const P_O = [[1, 1], [1, 1]], P_O3 = [[1, 1, 1], [1, 1, 1], [1, 1, 1]];
const P_R23 = [[1, 1, 1], [1, 1, 1]], P_R32 = [[1, 1], [1, 1], [1, 1]];
const P_LB = [[0, 1], [1, 1]], P_LC = [[1, 1], [1, 0]];
const P_TDN = [[1, 1, 1], [0, 1, 0]], P_TUP = [[0, 1, 0], [1, 1, 1]], P_TRT = [[1, 0], [1, 1], [1, 0]];
const P_S = [[0, 1, 1], [1, 1, 0]], P_Z = [[1, 1, 0], [0, 1, 1]], P_SV = [[1, 0], [1, 1], [0, 1]];
const P_U = [[1, 0, 1], [1, 1, 1]], P_UN = [[1, 1, 1], [1, 0, 1]];
const P_PLUS = [[0, 1, 0], [1, 1, 1], [0, 1, 0]];
const P_BL1 = [[1, 0, 0], [1, 0, 0], [1, 1, 1]], P_BL2 = [[0, 0, 1], [0, 0, 1], [1, 1, 1]];
const P_BL3 = [[1, 1, 1], [1, 0, 0], [1, 0, 0]], P_BL4 = [[1, 1, 1], [0, 0, 1], [0, 0, 1]];
const P_L4G = [[1, 0, 0], [1, 1, 1]], P_L4H = [[0, 0, 1], [1, 1, 1]];

const PUZZLES: PuzzleSpec[] = [
  {
    name: 'Three rows',
    description: 'Fill the gap in each row.',
    build: (_s, m) => ({
      rows: [m - 1, m, m + 1], cols: [],
      holes: [m - 1, m, m + 1].flatMap(r => [[r, m - 1], [r, m]] as Cell[]),
      tray: [[[1, 1]], [[1, 1]], [[1, 1]]],
    }),
  },
  {
    name: 'Square and bar',
    description: 'One square, one bar, one single. Three rows to clear.',
    build: (_s, m) => ({
      rows: [m - 1, m, m + 1], cols: [],
      holes: [[m - 1, m - 1], [m - 1, m], [m, m - 1], [m, m], [m + 1, 0], [m + 1, 1], [m + 1, 2]],
      tray: [[[1, 1], [1, 1]], [[1, 1]], [[1]]],
    }),
  },
  {
    name: 'Three columns',
    description: 'Fill the gap in each column.',
    build: (_s, m) => ({
      rows: [], cols: [m - 1, m, m + 1],
      holes: [[0, m - 1], [1, m - 1], [2, m], [3, m], [4, m + 1], [5, m + 1]],
      tray: [[[1], [1]], [[1], [1]], [[1], [1]]],
    }),
  },
  {
    name: 'Patch the gap',
    description: 'Clearing one line breaks the other. Use the single block to repair it.',
    build: (s, m) => ({
      rows: [m], cols: [s - 1],
      holes: [[m, 0], [m, 1], [0, s - 1], [1, s - 1]],
      tray: [[[1, 1]], [[1], [1]], [[1]]],
    }),
  },
  {
    name: 'Cross',
    description: 'Clear the row and the column with the same move.',
    build: (_s, m) => ({
      rows: [m], cols: [m],
      holes: [[m - 1, m], [m, m - 1], [m, m], [m, m + 1], [m + 1, m]],
      tray: [[[1, 1, 1]], [[1]], [[1]]],
    }),
  },
  {
    name: 'Corner',
    description: 'Two rows on top, a corner below. Four lines to clear.',
    build: s => ({
      rows: [0, 1, s - 1], cols: [s - 1],
      holes: [[0, 0], [0, 1], [1, 0], [1, 1], [s - 1, s - 3], [s - 1, s - 2], [s - 1, s - 1], [s - 2, s - 1], [s - 3, s - 1]],
      tray: [[[1, 1], [1, 1]], [[0, 0, 1], [0, 0, 1], [1, 1, 1]], [[1], [1]]],
    }),
  },
  {
    name: 'Five rows',
    description: 'Clear five rows with three pieces.',
    build: (s, m) => ({
      rows: [0, 1, m, s - 2, s - 1], cols: [],
      holes: [[0, 1], [0, 2], [1, 0], [1, 1], [m, m - 1], [m, m], [m, m + 1], [s - 2, s - 2], [s - 2, s - 1], [s - 1, s - 2], [s - 1, s - 1]],
      tray: [[[0, 1, 1], [1, 1, 0]], [[1, 1, 1]], [[1, 1], [1, 1]]],
    }),
  },
  {
    name: 'Five columns',
    description: 'Clear five columns with three pieces.',
    build: (s, m) => ({
      rows: [], cols: [0, 1, 2, s - 2, s - 1],
      holes: [[0, 0], [0, 1], [0, 2], [1, 1], [m - 1, s - 2], [m, s - 2], [s - 1, s - 1]],
      tray: [[[1, 1, 1], [0, 1, 0]], [[1], [1]], [[1]]],
    }),
  },
  {
    name: 'Mirror',
    description: 'Two corners finish the same two rows.',
    build: (s, m) => ({
      rows: [m - 1, m, m + 1], cols: [],
      holes: [[m - 1, 0], [m - 1, 1], [m, 0], [m - 1, s - 1], [m, s - 2], [m, s - 1], [m + 1, m]],
      tray: [[[1, 1], [1, 0]], [[0, 1], [1, 1]], [[1]]],
    }),
  },
  {
    name: 'Triple cross',
    description: 'One row and two columns. Clear all three with the last move.',
    build: (s, m) => ({
      rows: [m], cols: [m - 1, m + 1],
      holes: [[m, m - 1], [m, m], [m, m + 1], [0, m - 1], [s - 1, m + 1]],
      tray: [[[1, 1, 1]], [[1]], [[1]]],
    }),
  },
  // Tricky (11-20)
  {
    name: 'Big square',
    description: 'Three rows share one square hole. Only one piece fills it exactly.',
    build: (_s, m) => ({
      rows: [m - 1, m, m + 1], cols: [],
      holes: [m - 1, m, m + 1].flatMap(r => [[r, m - 1], [r, m], [r, m + 1]] as Cell[]),
      tray: [P_R23, P_O3, P_R32],
    }),
  },
  {
    name: 'Lid',
    description: 'Three columns are open at the top. Put a lid on them.',
    build: (_s, m) => ({
      rows: [], cols: [m - 1, m, m + 1],
      holes: [[0, m - 1], [0, m], [0, m + 1], [1, m - 1], [1, m], [1, m + 1]],
      tray: [P_R32, P_O, P_R23],
    }),
  },
  {
    name: 'Deep well',
    description: 'A narrow well four rows deep. Clear all four rows with one piece.',
    build: s => ({
      rows: [s - 4, s - 3, s - 2, s - 1], cols: [],
      holes: [[s - 4, s - 1], [s - 3, s - 1], [s - 2, s - 1], [s - 1, s - 1]],
      tray: [P_I3V, P_I4V, P_I2],
    }),
  },
  {
    name: 'Staircase',
    description: 'Six gaps in steps. One piece is a trap.',
    build: (s, m) => ({
      rows: [m - 1, m, m + 1], cols: [],
      holes: [[m - 1, s - 1], [m, s - 2], [m, s - 1], [m + 1, s - 3], [m + 1, s - 2], [m + 1, s - 1]],
      tray: [P_LB, P_BL2, P_I1],
    }),
  },
  {
    name: 'Zigzag',
    description: 'One zigzag finishes two rows. The other zigzag does not fit.',
    build: (s, m) => ({
      rows: [m - 1, m, m + 1], cols: [],
      holes: [[m - 1, 1], [m - 1, 2], [m, 0], [m, 1], [m + 1, s - 2], [m + 1, s - 1]],
      tray: [P_Z, P_S, P_I2],
    }),
  },
  {
    name: 'Two hooks',
    description: 'Two hooks lock into the bottom rows.',
    build: s => ({
      rows: [s - 2, s - 1], cols: [],
      holes: [[s - 2, 0], [s - 1, 0], [s - 1, 1], [s - 1, 2], [s - 2, s - 1], [s - 1, s - 3], [s - 1, s - 2], [s - 1, s - 1]],
      tray: [P_TUP, P_L4G, P_L4H],
    }),
  },
  {
    name: 'U-turn',
    description: 'One U fits the gap. The other is upside down.',
    build: s => ({
      rows: [s - 2, s - 1], cols: [],
      holes: [[s - 2, 0], [s - 2, 1], [s - 2, 2], [s - 1, 0], [s - 1, 2], [s - 2, s - 1], [s - 1, s - 1]],
      tray: [P_U, P_UN, P_I2V],
    }),
  },
  {
    name: 'Make room',
    description: 'The big square does not fit yet. Clear the row in its way first.',
    build: s => ({
      rows: [s - 3, s - 1], cols: [],
      holes: [[s - 3, 0], [s - 1, s - 3], [s - 1, s - 2], [s - 1, s - 1]],
      tray: [P_O3, P_I1, P_R32],
    }),
  },
  {
    name: 'Pair of Ts',
    description: 'Two Ts, one up and one down, close two rows.',
    build: (s, m) => ({
      rows: [m - 1, m], cols: [],
      holes: [[m - 1, 0], [m - 1, 1], [m - 1, 2], [m, 1], [m - 1, s - 2], [m, s - 3], [m, s - 2], [m, s - 1]],
      tray: [P_TDN, P_TRT, P_TUP],
    }),
  },
  {
    name: 'Comb',
    description: 'Three columns with six teeth missing. One piece fills five of them.',
    build: (s, m) => ({
      rows: [], cols: [m - 1, m, m + 1],
      holes: [[0, m - 1], [0, m + 1], [1, m - 1], [1, m], [1, m + 1], [s - 1, m]],
      tray: [P_U, P_I1, P_UN],
    }),
  },
  // Expert (21-30)
  {
    name: 'Last bar',
    description: 'Place the corner first. Then one bar clears two rows and a column together.',
    build: (s, m) => ({
      rows: [m - 1, m], cols: [s - 1],
      holes: [[m - 1, 0], [m - 1, 1], [m - 1, 2], [m, 0], [m - 1, s - 1], [m, s - 1], [m + 1, s - 1]],
      tray: [P_BL3, P_I3V, P_I2],
    }),
  },
  {
    name: 'Domino effect',
    description: 'Clear the top row to make room. Then the big square clears three columns at once.',
    build: s => ({
      rows: [0], cols: [0, 1, 2],
      holes: [[0, s - 1], [1, 0], [2, 0], [1, 1], [2, 1], [1, 2], [2, 2]],
      tray: [P_O3, P_I1, P_R32],
    }),
  },
  {
    name: 'Overhang',
    description: 'Each corner finishes one line. Clearing one breaks the other where they cross. The cross mends it.',
    build: (s, m) => ({
      rows: [m], cols: [m],
      holes: [[m, 0], [m, 1], [m, 2], [s - 1, m], [s - 2, m], [s - 3, m]],
      tray: [P_BL1, P_BL4, P_PLUS],
    }),
  },
  {
    name: 'Hash',
    description: 'Four lines cross. Finish the ends first, then clear all four at once.',
    build: (_s, m) => ({
      rows: [m - 1, m + 1], cols: [m - 1, m + 1],
      holes: [[m - 1, m], [m + 1, m], [m, m - 1], [m, m + 1], [m - 1, 0], [0, m + 1]],
      tray: [P_PLUS, P_I1, P_I1],
    }),
  },
  {
    name: 'Squeeze',
    description: 'Two rows and a column meet at the right edge. Keep the bar for their meeting point until last.',
    build: (s, m) => ({
      rows: [m - 1, m + 1], cols: [s - 1],
      holes: [[m - 1, s - 1], [m, s - 1], [m + 1, s - 1], [m - 1, 0], [m + 1, 0], [0, s - 1]],
      tray: [P_I3V, P_I3V, P_I1],
    }),
  },
  {
    name: 'Tower and floor',
    description: 'Whatever you clear first breaks the other. Use the spare bar to repair it.',
    build: (s, m) => ({
      rows: [s - 1], cols: [m - 1, m],
      holes: [[0, m - 1], [1, m - 1], [1, m], [2, m], [s - 1, s - 2], [s - 1, s - 1]],
      tray: [P_SV, P_I2, P_I2],
    }),
  },
  {
    name: 'Elbow',
    description: 'A row and a column share a corner piece. It has to be the last move.',
    build: (s, m) => ({
      rows: [m], cols: [m],
      holes: [[m, m - 2], [m, m - 1], [m, m], [m + 1, m], [m + 2, m], [m, s - 1], [0, m]],
      tray: [P_BL4, P_I1, P_I1],
    }),
  },
  {
    name: 'Window',
    description: 'Fill the edges first. Then one square clears four lines.',
    build: (_s, m) => ({
      rows: [m - 1, m], cols: [m - 1, m],
      holes: [[m - 1, m - 1], [m - 1, m], [m, m - 1], [m, m], [m - 1, 0], [m, 0], [0, m - 1], [0, m]],
      tray: [P_O, P_I2V, P_I2],
    }),
  },
  {
    name: 'Frame',
    description: 'Four open corners, three pieces. Close two corners, then the single block finishes two sides.',
    build: s => ({
      rows: [0, s - 1], cols: [0, s - 1],
      holes: [[0, 0], [0, 1], [1, 0], [s - 1, s - 1], [s - 1, s - 2], [s - 2, s - 1], [0, s - 1], [s - 1, 0]],
      tray: [P_LC, P_LB, P_I1],
      targetLines: 2,
    }),
  },
  {
    name: 'Hook',
    description: 'A big corner clears a row and a column at once. Then repair the top row\'s corner.',
    build: s => ({
      rows: [0, s - 1], cols: [0],
      holes: [[s - 1, 0], [s - 1, 1], [s - 1, 2], [s - 2, 0], [s - 3, 0], [0, s - 2], [0, s - 1]],
      tray: [P_BL1, P_I2, P_I1],
    }),
  },
];

interface BuiltPuzzle { grid: number[][]; tray: number[][][]; name: string; description: string; targetLines: number }

function buildHandMadePuzzle(spec: PuzzleSpec, size: number, mid: number): BuiltPuzzle {
  const { rows, cols, holes, tray, targetLines } = spec.build(size, mid);
  const grid = createEmptyGrid(size);
  for (const r of rows) for (let c = 0; c < size; c++) grid[r][c] = ((r + c) % 6) + 1;
  for (const c of cols) for (let r = 0; r < size; r++) grid[r][c] = ((r + c) % 6) + 1;
  for (const [r, c] of holes) grid[r][c] = 0;
  return { grid, tray, name: spec.name, description: spec.description, targetLines: targetLines ?? rows.length + cols.length };
}

/** Places a generated 6x6 core in the middle of the board; its target lines run across the whole board. */
export function buildGeneratedPuzzle(p: GeneratedPuzzle, size: number, tierName: string): BuiltPuzzle {
  const o = (size - PUZZLE_CORE) / 2;
  const grid = createEmptyGrid(size);
  const fill = (r: number, c: number) => { grid[r][c] = ((r + c) % 6) + 1; };
  for (const r of p.rows) for (let c = 0; c < size; c++) if (c < o || c >= o + PUZZLE_CORE) fill(r + o, c);
  for (const c of p.cols) for (let r = 0; r < size; r++) if (r < o || r >= o + PUZZLE_CORE) fill(r, c + o);
  p.core.forEach((line, r) => { for (let c = 0; c < PUZZLE_CORE; c++) if (line[c] === '1') fill(r + o, c + o); });
  const orders = p.orders[size === 6 ? 0 : size === 8 ? 1 : 2];
  const how = orders >= 6 ? 'Any order works.' : orders === 1 ? 'Only one order of the pieces works.' : `${orders} of the 6 orders of the pieces work.`;
  return { grid, tray: p.tray, name: tierName, description: how, targetLines: p.lines };
}

export function createPuzzleDefinition(stage: number, gridSize: number = 8): PuzzleDefinition {
  const cleanStage = Number.isFinite(stage) ? Math.max(1, Math.min(PUZZLE_COUNT, Math.floor(stage))) : 1;
  const size = gridSize === 6 || gridSize === 8 || gridSize === 10 ? gridSize : 8;
  const mid = Math.floor(size / 2);
  const made = cleanStage <= PUZZLES.length
    ? buildHandMadePuzzle(PUZZLES[cleanStage - 1], size, mid)
    : buildGeneratedPuzzle(GENERATED_PUZZLES[cleanStage - PUZZLES.length - 1], size, getPuzzleTier(cleanStage).name);
  const { grid, tray, name, description, targetLines } = made;
  return {
    stage: cleanStage,
    name,
    description,
    moveLimit: tray.length,
    targetLines,
    gridSize: size,
    initialGrid: grid,
    tray: tray.map((shape, i) => ({
      id: `puz-${cleanStage}-${i}`,
      grid: shape.map(r => [...r]),
      color: ((cleanStage + i) % 6) + 1,
      rarity: 'common' as Rarity,
      type: 'standard' as BlockType,
    })),
  };
}

/** Campaign is stored as 'level' (older builds used 'campaign'). */
export function isCampaignMode(gameMode: string): boolean {
  return gameMode === 'level' || gameMode === 'campaign';
}

export interface PuzzleMove {
  /** Index of the piece in the tray. */
  piece: number;
  row: number;
  col: number;
}

/** A way to solve a puzzle that places the pieces in this order. */
export interface PuzzleOrderSolution {
  /** Tray indexes in the order they are placed (every piece, even if the puzzle is solved sooner). */
  order: number[];
  moves: PuzzleMove[];
}

function permutations(n: number): number[][] {
  if (n <= 0) return [[]];
  const out: number[][] = [];
  for (const rest of permutations(n - 1)) for (let i = 0; i <= rest.length; i++) out.push([...rest.slice(0, i), n - 1, ...rest.slice(i)]);
  return out.sort((a, b) => a.join().localeCompare(b.join()));
}

/**
 * Fast puzzle search on row bitmasks (same rules as evaluatePlacementMove: full rows and columns
 * clear together; solved when the target is reached or the board is empty). For every order of the
 * tray, returns one solution if that order can win. Used by the hint, the generator and the tests.
 */
export function puzzleOrdersThatWork(def: PuzzleDefinition, firstOnly = false): PuzzleOrderSolution[] {
  const size = def.gridSize;
  const full = (1 << size) - 1;
  const start = def.initialGrid.map(row => row.reduce((m, v, c) => (v !== 0 ? m | (1 << c) : m), 0));
  const pieces = def.tray.map(b => ({
    h: b.grid.length,
    w: Math.max(...b.grid.map(r => r.length)),
    rows: b.grid.map(r => r.reduce((m, v, c) => (v ? m | (1 << c) : m), 0)),
  }));
  const dfs = (rows: number[], order: number[], k: number, lines: number, path: PuzzleMove[]): PuzzleMove[] | null => {
    const idx = order[k];
    const pc = pieces[idx];
    for (let r = 0; r + pc.h <= size; r++) for (let c = 0; c + pc.w <= size; c++) {
      let fits = true;
      for (let i = 0; i < pc.h; i++) if (rows[r + i] & (pc.rows[i] << c)) { fits = false; break; }
      if (!fits) continue;
      const next = rows.slice();
      for (let i = 0; i < pc.h; i++) next[r + i] |= pc.rows[i] << c;
      let colsFull = full;
      for (let i = 0; i < size; i++) colsFull &= next[i];
      let cleared = 0;
      for (let b = colsFull; b; b &= b - 1) cleared++;
      let empty = true;
      for (let i = 0; i < size; i++) {
        if (next[i] === full) { cleared++; next[i] = 0; } else next[i] &= ~colsFull;
        if (next[i]) empty = false;
      }
      const step = [...path, { piece: idx, row: r, col: c }];
      if (empty || lines + cleared >= def.targetLines) return step;
      if (k + 1 < order.length) {
        const found = dfs(next, order, k + 1, lines + cleared, step);
        if (found) return found;
      }
    }
    return null;
  };
  const out: PuzzleOrderSolution[] = [];
  for (const order of permutations(pieces.length)) {
    const moves = dfs(start, order, 0, 0, []);
    if (moves) { out.push({ order, moves }); if (firstOnly) break; }
  }
  return out;
}

/**
 * Finds a winning order and position for a puzzle's pieces (every order, every square), or null.
 * Used by the Puzzle lab hint (where the first piece goes) and by the tests.
 */
export function solvePuzzleDefinition(def: PuzzleDefinition): PuzzleMove[] | null {
  return puzzleOrdersThatWork(def, true)[0]?.moves ?? null;
}

export function evaluatePuzzleOutcome(
  grid: number[][],
  tray: (BlockShape | null)[],
  movesRemaining: number,
  linesClearedTotal: number,
  targetLines: number = 3
): 'solved' | 'failed' | 'in_progress' {
  if (!isValidSquareGrid(grid) || !Array.isArray(tray)) {
    return 'failed';
  }
  const safeMovesRemaining = Number.isFinite(movesRemaining)
    ? Math.min(1_000, Math.floor(movesRemaining))
    : 0;
  const safeLinesCleared = Number.isFinite(linesClearedTotal)
    ? Math.min(1_000_000, Math.max(0, Math.floor(linesClearedTotal)))
    : 0;
  const safeTargetLines =
    Number.isFinite(targetLines) && targetLines > 0
      ? Math.min(1_000, Math.floor(targetLines))
      : 3;

  let remainingBlocks = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== 0) remainingBlocks++;
    }
  }

  if (remainingBlocks === 0 || safeLinesCleared >= safeTargetLines) {
    return 'solved';
  }

  if (safeMovesRemaining <= 0) {
    return 'failed';
  }

  const remainingPieces = tray.filter((b): b is BlockShape => isValidBlockShape(b));
  if (remainingPieces.length === 0) {
    return 'failed';
  }

  // Check if at least one remaining piece can be legally placed
  let hasLegalMove = false;
  for (const piece of remainingPieces) {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (canPlaceBlock(grid, piece, r, c)) {
          hasLegalMove = true;
          break;
        }
      }
      if (hasLegalMove) break;
    }
    if (hasLegalMove) break;
  }

  return hasLegalMove ? 'in_progress' : 'failed';
}

export function computeSimulatedGhostScore(
  sessionTime: number,
  turnsPlayed: number,
  gridSize: number = 8
): number {
  const cleanTime = Number.isFinite(sessionTime)
    ? Math.min(1_000_000, Math.max(0, Math.floor(sessionTime)))
    : 0;
  const cleanTurns = Number.isFinite(turnsPlayed)
    ? Math.min(1_000_000, Math.max(0, Math.floor(turnsPlayed)))
    : 0;
  const gridFactor = gridSize === 6 ? 0.85 : gridSize === 10 ? 1.15 : 1.0;
  const raw = cleanTurns * 85 + cleanTime * 14 + Math.floor(cleanTurns / 3) * 160;
  return Math.floor(raw * gridFactor / POINT_SCALE);
}

export function generateNeonTargetZones(gridSize: number, rotationStep: number = 0): NeonZoneCell[] {
  const size = Number.isFinite(gridSize) ? Math.max(6, Math.min(16, Math.floor(gridSize))) : 8;
  const step = Number.isFinite(rotationStep)
    ? Math.min(1_000_000, Math.abs(Math.floor(rotationStep)))
    : 0;
  const maxAnchor = Math.max(1, size - 3);
  const anchorR = 1 + ((step * 2) % maxAnchor);
  const anchorC = 1 + ((step * 3 + 1) % maxAnchor);

  return [
    { r: anchorR, c: anchorC },
    { r: anchorR, c: Math.min(size - 1, anchorC + 1) },
    { r: Math.min(size - 1, anchorR + 1), c: anchorC },
    { r: Math.min(size - 1, anchorR + 1), c: Math.min(size - 1, anchorC + 1) },
  ];
}

// --- Phase 2 Step 4: Deterministic Execution for All 12 Interactive Power-Ups ---

export interface PowerUpExecutionInput {
  powerUpId: string;
  grid: number[][];
  tray: (BlockShape | null)[];
  score: number;
  comboCount: number;
  momentum: number;
  pressure: number;
  multiplier: { active: boolean; duration: number };
  freezeTimeRemaining: number;
  gameMode: string;
  targetRow?: number;
  targetCol?: number;
  targetSlotIndex?: number;
}

export interface PowerUpExecutionResult {
  valid: boolean;
  requiresBoardTarget?: boolean;
  reason?: string;
  grid: number[][];
  tray: (BlockShape | null)[];
  scoreDelta: number;
  coinsDelta: number;
  comboCount: number;
  momentum: number;
  pressure: number;
  multiplier: { active: boolean; duration: number };
  freezeTimeRemaining: number;
  bannerText: string;
}

export function executePowerUpAction(input: PowerUpExecutionInput): PowerUpExecutionResult {
  const raw = executePowerUpActionRaw(input);
  const res = raw.valid && raw.grid !== input.grid && isValidSquareGrid(input.grid) ? { ...raw, grid: settleBlasts(input.grid, raw.grid) } : raw;
  return res.scoreDelta ? { ...res, scoreDelta: scalePoints(res.scoreDelta) } : res;
}

function executePowerUpActionRaw(input: PowerUpExecutionInput): PowerUpExecutionResult {
  const {
    powerUpId,
    grid,
    tray,
    comboCount: rawComboCount,
    momentum: rawMomentum,
    pressure: rawPressure,
    multiplier: rawMultiplier,
    freezeTimeRemaining: rawFreezeTimeRemaining,
    gameMode,
    targetRow,
    targetCol,
    targetSlotIndex,
  } = input;

  const comboCount = Number.isFinite(rawComboCount)
    ? Math.min(1_000_000, Math.max(0, Math.floor(rawComboCount)))
    : 0;
  const momentum = Number.isFinite(rawMomentum) ? Math.max(0, Math.min(100, rawMomentum)) : 0;
  const pressure = Number.isFinite(rawPressure) ? Math.max(0, Math.min(100, rawPressure)) : 0;
  const freezeTimeRemaining = Number.isFinite(rawFreezeTimeRemaining)
    ? Math.min(1_000_000, Math.max(0, Math.floor(rawFreezeTimeRemaining)))
    : 0;
  const multiplier = {
    active: Boolean(rawMultiplier?.active),
    duration: Number.isFinite(rawMultiplier?.duration)
      ? Math.min(1_000, Math.max(0, Math.floor(rawMultiplier.duration)))
      : 0,
  };

  if (!isValidSquareGrid(grid) || !Array.isArray(tray)) {
    return {
      valid: false,
      reason: 'Malformed board or tray state',
      grid: isValidSquareGrid(grid) ? grid : createEmptyGrid(GRID_SIZE),
      tray: Array.isArray(tray) ? tray : [null, null, null],
      scoreDelta: 0,
      coinsDelta: 0,
      comboCount,
      momentum,
      pressure,
      multiplier: { ...multiplier },
      freezeTimeRemaining,
      bannerText: '',
    };
  }

  const size = grid.length;
  const nextGrid = grid.map(r => [...r]);
  const nextTray = tray.map(b => (isValidBlockShape(b) ? { ...b, grid: b.grid.map(r => [...r]) } : null));

  const fail = (reason: string, requiresBoardTarget = false): PowerUpExecutionResult => ({
    valid: false,
    requiresBoardTarget,
    reason,
    grid,
    tray,
    scoreDelta: 0,
    coinsDelta: 0,
    comboCount,
    momentum,
    pressure,
    multiplier: { ...multiplier },
    freezeTimeRemaining,
    bannerText: '',
  });

  if (!arePowerUpsAllowedInMode(gameMode)) {
    return fail('Power-ups are off in this mode');
  }

  switch (powerUpId) {
    case 'hammer': {
      if (targetRow === undefined || targetCol === undefined) {
        return fail('Tap a block to remove it', true);
      }
      if (
        !Number.isInteger(targetRow) ||
        !Number.isInteger(targetCol) ||
        targetRow < 0 ||
        targetRow >= size ||
        targetCol < 0 ||
        targetCol >= size
      ) {
        return fail('Target out of bounds', true);
      }
      if (nextGrid[targetRow][targetCol] === 0) {
        return fail('That square is empty', true);
      }
      nextGrid[targetRow][targetCol] = 0;
      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 50,
        coinsDelta: 0,
        comboCount,
        momentum,
        pressure,
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: 'Block removed +50',
      };
    }

    case 'line_blaster': {
      if (targetRow === undefined || targetCol === undefined) {
        return fail('Tap a square to clear its row and column', true);
      }
      if (
        !Number.isInteger(targetRow) ||
        !Number.isInteger(targetCol) ||
        targetRow < 0 ||
        targetRow >= size ||
        targetCol < 0 ||
        targetCol >= size
      ) {
        return fail('Target out of bounds', true);
      }
      let destroyed = 0;
      for (let c = 0; c < size; c++) {
        if (nextGrid[targetRow][c] !== 0) {
          nextGrid[targetRow][c] = 0;
          destroyed++;
        }
      }
      for (let r = 0; r < size; r++) {
        if (nextGrid[r][targetCol] !== 0) {
          nextGrid[r][targetCol] = 0;
          destroyed++;
        }
      }
      if (destroyed === 0) {
        return fail('Selected row and column are already empty', true);
      }
      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 150 + destroyed * 20,
        coinsDelta: 0,
        comboCount: comboCount + 1,
        momentum: Math.min(100, momentum + 15),
        pressure: Math.max(0, pressure - 15),
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: `Line blaster: ${destroyed} blocks`,
      };
    }

    case 'grid_bomb':
    case 'plasma_bomb':
    case 'bomb': {
      if (targetRow === undefined || targetCol === undefined) {
        return fail('Tap a square for the 3×3 bomb', true);
      }
      if (
        !Number.isInteger(targetRow) ||
        !Number.isInteger(targetCol) ||
        targetRow < 0 ||
        targetRow >= size ||
        targetCol < 0 ||
        targetCol >= size
      ) {
        return fail('Target out of bounds', true);
      }
      let destroyed = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = targetRow + dr;
          const nc = targetCol + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && nextGrid[nr][nc] !== 0) {
            nextGrid[nr][nc] = 0;
            destroyed++;
          }
        }
      }
      if (destroyed === 0) {
        return fail('No blocks in the 3x3 blast radius', true);
      }
      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 120 + destroyed * 25,
        coinsDelta: 0,
        comboCount,
        momentum: Math.min(100, momentum + 10),
        pressure: Math.max(0, pressure - 10),
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: `Bomb: ${destroyed} blocks`,
      };
    }

    case 'shuffle':
    case 'reroll': {
      const freshTray = getRandomBlocks(
        3,
        nextGrid,
        gameMode === 'endless' || gameMode === 'zen',
        momentum
      );
      return {
        valid: true,
        grid: nextGrid,
        tray: freshTray,
        scoreDelta: 0,
        coinsDelta: 0,
        comboCount,
        momentum,
        pressure,
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: 'New pieces',
      };
    }

    case 'freeze':
    case 'chrono_freeze': {
      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 0,
        coinsDelta: 0,
        comboCount,
        momentum: Math.min(100, momentum + 20),
        pressure: Math.max(0, pressure - 20),
        multiplier: { ...multiplier },
        freezeTimeRemaining: Math.max(freezeTimeRemaining, 0) + 15,
        bannerText: 'Timer frozen for 15s',
      };
    }

    case 'wild':
    case 'holo_wild': {
      if (
        targetSlotIndex !== undefined &&
        (!Number.isSafeInteger(targetSlotIndex) || targetSlotIndex < 0 || targetSlotIndex >= 3)
      ) {
        return fail('Invalid target slot index');
      }
      const emptyIdx = nextTray.findIndex(b => b === null);
      let targetSlot = emptyIdx;
      if (emptyIdx === -1) {
        // Replace the largest piece in tray (or targetSlotIndex) with a 1x1 Holo Wild Block
        let replaceIdx =
          targetSlotIndex !== undefined &&
          Number.isSafeInteger(targetSlotIndex) &&
          targetSlotIndex >= 0 &&
          targetSlotIndex < 3
            ? targetSlotIndex
            : -1;
        if (replaceIdx === -1) {
          let maxArea = 0;
          for (let i = 0; i < nextTray.length; i++) {
            const b = nextTray[i];
            if (b) {
              const area = b.grid.flat().filter(v => v !== 0).length;
              if (area > maxArea) {
                maxArea = area;
                replaceIdx = i;
              }
            }
          }
        }
        if (replaceIdx === -1) replaceIdx = 0;
        const existing = nextTray[replaceIdx];
        if (
          existing &&
          existing.grid.length === 1 &&
          existing.grid[0].length === 1 &&
          nextTray.every(b => b && b.grid.length === 1 && b.grid[0].length === 1)
        ) {
          return fail('All tray slots already contain 1x1 blocks');
        }
        targetSlot = replaceIdx;
      }
      const wildBlock: BlockShape = {
        id: `wild-slot-${targetSlot}-${comboCount}`,
        grid: [[1]],
        color: 1,
        rarity: 'legendary',
        type: 'standard',
      };
      nextTray[targetSlot] = wildBlock;
      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 0,
        coinsDelta: 0,
        comboCount,
        momentum,
        pressure,
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: '1×1 wild piece ready',
      };
    }

    case 'magnet':
    case 'gravity_magnet': {
      const compacted = applyGravityCompaction(nextGrid);
      if (compacted.movedCount === 0) {
        return fail('The blocks are already at the bottom');
      }
      const lineCheck = checkLines(compacted.grid);
      const lines = lineCheck.clearedRows.length + lineCheck.clearedCols.length;
      return {
        valid: true,
        grid: lineCheck.grid,
        tray: nextTray,
        scoreDelta: 100 + lines * 200,
        coinsDelta: lines > 0 ? lines * 5 : 0,
        comboCount: lines > 0 ? comboCount + 1 : comboCount,
        momentum: Math.min(100, momentum + 15),
        pressure: Math.max(0, pressure - lines * 15),
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: lines > 0 ? `Blocks fell, ${lines} ${lines === 1 ? 'line' : 'lines'} cleared` : 'Blocks pulled together',
      };
    }

    case 'combo_boost':
    case 'comboBooster':
    case 'overdrive': {
      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 0,
        coinsDelta: 0,
        comboCount: comboCount + 2,
        momentum: Math.min(100, momentum + 25),
        pressure,
        multiplier: { active: true, duration: Math.max(multiplier.duration, 3) },
        freezeTimeRemaining,
        bannerText: 'Score ×2, combo +2',
      };
    }

    case 'golden_rain': {
      const emptyIdx = nextTray.findIndex(b => b === null);
      const hasOccupiedCell = nextGrid.some(row => row.some(cell => cell !== 0));
      if (!hasOccupiedCell && emptyIdx === -1) {
        return fail('Board is empty and tray has no open slot for a Gold Block');
      }
      let clearedGold = 0;
      for (let r = 0; r < size && clearedGold < 4; r++) {
        for (let c = 0; c < size && clearedGold < 4; c++) {
          if (nextGrid[r][c] !== 0) {
            nextGrid[r][c] = 0;
            clearedGold++;
          }
        }
      }
      if (emptyIdx !== -1) {
        nextTray[emptyIdx] = {
          id: `gold-slot-${emptyIdx}-${comboCount}`,
          grid: [[1]],
          color: 8,
          rarity: 'legendary',
          type: 'gold',
        };
      }
      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 400 + clearedGold * 50,
        coinsDelta: 120,
        comboCount,
        momentum: Math.min(100, momentum + 20),
        pressure: Math.max(0, pressure - 15),
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: 'Gold rain +120 coins',
      };
    }

    case 'clone':
    case 'clone_block':
    case 'saveSlot': {
      const validIndices = nextTray
        .map((b, i) => (b ? i : -1))
        .filter(i => i !== -1);
      if (validIndices.length === 0) {
        return fail('No pieces in tray to clone');
      }

      if (
        targetSlotIndex !== undefined &&
        (!Number.isSafeInteger(targetSlotIndex) ||
          targetSlotIndex < 0 ||
          targetSlotIndex >= nextTray.length ||
          !nextTray[targetSlotIndex])
      ) {
        return fail('Invalid target slot index for clone');
      }

      // Pick smallest piece to clone (or targetSlotIndex if valid)
      let sourceIdx =
        targetSlotIndex !== undefined &&
        Number.isSafeInteger(targetSlotIndex) &&
        nextTray[targetSlotIndex]
          ? targetSlotIndex
          : validIndices[0];
      if (targetSlotIndex === undefined) {
        let minArea = Infinity;
        for (const idx of validIndices) {
          const b = nextTray[idx]!;
          const area = b.grid.flat().filter(v => v !== 0).length;
          if (area < minArea) {
            minArea = area;
            sourceIdx = idx;
          }
        }
      }

      const sourcePiece = nextTray[sourceIdx]!;
      const clonedPiece: BlockShape = {
        ...sourcePiece,
        id: `${sourcePiece.id}-clone-${sourceIdx}-${comboCount}`,
        grid: sourcePiece.grid.map(r => [...r]),
      };

      const emptyIdx = nextTray.findIndex(b => b === null);
      if (emptyIdx !== -1) {
        nextTray[emptyIdx] = clonedPiece;
      } else {
        // Replace the largest piece in a different slot
        let replaceIdx = validIndices.find(i => i !== sourceIdx) ?? 0;
        let maxArea = -1;
        for (const idx of validIndices) {
          if (idx === sourceIdx) continue;
          const area = nextTray[idx]!.grid.flat().filter(v => v !== 0).length;
          if (area > maxArea) {
            maxArea = area;
            replaceIdx = idx;
          }
        }
        nextTray[replaceIdx] = clonedPiece;
      }

      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 0,
        coinsDelta: 0,
        comboCount,
        momentum,
        pressure,
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: 'Piece copied',
      };
    }

    case 'reality_reset': {
      // Campaign: a wipe would finish an obstacle goal in one tap
      if (isCampaignMode(gameMode)) {
        return fail('Board wipe is off in Campaign');
      }
      const hasAnyBlock = nextGrid.some(row => row.some(cell => cell !== 0));
      if (!hasAnyBlock && pressure === 0) {
        return fail('Board is already completely clear');
      }
      const wiped = createEmptyGrid(size);
      return {
        valid: true,
        grid: wiped,
        tray: nextTray,
        scoreDelta: 300,
        coinsDelta: 0,
        comboCount,
        momentum: 100,
        pressure: 0,
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: 'Board wiped +300',
      };
    }

    case 'dna_surge': {
      const freshSpecialTray: (BlockShape | null)[] = [
        { id: `surge-0-${comboCount}`, grid: [[1]], color: 7, rarity: 'epic', type: 'bomb' },
        { id: `surge-1-${comboCount}`, grid: [[1]], color: 8, rarity: 'legendary', type: 'gold' },
        { id: `surge-2-${comboCount}`, grid: [[1]], color: 9, rarity: 'epic', type: 'multiplier' },
      ];
      return {
        valid: true,
        grid: nextGrid,
        tray: freshSpecialTray,
        scoreDelta: 150,
        coinsDelta: 25,
        comboCount: comboCount + 1,
        momentum: 100,
        pressure: Math.max(0, pressure - 25),
        multiplier: { active: true, duration: 3 },
        freezeTimeRemaining,
        bannerText: 'Special tray',
      };
    }

    case 'phoenix': {
      const centerStartR = Math.max(0, Math.floor(size / 2) - 2);
      const centerStartC = Math.max(0, Math.floor(size / 2) - 2);
      const centerEndR = Math.min(size - 1, centerStartR + 4);
      const centerEndC = Math.min(size - 1, centerStartC + 4);
      let clearedCount = 0;

      // Campaign obstacles stay, like a revive: Phoenix is a rescue, not a way through an obstacle goal
      const keepObstacles = isCampaignMode(gameMode);
      for (let r = centerStartR; r <= centerEndR; r++) {
        for (let c = centerStartC; c <= centerEndC; c++) {
          if (keepObstacles && isCampaignCell(nextGrid[r][c])) continue;
          if (nextGrid[r][c] !== 0) {
            nextGrid[r][c] = 0;
            clearedCount++;
          }
        }
      }

      if (clearedCount === 0) {
        for (let r = 0; r < size && clearedCount < 9; r++) {
          for (let c = 0; c < size && clearedCount < 9; c++) {
            if (keepObstacles && isCampaignCell(nextGrid[r][c])) continue;
            if (nextGrid[r][c] !== 0) {
              nextGrid[r][c] = 0;
              clearedCount++;
            }
          }
        }
      }

      if (clearedCount === 0 && pressure === 0) {
        return fail('Board has no blocks to clear with Phoenix Save');
      }

      const emptySlot = nextTray.findIndex(b => b === null);
      if (emptySlot !== -1) {
        nextTray[emptySlot] = {
          id: `phoenix-slot-${emptySlot}-${comboCount}`,
          grid: [[1]],
          color: 1,
          rarity: 'legendary',
          type: 'standard',
        };
      } else {
        const hasPlayablePiece = nextTray.some(b => {
          if (!b) return false;
          if (b.type === 'bomb' || b.type === 'gold' || b.type === 'multiplier') return true;
          for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
              if (canPlaceBlock(nextGrid, b, r, c)) return true;
            }
          }
          return false;
        });
        if (!hasPlayablePiece) {
          let replaceIdx = 0;
          let maxCells = -1;
          nextTray.forEach((b, idx) => {
            if (!b) return;
            const cells = b.grid.reduce(
              (acc, row) => acc + row.filter(v => v !== 0).length,
              0
            );
            if (cells > maxCells) {
              maxCells = cells;
              replaceIdx = idx;
            }
          });
          nextTray[replaceIdx] = {
            id: `phoenix-slot-${replaceIdx}-${comboCount}`,
            grid: [[1]],
            color: 1,
            rarity: 'legendary',
            type: 'standard',
          };
        }
      }

      return {
        valid: true,
        grid: nextGrid,
        tray: nextTray,
        scoreDelta: 200,
        coinsDelta: 0,
        comboCount,
        momentum: Math.min(100, momentum + 50),
        pressure: Math.max(0, pressure - 50),
        multiplier: { ...multiplier },
        freezeTimeRemaining,
        bannerText: 'Phoenix: middle cleared +200',
      };
    }

    default:
      return fail(`Unknown power-up: ${powerUpId}`);
  }
}

export const SESSION_SCHEMA_VERSION = 1;

/**
 * Upgrades for saved games, keyed by the version they upgrade from. Each step returns the save
 * with a higher schemaVersion. Version 0 means a save written before schemaVersion existed.
 *
 * To change the save format: raise SESSION_SCHEMA_VERSION and add the step from the old version
 * here, so saves from the last release load instead of being thrown away.
 */
export type SessionMigration = (save: Record<string, unknown>) => Record<string, unknown>;
export const SESSION_MIGRATIONS: Readonly<Record<number, SessionMigration>> = {
  // The loader fills every field that a pre-version save lacks, so only the number changes
  0: save => ({ ...save, schemaVersion: 1 }),
};

export type SessionMigrationResult =
  | { status: 'ok'; save: Record<string, unknown> }
  /** Written by a newer version of the game: keep it, a later update can read it. */
  | { status: 'future' }
  /** Not a save this game can read: safe to remove. */
  | { status: 'invalid' };

export function migrateSessionSave(
  parsed: Record<string, unknown>,
  migrations: Readonly<Record<number, SessionMigration>> = SESSION_MIGRATIONS,
  current: number = SESSION_SCHEMA_VERSION,
): SessionMigrationResult {
  const raw = parsed.schemaVersion === undefined ? 0 : parsed.schemaVersion;
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0) return { status: 'invalid' };
  let version: number = raw;
  if (version > current) return { status: 'future' };
  let save = parsed;
  while (version < current) {
    const step = migrations[version];
    if (!step) return { status: 'invalid' };
    save = step(save);
    const next = save.schemaVersion;
    if (typeof next !== 'number' || !Number.isInteger(next) || next <= version) return { status: 'invalid' };
    version = next;
  }
  return version === current ? { status: 'ok', save } : { status: 'invalid' };
}

export interface SavedGameSession {
  schemaVersion?: number;
  gameMode: string;
  gridSize: number;
  grid: number[][];
  score: number;
  blocksInTray: (BlockShape | null)[];
  comboCount: number;
  turnsPlayed: number;
  momentum: number;
  pressure: number;
  multiplier: { active: boolean; duration: number };
  stats: {
    linesCleared: number;
    blocksPlaced: number;
    maxCombo: number;
    megaClears: number;
    isNewBest: boolean;
  };
  sessionTime: number;
  /** Token hunt: how many times the marked squares have moved */
  neonStep?: number;
  /** Campaign: the stage this board belongs to (saves from before 1.3.0 have none). */
  campaignStage?: number;
  /** Campaign: the board is the easier version of the stage. */
  campaignEasier?: boolean;
  /** Campaign: moves since a vine was last cleared or grew. */
  vineMoves?: number;
  /** Campaign: moves won back from hourglasses this stage. */
  movesBack?: number;
  /** Campaign: the stage design the board was made with (CAMPAIGN_DESIGN; none before 1.3.0). */
  campaignDesign?: number;
  /** Campaign: moves spent by power-ups that broke obstacles. */
  powerUpMoves?: number;
  /** Campaign: obstacles broken so far this stage (the obstacle goal counts these). */
  obstaclesBroken?: number;
  /** The piece in the Hold slot, and whether this turn's swap is used. */
  heldBlock?: BlockShape | null;
  holdUsedThisTurn?: boolean;
  /** The Power meter. */
  overdrive?: OverdriveState;
  /** Seconds of Freeze left. */
  freezeTimeRemaining?: number;
  /** Revives used this run. */
  continuesUsed?: number;
}

/** Everything a save needs, in one place, so autosave, Save and Exit and the background save
 *  write the same thing. */
export interface SessionSnapshotInput {
  gameMode: string;
  gridSize: number;
  grid: number[][];
  score: number;
  blocksInTray: (BlockShape | null)[];
  comboCount: number;
  turnsPlayed: number;
  momentum: number;
  pressure: number;
  multiplier: { active: boolean; duration: number };
  stats: SavedGameSession['stats'];
  sessionTime: number;
  neonStep: number;
  campaignStage: number;
  campaignEasier: boolean;
  vineMoves: number;
  movesBack: number;
  powerUpMoves: number;
  obstaclesBroken: number;
  heldBlock: BlockShape | null;
  holdUsedThisTurn: boolean;
  overdrive: OverdriveState;
  freezeTimeRemaining: number;
  continuesUsed: number;
}

export function buildSessionSnapshot(s: SessionSnapshotInput): SavedGameSession {
  const campaign = isCampaignMode(s.gameMode);
  return {
    gameMode: s.gameMode,
    gridSize: s.gridSize,
    grid: s.grid.map(r => [...r]),
    score: s.score,
    blocksInTray: s.blocksInTray.map(b => (b ? { ...b, grid: b.grid.map(r => [...r]) } : null)),
    comboCount: s.comboCount,
    turnsPlayed: s.turnsPlayed,
    momentum: s.momentum,
    pressure: s.pressure,
    multiplier: { ...s.multiplier },
    stats: { ...s.stats },
    sessionTime: s.sessionTime,
    neonStep: s.gameMode === 'event' ? s.neonStep : undefined,
    ...(campaign
      ? {
          campaignStage: s.campaignStage,
          campaignEasier: s.campaignEasier === true,
          vineMoves: s.vineMoves,
          movesBack: s.movesBack,
          powerUpMoves: s.powerUpMoves,
          obstaclesBroken: s.obstaclesBroken,
          campaignDesign: CAMPAIGN_DESIGN,
        }
      : {}),
    heldBlock: s.heldBlock ? { ...s.heldBlock, grid: s.heldBlock.grid.map(r => [...r]) } : null,
    holdUsedThisTurn: s.holdUsedThisTurn,
    overdrive: { ...s.overdrive },
    freezeTimeRemaining: s.freezeTimeRemaining,
    continuesUsed: s.continuesUsed,
  };
}

export function getSessionStorageKey(gameMode: string, gridSize: number): string {
  return `savedSession_${gameMode}_${gridSize}`;
}

export function sanitizeSessionGrid(
  rawGrid: unknown,
  gridSize: number,
  gameMode: string
): number[][] | null {
  if (!Number.isInteger(gridSize) || gridSize < 1 || gridSize > 20) return null;
  if (!Array.isArray(rawGrid) || rawGrid.length !== gridSize) return null;
  const sanitized: number[][] = [];
  for (let r = 0; r < gridSize; r++) {
    const row = rawGrid[r];
    if (!Array.isArray(row) || row.length !== gridSize) return null;
    const cleanRow: number[] = [];
    for (let c = 0; c < gridSize; c++) {
      const val = Number(row[c]);
      if (!Number.isInteger(val) || val < 0) {
        cleanRow.push(0);
      } else if (val === VIRUS_CELL_VALUE) {
        // Virus cells (99) are strictly exclusive to Survival mode
        cleanRow.push(gameMode === 'survival' ? VIRUS_CELL_VALUE : 0);
      } else if (isCampaignCell(val)) {
        // Campaign obstacles (stone 97, ice 98, crate 95, vine 94, bombs 101-109) and cracked ice (96)
        // are exclusive to Campaign ('level' / 'campaign')
        cleanRow.push(gameMode === 'level' || gameMode === 'campaign' ? val : 0);
      } else if (val > 9) {
        cleanRow.push(0);
      } else {
        cleanRow.push(val);
      }
    }
    sanitized.push(cleanRow);
  }
  return sanitized;
}

export function saveIsolatedSession(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  session: SavedGameSession
): boolean {
  if (!storage || typeof storage.setItem !== 'function') return false;
  const key = getSessionStorageKey(session.gameMode, session.gridSize);
  try {
    const payload: SavedGameSession = {
      ...session,
      schemaVersion: SESSION_SCHEMA_VERSION,
      ...(isCampaignMode(session.gameMode) ? { campaignDesign: CAMPAIGN_DESIGN } : {}),
    };
    storage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearIsolatedSession(
  storage: Pick<Storage, 'removeItem'> | null | undefined,
  gameMode: string,
  gridSize: number
): void {
  if (!storage || typeof storage.removeItem !== 'function') return;
  try {
    storage.removeItem(getSessionStorageKey(gameMode, gridSize));
    storage.removeItem(`savedSession_${gridSize}`);
  } catch {
    // Ignore storage removal errors
  }
}

/**
 * Reads a saved game without consuming it. loadIsolatedSession removes the saved copy (the game
 * re-saves as you play), so screens that only want to know whether a game can be resumed must
 * use this instead, or the save is lost before the player gets to it.
 */
export function peekIsolatedSession(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  gameMode: string,
  gridSize: number
): SavedGameSession | null {
  if (!storage || typeof storage.getItem !== 'function') return null;
  const readOnly = { getItem: (k: string) => storage.getItem(k), removeItem: () => {} };
  return loadIsolatedSession(readOnly, gameMode, gridSize);
}

export function loadIsolatedSession(
  storage: Pick<Storage, 'getItem' | 'removeItem'> | null | undefined,
  gameMode: string,
  gridSize: number
): SavedGameSession | null {
  if (!storage || typeof storage.getItem !== 'function') return null;

  const safeRemove = (k: string) => {
    try {
      if (typeof storage.removeItem === 'function') {
        storage.removeItem(k);
      }
    } catch {
      // Ignore storage denial
    }
  };

  // Seeded competitive modes (daily, weekly) and curated 3-move Puzzle mode always start fresh
  if (gameMode === 'daily' || gameMode === 'weekly' || gameMode === 'puzzle') {
    safeRemove(getSessionStorageKey(gameMode, gridSize));
    return null;
  }

  const key = getSessionStorageKey(gameMode, gridSize);
  let raw: string | null = null;
  let isLegacy = false;

  try {
    raw = storage.getItem(key);
    if (!raw) {
      const legacyRaw = storage.getItem(`savedSession_${gridSize}`);
      if (legacyRaw) {
        raw = legacyRaw;
        isLegacy = true;
      }
    }
  } catch {
    return null;
  }

  if (!raw) return null;

  try {
    const json = JSON.parse(raw);
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      if (isLegacy) safeRemove(`savedSession_${gridSize}`);
      safeRemove(key);
      return null;
    }

    // Older saves are upgraded. A save from a newer version of the game is kept for that version
    // (after a downgrade or a staged rollout) instead of being deleted; only unreadable ones go.
    const migrated = migrateSessionSave(json);
    if (migrated.status === 'future') return null;
    if (migrated.status === 'invalid') {
      if (isLegacy) safeRemove(`savedSession_${gridSize}`);
      safeRemove(key);
      return null;
    }
    const parsed: any = migrated.save;

    // If session explicitly belongs to a different mode or grid size, do not load it
    if (parsed.gameMode && parsed.gameMode !== gameMode) {
      return null;
    }
    if (parsed.gridSize !== undefined && Number(parsed.gridSize) !== gridSize) {
      return null;
    }

    // In Blitz (time_attack) or Weekly, discard expired sessions (sessionTime <= 0)
    if (
      isCountdownMode(gameMode) &&
      typeof parsed.sessionTime === 'number' &&
      parsed.sessionTime <= 0
    ) {
      safeRemove(key);
      return null;
    }

    // If legacy session has no mode tag, check if it contains mode-exclusive obstacle blocks (97, 98, 99)
    if (isLegacy && !parsed.gameMode) {
      const hasVirusCells =
        Array.isArray(parsed.grid) &&
        parsed.grid.some((r: unknown) => Array.isArray(r) && r.includes(VIRUS_CELL_VALUE));
      const hasCampaignObstacles =
        Array.isArray(parsed.grid) &&
        parsed.grid.some(
          (r: unknown) =>
            Array.isArray(r) &&
            r.some((v: unknown) => typeof v === 'number' && isCampaignCell(v))
        );
      if (hasVirusCells && gameMode !== 'survival') {
        // Do not allow a legacy survival board to bleed into Zen/Classic/Endless
        return null;
      }
      if (!hasVirusCells && gameMode === 'survival') {
        return null;
      }
      if (hasCampaignObstacles && gameMode !== 'level' && gameMode !== 'campaign') {
        return null;
      }
      safeRemove(`savedSession_${gridSize}`);
    }

    // A Campaign game saved mid-stage before the stages were redesigned (1.3.0): its board belongs
    // to the old stage, so that stage starts again. Cleared stages and stars are kept elsewhere.
    // 1.4.0 (design 3) changed only the stages from world 15 on, so design 2 still loads before them;
    // 1.6.0 (design 4) only those from world 23 on, so design 3 still loads before them.
    const sameStage = parsed.campaignDesign === CAMPAIGN_DESIGN
      || (parsed.campaignDesign === 3 && Number(parsed.campaignStage) < CAMPAIGN_DESIGN3_UNCHANGED_BEFORE)
      || (parsed.campaignDesign === 2 && Number(parsed.campaignStage) < CAMPAIGN_UNCHANGED_BEFORE);
    if (isCampaignMode(gameMode) && !sameStage) {
      safeRemove(key);
      return null;
    }

    const cleanGrid = sanitizeSessionGrid(parsed.grid, gridSize, gameMode);
    if (!cleanGrid) {
      safeRemove(key);
      return null;
    }

    let sanitizedTray: (BlockShape | null)[] = [];
    if (Array.isArray(parsed.blocksInTray)) {
      sanitizedTray = parsed.blocksInTray
        .slice(0, 3)
        .map((item: unknown) =>
          isValidBlockShape(item)
            ? {
                ...item,
                grid: item.grid.map(r => [...r]),
              }
            : null
        );
      while (sanitizedTray.length < 3) {
        sanitizedTray.push(null);
      }
    }

    const hasUsableTray = sanitizedTray.some(b => b !== null);

    const validTray = hasUsableTray
      ? sanitizedTray
      : getRandomBlocks(3, cleanGrid, gameMode === 'endless' || gameMode === 'zen', 0);

    safeRemove(key);

    const safeNonNeg = (v: unknown, fallback = 0): number => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
    };

    return {
      schemaVersion: SESSION_SCHEMA_VERSION,
      gameMode,
      gridSize,
      grid: cleanGrid,
      score: safeNonNeg(parsed.score, 0),
      blocksInTray: validTray,
      comboCount: safeNonNeg(parsed.comboCount, 0),
      turnsPlayed: safeNonNeg(parsed.turnsPlayed, 0),
      momentum:
        typeof parsed.momentum === 'number' && Number.isFinite(parsed.momentum)
          ? Math.max(0, Math.min(100, parsed.momentum))
          : gameMode === 'classic' || gameMode === 'hardcore'
          ? 100
          : 0,
      pressure:
        gameMode === 'survival' && typeof parsed.pressure === 'number' && Number.isFinite(parsed.pressure)
          ? Math.max(0, Math.min(100, parsed.pressure))
          : 0,
      multiplier:
        parsed.multiplier && typeof parsed.multiplier.active === 'boolean'
          ? {
              active: parsed.multiplier.active,
              duration: safeNonNeg(parsed.multiplier.duration, 0),
            }
          : { active: false, duration: 0 },
      stats: {
        linesCleared: safeNonNeg(parsed.stats?.linesCleared, 0),
        blocksPlaced: safeNonNeg(parsed.stats?.blocksPlaced, 0),
        maxCombo: safeNonNeg(parsed.stats?.maxCombo, 0),
        megaClears: safeNonNeg(parsed.stats?.megaClears, 0),
        isNewBest: Boolean(parsed.stats?.isNewBest),
      },
      sessionTime:
        typeof parsed.sessionTime === 'number' && Number.isFinite(parsed.sessionTime) && parsed.sessionTime >= 0
          ? Math.floor(parsed.sessionTime)
          : getInitialSessionTime(gameMode),
      neonStep: gameMode === 'event' ? safeNonNeg(parsed.neonStep, 0) : undefined,
      ...(isCampaignMode(gameMode) && Number.isInteger(parsed.campaignStage) && parsed.campaignStage >= 1 && parsed.campaignStage <= CAMPAIGN_STAGE_COUNT
        ? {
            campaignStage: parsed.campaignStage,
            campaignEasier: parsed.campaignEasier === true,
            vineMoves: Number.isInteger(parsed.vineMoves) && parsed.vineMoves >= 0 && parsed.vineMoves < VINE_GROW_EVERY ? parsed.vineMoves : 0,
            movesBack: Number.isInteger(parsed.movesBack) && parsed.movesBack >= 0 && parsed.movesBack <= 300 ? parsed.movesBack : 0,
            powerUpMoves: Number.isInteger(parsed.powerUpMoves) && parsed.powerUpMoves >= 0 && parsed.powerUpMoves <= 300 ? parsed.powerUpMoves : 0,
            // Saves from before 1.6.1 have no count: the board then says how far along the goal is
            ...(Number.isInteger(parsed.obstaclesBroken) && parsed.obstaclesBroken >= 0 && parsed.obstaclesBroken <= 1000
              ? { obstaclesBroken: parsed.obstaclesBroken }
              : {}),
            campaignDesign: CAMPAIGN_DESIGN,
          }
        : {}),
      heldBlock: canUseHoldSlotInMode(gameMode) && isValidBlockShape(parsed.heldBlock)
        ? { ...parsed.heldBlock, grid: parsed.heldBlock.grid.map((r: number[]) => [...r]) }
        : null,
      holdUsedThisTurn: canUseHoldSlotInMode(gameMode) && parsed.holdUsedThisTurn === true,
      overdrive: parsed.overdrive && typeof parsed.overdrive === 'object'
        ? {
            charge: Math.min(100, safeNonNeg(parsed.overdrive.charge, 0)),
            activeMovesLeft: Math.min(20, safeNonNeg(parsed.overdrive.activeMovesLeft, 0)),
            activations: Math.min(1000, safeNonNeg(parsed.overdrive.activations, 0)),
          }
        : { charge: 0, activeMovesLeft: 0, activations: 0 },
      freezeTimeRemaining: Math.min(600, safeNonNeg(parsed.freezeTimeRemaining, 0)),
      continuesUsed: Math.min(5, safeNonNeg(parsed.continuesUsed, 0)),
    };
  } catch {
    safeRemove(key);
    return null;
  }
}

// --- Functional Undo Snapshot Helpers (F-08) ---

export interface UndoSnapshot<TReplay = any> {
  grid: number[][];
  tray: (BlockShape | null)[];
  score: number;
  comboCount: number;
  turnsPlayed: number;
  momentum: number;
  pressure: number;
  multiplier: { active: boolean; duration: number };
  dailyReplay: TReplay[];
  stats: {
    linesCleared: number;
    blocksPlaced: number;
    maxCombo: number;
    megaClears: number;
    isNewBest: boolean;
  };
  freezeTimeRemaining?: number;
  puzzleMovesLeft?: number;
  eventTokensThisMatch?: number;
  coinsBalance?: number;
  eventTokensBalance?: number;
  neonStep?: number;
  neonZones?: NeonZoneCell[];
  /** Campaign: moves since a vine was last cleared or grew. */
  vineMoves?: number;
  /** Campaign: moves won back from hourglasses this stage. */
  movesBack?: number;
  /** Campaign: moves spent by power-ups that broke obstacles. */
  powerUpMoves?: number;
  /** Campaign: obstacles broken so far this stage. */
  obstaclesBroken?: number;
  /** The Hold slot, so Undo after a hold can't duplicate a piece. */
  heldBlock?: BlockShape | null;
  holdUsedThisTurn?: boolean;
}

export function createUndoSnapshot<TReplay = any>(
  state: UndoSnapshot<TReplay>
): UndoSnapshot<TReplay> {
  return {
    grid: state.grid.map(row => [...row]),
    tray: state.tray.map(b =>
      b ? { ...b, grid: b.grid.map(r => [...r]) } : null
    ),
    score: state.score,
    comboCount: state.comboCount,
    turnsPlayed: state.turnsPlayed,
    momentum: state.momentum,
    pressure: state.pressure,
    multiplier: { ...state.multiplier },
    dailyReplay: state.dailyReplay.map(item => ({ ...item })),
    stats: { ...state.stats },
    freezeTimeRemaining: state.freezeTimeRemaining,
    puzzleMovesLeft: state.puzzleMovesLeft,
    eventTokensThisMatch: state.eventTokensThisMatch,
    coinsBalance: state.coinsBalance,
    eventTokensBalance: state.eventTokensBalance,
    neonStep: state.neonStep,
    neonZones: state.neonZones ? state.neonZones.map(z => ({ ...z })) : undefined,
    vineMoves: state.vineMoves,
    movesBack: state.movesBack,
    powerUpMoves: state.powerUpMoves,
    obstaclesBroken: state.obstaclesBroken,
    heldBlock: state.heldBlock ? { ...state.heldBlock, grid: state.heldBlock.grid.map(r => [...r]) } : state.heldBlock,
    holdUsedThisTurn: state.holdUsedThisTurn,
  };
}

// --- Live Board Telemetry & Hint Engine ---

export interface BoardTelemetry {
  totalCells: number;
  filledCells: number;
  emptyCells: number;
  occupancyPct: number;
  playableTrayIndices: boolean[];
  playableCount: number;
}

export interface TacticalMoveHint {
  trayIndex: number;
  row: number;
  col: number;
  linesCleared: number;
  cells: { r: number; c: number }[];
  scoreWeight: number;
}

export function getBoardTelemetry(
  grid: number[][],
  tray: (BlockShape | null)[]
): BoardTelemetry {
  const size = Array.isArray(grid) ? grid.length : 0;
  const totalCells = size * size;
  let filledCells = 0;

  for (let r = 0; r < size; r++) {
    const row = grid[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < size; c++) {
      if (row[c] !== 0) filledCells++;
    }
  }

  const emptyCells = Math.max(0, totalCells - filledCells);
  const occupancyPct = totalCells > 0 ? Math.round((filledCells / totalCells) * 100) : 0;

  const playableTrayIndices = (tray || []).map(block => {
    if (!block) return false;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (canPlaceBlock(grid, block, r, c)) {
          return true;
        }
      }
    }
    return false;
  });

  const playableCount = playableTrayIndices.filter(Boolean).length;

  return {
    totalCells,
    filledCells,
    emptyCells,
    occupancyPct,
    playableTrayIndices,
    playableCount,
  };
}

export function findBestTacticalMove(
  grid: number[][],
  tray: (BlockShape | null)[]
): TacticalMoveHint | null {
  if (!isValidSquareGrid(grid) || !Array.isArray(tray) || tray.length === 0) {
    return null;
  }

  const size = grid.length;
  let best: TacticalMoveHint | null = null;

  for (let trayIndex = 0; trayIndex < tray.length; trayIndex++) {
    const block = tray[trayIndex];
    if (!block || !isValidBlockShape(block)) continue;

    let blockCellCount = 0;
    for (let br = 0; br < block.grid.length; br++) {
      for (let bc = 0; bc < block.grid[0].length; bc++) {
        if (block.grid[br][bc] !== 0) blockCellCount++;
      }
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!canPlaceBlock(grid, block, r, c)) continue;

        const clears = getPotentialClears(grid, block, r, c);
        const linesCleared = clears.rows.length + clears.cols.length;

        let adjacency = 0;
        const cells: { r: number; c: number }[] = [];
        for (let br = 0; br < block.grid.length; br++) {
          for (let bc = 0; bc < block.grid[0].length; bc++) {
            if (block.grid[br][bc] === 0) continue;
            const gr = r + br;
            const gc = c + bc;
            cells.push({ r: gr, c: gc });

            const neighbors = [
              [gr - 1, gc],
              [gr + 1, gc],
              [gr, gc - 1],
              [gr, gc + 1],
            ];
            for (const [nr, nc] of neighbors) {
              if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
                adjacency += 1;
              } else if (grid[nr][nc] !== 0) {
                adjacency += 2;
              }
            }
          }
        }

        const multiLineBonus = linesCleared >= 2 ? linesCleared * 450 : 0;
        const scoreWeight =
          linesCleared * 1000 +
          multiLineBonus +
          blockCellCount * 18 +
          adjacency * 8;

        if (!best || scoreWeight > best.scoreWeight) {
          best = {
            trayIndex,
            row: r,
            col: c,
            linesCleared,
            cells,
            scoreWeight,
          };
        }
      }
    }
  }

  return best;
}

// --- Ultra Pro Max Gameplay Engines: Magnetic Snap, Hold/Swap & Power meter ---

export function findMagneticSnapCell(
  grid: number[][],
  block: BlockShape,
  exactRowFloat: number,
  exactColFloat: number,
  allowSnap: boolean = true
): { row: number; col: number; snapped: boolean } {
  const baseRow = Math.round(exactRowFloat);
  const baseCol = Math.round(exactColFloat);

  if (!allowSnap || !isValidSquareGrid(grid) || !isValidBlockShape(block)) {
    return { row: baseRow, col: baseCol, snapped: false };
  }

  // Exact target cell is already legal — zero interference
  if (canPlaceBlock(grid, block, baseRow, baseCol)) {
    return { row: baseRow, col: baseCol, snapped: false };
  }

  // Search immediate orthogonal 1-cell neighborhood and pick closest legal placement to sub-cell pointer
  const candidates: Array<{ row: number; col: number; distSq: number }> = [
    { row: baseRow - 1, col: baseCol, distSq: 0 },
    { row: baseRow + 1, col: baseCol, distSq: 0 },
    { row: baseRow, col: baseCol - 1, distSq: 0 },
    { row: baseRow, col: baseCol + 1, distSq: 0 },
  ];

  let bestCandidate: { row: number; col: number; distSq: number } | null = null;
  for (const cand of candidates) {
    if (!canPlaceBlock(grid, block, cand.row, cand.col)) continue;
    const dr = cand.row - exactRowFloat;
    const dc = cand.col - exactColFloat;
    const distSq = dr * dr + dc * dc;
    // Only snap when pointer is reasonably close (<= 1.15 cell radius)
    if (distSq <= 1.35 && (!bestCandidate || distSq < bestCandidate.distSq)) {
      bestCandidate = { row: cand.row, col: cand.col, distSq };
    }
  }

  if (bestCandidate) {
    return { row: bestCandidate.row, col: bestCandidate.col, snapped: true };
  }

  return { row: baseRow, col: baseCol, snapped: false };
}

export function canUseHoldSlotInMode(gameMode: string): boolean {
  // Competitive deterministic / fixed-budget / hardcore modes keep strict classic tray rules
  return (
    gameMode !== 'hardcore' &&
    gameMode !== 'daily' &&
    gameMode !== 'weekly' &&
    gameMode !== 'puzzle'
  );
}

export interface HoldSwapResult {
  valid: boolean;
  reason?: string;
  tray: (BlockShape | null)[];
  heldBlock: BlockShape | null;
  holdUsedThisTurn: boolean;
}

export function executeHoldPieceSwap(params: {
  gameMode: string;
  grid: number[][];
  tray: (BlockShape | null)[];
  trayIndex: number;
  heldBlock: BlockShape | null;
  holdUsedThisTurn: boolean;
  momentum?: number;
}): HoldSwapResult {
  const { gameMode, grid, tray, trayIndex, heldBlock, holdUsedThisTurn, momentum = 0 } = params;

  if (!canUseHoldSlotInMode(gameMode)) {
    return { valid: false, reason: 'Hold slot disabled in this mode', tray, heldBlock, holdUsedThisTurn };
  }
  if (holdUsedThisTurn) {
    return { valid: false, reason: '1 Hold swap allowed per turn', tray, heldBlock, holdUsedThisTurn };
  }
  if (!Number.isInteger(trayIndex) || trayIndex < 0 || trayIndex >= tray.length) {
    return { valid: false, reason: 'Invalid tray slot', tray, heldBlock, holdUsedThisTurn };
  }

  const targetBlock = tray[trayIndex];
  if (!targetBlock || !isValidBlockShape(targetBlock)) {
    return { valid: false, reason: 'No piece in selected slot', tray, heldBlock, holdUsedThisTurn };
  }

  const nextTray: (BlockShape | null)[] = tray.map(b => (b ? { ...b, grid: b.grid.map(r => [...r]) } : null));
  const nextHeld: BlockShape = { ...targetBlock, grid: targetBlock.grid.map(r => [...r]) };

  if (heldBlock && isValidBlockShape(heldBlock)) {
    // Swap selected tray piece with previously held piece
    nextTray[trayIndex] = { ...heldBlock, grid: heldBlock.grid.map(r => [...r]) };
  } else {
    // First hold: stash the piece and replace slot (or refill tray if empty)
    nextTray[trayIndex] = null;
    if (nextTray.every((b): boolean => b === null)) {
      const replacement = getRandomBlocks(1, grid, gameMode === 'endless' || gameMode === 'zen', momentum);
      nextTray[trayIndex] = replacement[0] || null;
    }
  }

  return {
    valid: true,
    tray: nextTray,
    heldBlock: nextHeld,
    holdUsedThisTurn: true,
  };
}

export interface OverdriveState {
  charge: number; // 0..100
  activeMovesLeft: number; // > 0 means Power meter is active
  activations: number;
}

export function isOverdriveScoreBoostAllowed(gameMode: string): boolean {
  return (
    gameMode !== 'daily' &&
    gameMode !== 'weekly' &&
    gameMode !== 'puzzle' &&
    gameMode !== 'hardcore'
  );
}

export function advanceOverdriveState(
  current: OverdriveState,
  linesCleared: number,
  comboCount: number,
  gameMode: string
): {
  next: OverdriveState;
  justActivated: boolean;
  bonusMultiplier: number;
} {
  const boostAllowed = isOverdriveScoreBoostAllowed(gameMode);

  if (current.activeMovesLeft > 0) {
    // Active Overdrive consumes 1 move; clearing 2+ lines extends it by +1 (capped at 4)
    const extension = linesCleared >= 2 ? 1 : 0;
    const remaining = Math.min(4, Math.max(0, current.activeMovesLeft - 1 + extension));
    return {
      next: {
        charge: remaining > 0 ? 100 : 0,
        activeMovesLeft: remaining,
        activations: current.activations,
      },
      justActivated: false,
      bonusMultiplier: boostAllowed ? 1.5 : 1,
    };
  }

  if (linesCleared <= 0) {
    // Gentle charge bleed on non-clearing moves keeps players chasing combos
    return {
      next: {
        charge: Math.max(0, current.charge - 5),
        activeMovesLeft: 0,
        activations: current.activations,
      },
      justActivated: false,
      bonusMultiplier: 1,
    };
  }

  const gain = linesCleared * 28 + Math.min(4, comboCount) * 10;
  const nextCharge = Math.min(100, current.charge + gain);

  if (nextCharge >= 100) {
    return {
      next: {
        charge: 100,
        activeMovesLeft: 3,
        activations: current.activations + 1,
      },
      justActivated: true,
      bonusMultiplier: boostAllowed ? 1.5 : 1,
    };
  }

  return {
    next: {
      charge: nextCharge,
      activeMovesLeft: 0,
      activations: current.activations,
    },
    justActivated: false,
    bonusMultiplier: 1,
  };
}




