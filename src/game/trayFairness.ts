/**
 * Tray fairness: can the pieces in a tray all be placed, in some order, with the lines that clear
 * between them? Used by the dealer so a fresh tray is never dead on arrival.
 *
 * Pure and deterministic (no randomness, no clock), so seeded runs give the same answer on every
 * device. The search stops after a fixed number of placements; if it runs out it reports
 * "unknown", which the dealer treats as playable, so a hard board never stalls the game.
 */

export interface FairnessPiece {
  /** Filled squares as [row, col] offsets. */
  cells: Array<[number, number]>;
  height: number;
  width: number;
  /** Bomb, gold and x2 pieces go on any square, so they never block a tray. */
  anywhere: boolean;
  /** Same shape, same key: lets the search skip trying twin pieces twice. */
  key: string;
}

export interface FairnessResult {
  playable: boolean;
  /** True when the search hit its placement budget before it could prove anything. */
  unknown: boolean;
  /** Placements tried. */
  nodes: number;
}

export const DEFAULT_FAIRNESS_BUDGET = 6000;

export function toFairnessPiece(grid: number[][], anywhere = false): FairnessPiece {
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) if (grid[r][c] !== 0) cells.push([r, c]);
  }
  return {
    cells,
    height: grid.length,
    width: grid[0]?.length ?? 0,
    anywhere,
    key: anywhere ? '*' : grid.map(r => r.map(v => (v ? 1 : 0)).join('')).join('/'),
  };
}

/** Where a piece can go on a flat board (1 = filled). */
function fitsAt(occ: Uint8Array, n: number, p: FairnessPiece, row: number, col: number): boolean {
  for (let i = 0; i < p.cells.length; i++) {
    if (occ[(row + p.cells[i][0]) * n + col + p.cells[i][1]]) return false;
  }
  return true;
}

export function fitsAnywhereFlat(occ: Uint8Array, n: number, p: FairnessPiece): boolean {
  if (p.anywhere) return true;
  if (p.cells.length === 0) return true;
  for (let r = 0; r + p.height <= n; r++) {
    for (let c = 0; c + p.width <= n; c++) if (fitsAt(occ, n, p, r, c)) return true;
  }
  return false;
}

/** Places the piece and clears full lines. Squares marked sticky (obstacles) stay filled after a
 *  clear, which under-counts clears: the search may call a tray dead that was not, never the
 *  other way round. */
function placeAndClear(occ: Uint8Array, sticky: Uint8Array, n: number, p: FairnessPiece, row: number, col: number): Uint8Array {
  const next = occ.slice();
  for (let i = 0; i < p.cells.length; i++) next[(row + p.cells[i][0]) * n + col + p.cells[i][1]] = 1;
  const fullRows: number[] = [];
  const fullCols: number[] = [];
  for (let r = row; r < row + p.height; r++) {
    let full = true;
    for (let c = 0; c < n; c++) if (!next[r * n + c]) { full = false; break; }
    if (full) fullRows.push(r);
  }
  for (let c = col; c < col + p.width; c++) {
    let full = true;
    for (let r = 0; r < n; r++) if (!next[r * n + c]) { full = false; break; }
    if (full) fullCols.push(c);
  }
  for (const r of fullRows) for (let c = 0; c < n; c++) if (!sticky[r * n + c]) next[r * n + c] = 0;
  for (const c of fullCols) for (let r = 0; r < n; r++) if (!sticky[r * n + c]) next[r * n + c] = 0;
  return next;
}

export function boardToFlat(grid: number[][], isSticky?: (v: number) => boolean): { occ: Uint8Array; sticky: Uint8Array; n: number } {
  const n = grid.length;
  const occ = new Uint8Array(n * n);
  const sticky = new Uint8Array(n * n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = grid[r][c];
      if (v !== 0) {
        occ[r * n + c] = 1;
        if (isSticky && isSticky(v)) sticky[r * n + c] = 1;
      }
    }
  }
  return { occ, sticky, n };
}

/**
 * True when every piece can be placed, one after another, in at least one order. Lines that fill
 * up clear before the next piece goes down, as in the game.
 */
export function isTrayPlayable(
  grid: number[][],
  pieces: ReadonlyArray<FairnessPiece | null>,
  opts: { isSticky?: (v: number) => boolean; budget?: number } = {}
): FairnessResult {
  const list = pieces.filter((p): p is FairnessPiece => p !== null);
  if (list.length === 0 || grid.length === 0) return { playable: true, unknown: false, nodes: 0 };
  const { occ, sticky, n } = boardToFlat(grid, opts.isSticky);
  const budget = Math.max(1, opts.budget ?? DEFAULT_FAIRNESS_BUDGET);
  let nodes = 0;
  let outOfBudget = false;

  // Pieces that go anywhere never block the others and never change the board here.
  const solid = list.filter(p => !p.anywhere);
  if (solid.length === 0) return { playable: true, unknown: false, nodes: 0 };

  const search = (board: Uint8Array, remaining: FairnessPiece[]): boolean => {
    if (remaining.length === 1) return fitsAnywhereFlat(board, n, remaining[0]);
    const tried = new Set<string>();
    for (let i = 0; i < remaining.length; i++) {
      const p = remaining[i];
      if (tried.has(p.key)) continue;
      tried.add(p.key);
      const rest = remaining.filter((_, j) => j !== i);
      for (let r = 0; r + p.height <= n; r++) {
        for (let c = 0; c + p.width <= n; c++) {
          if (!fitsAt(board, n, p, r, c)) continue;
          if (++nodes > budget) { outOfBudget = true; return false; }
          if (search(placeAndClear(board, sticky, n, p, r, c), rest)) return true;
          if (outOfBudget) return false;
        }
      }
    }
    return false;
  };

  const playable = search(occ, solid);
  if (outOfBudget && !playable) return { playable: true, unknown: true, nodes };
  return { playable, unknown: false, nodes };
}

/** Does each piece fit somewhere on the board as it is now (no clears)? */
export function piecesThatFitNow(grid: number[][], pieces: ReadonlyArray<FairnessPiece | null>): boolean[] {
  const { occ, n } = boardToFlat(grid);
  return pieces.map(p => (p === null ? true : fitsAnywhereFlat(occ, n, p)));
}
