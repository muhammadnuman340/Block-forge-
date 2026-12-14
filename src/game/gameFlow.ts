/**
 * Game-flow rules shared by the board (GameBoard.tsx) and its overlays, kept here as plain
 * functions so they can be tested without React.
 */
import {
  canPlaceBlock,
  isCampaignMode,
  isCampaignCell,
  countObstaclesCleared,
  type BlockShape,
} from '../GameEngine';

/**
 * Undo, power-ups and Hold wait while the board is settling: a line clear is still animating, or
 * the stage has just been won or run out of moves and its end screen is on its way. Undo in that
 * window used to cancel the end-screen timer and leave the board frozen.
 */
export function isBoardActionLocked(s: {
  isPaused: boolean;
  isGameOver: boolean;
  campaignWon: boolean;
  campaignOutOfMoves: boolean;
  clearingLines: { rows: number[]; cols: number[] };
}): boolean {
  return (
    s.isPaused ||
    s.isGameOver ||
    s.campaignWon ||
    s.campaignOutOfMoves ||
    s.clearingLines.rows.length > 0 ||
    s.clearingLines.cols.length > 0
  );
}

/** Special pieces (bomb, multiplier, gold) can always be played while the board has a cell. */
function isSpecialPiece(b: BlockShape): boolean {
  return b.type === 'bomb' || b.type === 'multiplier' || b.type === 'gold';
}

function pieceFitsSomewhere(grid: number[][], b: BlockShape): boolean {
  if (isSpecialPiece(b)) return true;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid.length; c++) {
      if (canPlaceBlock(grid, b, r, c)) return true;
    }
  }
  return false;
}

/**
 * Whether the player still has a move: any tray piece fits, or the held piece fits and this
 * turn's swap is still free (swapping it in is a legal move, so the run is not over).
 */
export function hasAnyMoveLeft(
  grid: number[][],
  tray: (BlockShape | null)[],
  hold: { heldBlock: BlockShape | null; canSwap: boolean }
): boolean {
  for (const b of tray) {
    if (b && pieceFitsSomewhere(grid, b)) return true;
  }
  if (hold.heldBlock && hold.canSwap && tray.some(b => b !== null)) {
    return pieceFitsSomewhere(grid, hold.heldBlock);
  }
  return false;
}

/** Modes where the run can be continued after game over. Daily and Weekly are scored races;
 *  Puzzle and Hardcore have their own rules. */
export function isReviveAllowedInMode(gameMode: string): boolean {
  return !['daily', 'weekly', 'puzzle', 'hardcore'].includes(gameMode);
}

/**
 * The board after a revive: the 5x5 middle is cleared, except Campaign obstacles, which stay so
 * a revive can't finish an obstacle goal.
 */
export function reviveClearGrid(grid: number[][], gameMode: string): number[][] {
  const size = grid.length;
  const next = grid.map(r => [...r]);
  const startR = Math.max(0, Math.floor(size / 2) - 2);
  const startC = Math.max(0, Math.floor(size / 2) - 2);
  const endR = Math.min(size - 1, startR + 4);
  const endC = Math.min(size - 1, startC + 4);
  const keepObstacles = isCampaignMode(gameMode);
  for (let r = startR; r <= endR; r++) {
    for (let c = startC; c <= endC; c++) {
      if (keepObstacles && isCampaignCell(next[r][c])) continue;
      next[r][c] = 0;
    }
  }
  return next;
}

/** Survival pressure after a revive: back to zero, or the run ends again within a second or two. */
export function pressureAfterRevive(gameMode: string, pressure: number): number {
  return gameMode === 'survival' ? 0 : pressure;
}

/**
 * End-of-run XP and coins, paid as a top-up: a revived run that ends again is paid only for what
 * it scored since the last payout. `baseBonus` is the flat coins every run gets (10, or 15 in
 * timed modes); it is paid once.
 */
export interface MatchRewardsPaid {
  score: number;
  coins: number;
}

export function matchRewardTopUp(
  score: number,
  paid: MatchRewardsPaid,
  opts: { baseBonus: number; coinBoost: boolean; pointScale: number }
): { xp: number; coins: number; paid: MatchRewardsPaid } {
  if (score <= 0 || score <= paid.score) return { xp: 0, coins: 0, paid };
  const baseCoins = Math.floor(score / 10) + opts.baseBonus;
  const totalCoins = opts.coinBoost ? Math.ceil(baseCoins * 1.05) : baseCoins;
  const coins = Math.max(0, totalCoins - paid.coins);
  const xp = (score - paid.score) * opts.pointScale;
  return { xp, coins, paid: { score, coins: paid.coins + coins } };
}

/**
 * Campaign: a power-up that breaks obstacles uses a move, like a placed piece, so power-ups can't
 * finish an obstacle goal for free. Power-ups that only touch placed blocks stay free.
 */
export function campaignPowerUpMoveCost(gameMode: string, before: number[][], after: number[][]): number {
  if (!isCampaignMode(gameMode)) return 0;
  return countObstaclesCleared(before, after) > 0 ? 1 : 0;
}

/** Campaign moves used: pieces placed and power-up moves, minus moves won back. */
export function campaignMovesUsed(blocksPlaced: number, movesBack: number, powerUpMoves: number): number {
  return blocksPlaced + powerUpMoves - movesBack;
}
