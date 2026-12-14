// Zen pays coins for time spent playing, not for time with the app open.
// Before 1.7 it paid 50 coins every minute the board was on screen, with no piece placed,
// so leaving Zen running was an idle coin farm.

/** Coins for one minute of Zen. */
export const ZEN_COINS_PER_MINUTE = 50;
/** Most coins one Zen game pays (10 played minutes). */
export const ZEN_COIN_CAP = 500;

/** Coins for the Zen minute that just ended: only if a piece was placed in it, and never past
 *  the cap for the game. */
export function zenMinuteCoins(piecesPlacedThisMinute: number, coinsPaidThisGame: number): number {
  if (!(piecesPlacedThisMinute > 0)) return 0;
  const paid = Number.isFinite(coinsPaidThisGame) ? Math.max(0, coinsPaidThisGame) : ZEN_COIN_CAP;
  return Math.max(0, Math.min(ZEN_COINS_PER_MINUTE, ZEN_COIN_CAP - paid));
}
