// Ads: prepared, switched OFF. Nothing here loads an SDK or makes a network request.
//
// Plan (docs/GAME-PLAN.md, "Earning money"): publish 1.0 with no ads, then add Unity Ads through a
// small native Android bridge. When that bridge exists:
//   1. set ADS_ENABLED = true (and only then), after the ad-free texts listed in docs/RELEASE.md
//      are changed and the privacy policy and Play "Contains ads" answer are updated;
//   2. the native side draws the banner over the reserved <AdSlot> space (BANNER_HEIGHT tall)
//      and implements window.BlockForgeAds (see AdsBridge below).
// Until then the slot takes no space and every call below does nothing.

export const ADS_ENABLED = false;

/** Standard phone banner: 320×50. The slot reserves this height plus the bottom safe area. */
export const BANNER_HEIGHT = 50;

/** Show an interstitial at most once every this many finished games, never during play. */
export const INTERSTITIAL_EVERY_GAMES = 3;

export type AdPlacement = 'game-banner';
export type RewardedPlacement = 'continue' | 'hint' | 'double-coins';

/** What the native Android bridge will provide later. Not present today. */
interface AdsBridge {
  showBanner?(placement: AdPlacement): void;
  hideBanner?(placement: AdPlacement): void;
  showInterstitial?(): Promise<void>;
  showRewarded?(placement: RewardedPlacement): Promise<boolean>;
}
const bridge = (): AdsBridge | undefined =>
  typeof window !== 'undefined' ? (window as unknown as { BlockForgeAds?: AdsBridge }).BlockForgeAds : undefined;

/**
 * Layout preview for testing only: set window.__BF_AD_PREVIEW = true (for example from a test
 * script) to see the reserved space with ads still off. The app never sets it.
 */
export const isAdLayoutPreview = (): boolean =>
  typeof window !== 'undefined' && (window as unknown as { __BF_AD_PREVIEW?: boolean }).__BF_AD_PREVIEW === true;

export const shouldReserveBanner = (): boolean => ADS_ENABLED || isAdLayoutPreview();

let finishedGames = 0;
/** Call once when a game ends. Shows an interstitial every few games once ads are on. */
export async function noteGameFinished(): Promise<void> {
  finishedGames++;
  if (!ADS_ENABLED || finishedGames % INTERSTITIAL_EVERY_GAMES !== 0) return;
  try { await bridge()?.showInterstitial?.(); } catch { /* an ad failing never blocks the game */ }
}

/** Rewarded ads are not offered while ads are off. */
export const canOfferRewarded = (): boolean => ADS_ENABLED && typeof bridge()?.showRewarded === 'function';

export async function showRewarded(placement: RewardedPlacement): Promise<boolean> {
  if (!canOfferRewarded()) return false;
  try { return Boolean(await bridge()!.showRewarded!(placement)); } catch { return false; }
}

export function setBannerVisible(placement: AdPlacement, visible: boolean): void {
  if (!ADS_ENABLED) return;
  try { visible ? bridge()?.showBanner?.(placement) : bridge()?.hideBanner?.(placement); } catch { /* ignore */ }
}
