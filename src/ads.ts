// Ads: prepared, switched OFF. Nothing here loads an SDK or makes a network request.
//
// Plan (docs/GAME-PLAN.md, "Earning money"): publish 1.0 with no ads, then add Unity Ads through a
// small native Android bridge. When that bridge exists:
//   1. set ADS_ENABLED = true (and only then), after the ad-free texts listed in docs/RELEASE.md
//      are changed and the privacy policy and Play "Contains ads" answer are updated;
//   2. the native side draws the banner over the reserved <AdSlot> space (BANNER_HEIGHT tall)
//      and implements window.BlockForgeAds (see AdsBridge below).
// Until then the slot takes no space and every call below does nothing.
//
// The native side is ready: android/app/src/unityads/.../UnityAdsPlugin.java (a Capacitor plugin
// named "UnityAds"), compiled only with the Gradle property bfUnityAds=true.

import { Capacitor, registerPlugin } from '@capacitor/core';

export const ADS_ENABLED = false;

/**
 * Unity Ads settings. Fill in the Android game ID from the Unity dashboard (Monetization →
 * Ad units). The placement IDs are Unity's default ad units; change them if yours differ.
 * Keep testMode true until the first release with ads is live.
 */
export const UNITY_ADS = {
  gameIdAndroid: '',
  testMode: true,
  placements: {
    banner: 'Banner_Android',
    interstitial: 'Interstitial_Android',
    rewarded: 'Rewarded_Android',
  },
} as const;

/** Personalised ads only after the player says yes (stored on the device). Default: no. */
export const PERSONALISED_ADS_KEY = 'nx_ads_personalised';

/** Standard phone banner: 320×50. The slot reserves this height plus the bottom safe area. */
export const BANNER_HEIGHT = 50;

/** Show an interstitial at most once every this many finished games, never during play. */
export const INTERSTITIAL_EVERY_GAMES = 3;

export type AdPlacement = 'game-banner';
export type RewardedPlacement = 'continue' | 'hint' | 'double-coins';

/** The bridge the rest of this file talks to. Tests or other platforms can set window.BlockForgeAds. */
interface AdsBridge {
  showBanner?(placement: AdPlacement, bottomOffset: number): void;
  hideBanner?(placement: AdPlacement): void;
  showInterstitial?(): Promise<void>;
  showRewarded?(placement: RewardedPlacement): Promise<boolean>;
}

interface UnityAdsNative {
  initialize(o: { gameId: string; testMode: boolean; personalisedAds: boolean }): Promise<void>;
  showBanner(o: { placementId: string; bottomOffset: number }): Promise<void>;
  hideBanner(): Promise<void>;
  showFullScreen(o: { placementId: string }): Promise<{ shown: boolean; completed: boolean }>;
}

let unityReady = false;
let unityBridge: AdsBridge | undefined;
/** The Unity Ads bridge, only on Android, only with ads on and a game ID set. */
function unity(): AdsBridge | undefined {
  if (!ADS_ENABLED || !UNITY_ADS.gameIdAndroid || Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('UnityAds')) return undefined;
  if (unityBridge) return unityBridge;
  const native = registerPlugin<UnityAdsNative>('UnityAds');
  unityBridge = {
    showBanner: (_p, bottomOffset) => { if (unityReady) void native.showBanner({ placementId: UNITY_ADS.placements.banner, bottomOffset }).catch(() => {}); },
    hideBanner: () => { void native.hideBanner().catch(() => {}); },
    showInterstitial: async () => { if (unityReady) await native.showFullScreen({ placementId: UNITY_ADS.placements.interstitial }); },
    showRewarded: async () => (unityReady ? (await native.showFullScreen({ placementId: UNITY_ADS.placements.rewarded })).completed : false),
  };
  let personalised = false;
  try { personalised = localStorage.getItem(PERSONALISED_ADS_KEY) === 'true'; } catch { /* storage blocked: stay non-personalised */ }
  void native
    .initialize({ gameId: UNITY_ADS.gameIdAndroid, testMode: UNITY_ADS.testMode, personalisedAds: personalised })
    .then(() => { unityReady = true; })
    .catch(() => { unityReady = false; });
  return unityBridge;
}

const bridge = (): AdsBridge | undefined =>
  (typeof window !== 'undefined' ? (window as unknown as { BlockForgeAds?: AdsBridge }).BlockForgeAds : undefined) ?? unity();

/** Call once at start-up. Starts Unity Ads when ads are on; does nothing otherwise. */
export function initAds(): void {
  if (ADS_ENABLED) bridge();
}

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

/** bottomOffset: CSS pixels between the bottom of the banner and the bottom of the screen. */
export function setBannerVisible(placement: AdPlacement, visible: boolean, bottomOffset = 0): void {
  if (!ADS_ENABLED) return;
  try { visible ? bridge()?.showBanner?.(placement, bottomOffset) : bridge()?.hideBanner?.(placement); } catch { /* ignore */ }
}
