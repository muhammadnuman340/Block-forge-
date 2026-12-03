// Ads: prepared, switched OFF. Nothing here loads an SDK or makes a network request.
//
// Plan (docs/GAME-PLAN.md, "Earning money"): publish 1.0 with no ads, then add Unity Ads through
// Unity LevelPlay (Unity says direct Unity Ads integrations may earn less from 1 April 2026).
// When switching on:
//   1. set ADS_ENABLED = true (and only then), after the ad-free texts listed in docs/RELEASE.md
//      are changed and the privacy policy and Play "Contains ads" answer are updated;
//   2. the native side draws the banner over the reserved <AdSlot> space (BANNER_HEIGHT tall)
//      and implements window.BlockForgeAds (see AdsBridge below).
// Until then the slot takes no space and every call below does nothing.
//
// The native side is ready: android/app/src/levelplay/.../LevelPlayAdsPlugin.java (a Capacitor
// plugin named "LevelPlayAds"), compiled only with the Gradle property bfAds=true.

import { Capacitor, registerPlugin } from '@capacitor/core';

export const ADS_ENABLED = false;

/**
 * LevelPlay settings. Fill these in from the LevelPlay dashboard (unity.com → Grow → LevelPlay):
 * the Android app key, and one ad unit each for banner, interstitial and rewarded. Add Unity Ads
 * as the network; never AdMob. Keep testSuite true until the first release with ads is live
 * (it also lets you open LevelPlay's test suite), and register your phone as a test device.
 */
export const LEVELPLAY = {
  appKeyAndroid: '',
  adUnits: {
    banner: '',
    interstitial: '',
    rewarded: '',
  },
  testSuite: true,
} as const;

import { getAdConsent, onAdConsentChange, PERSONALISED_ADS_KEY } from './adConsent';
export { PERSONALISED_ADS_KEY };

/** The consent question is asked only when ads are on (or in the layout preview used by tests). */
export const shouldAskAdConsent = (): boolean => (ADS_ENABLED || isAdLayoutPreview()) && getAdConsent() === null;

/** Standard phone banner: 320×50. The slot reserves this height plus the bottom safe area. */
export const BANNER_HEIGHT = 50;

/** Show an interstitial at most once every this many finished games, never during play. */
export const INTERSTITIAL_EVERY_GAMES = 3;

export type AdPlacement = 'menu-banner' | 'gameover-banner';

/**
 * Where banners may appear. Never during play (decided 3 Dec 2026): only the menu and the
 * game-over screen. If banners earn too little in LevelPlay's reports, set this to [] and no
 * banner space is ever shown; interstitials and rewarded ads are not affected.
 */
export const BANNER_PLACEMENTS: readonly AdPlacement[] = ['menu-banner', 'gameover-banner'];
export type RewardedPlacement = 'continue' | 'hint' | 'double-coins';

/** The bridge the rest of this file talks to. Tests or other platforms can set window.BlockForgeAds. */
interface AdsBridge {
  showBanner?(placement: AdPlacement, bottomOffset: number): void;
  hideBanner?(placement: AdPlacement): void;
  showInterstitial?(): Promise<void>;
  showRewarded?(placement: RewardedPlacement): Promise<boolean>;
}

interface LevelPlayNative {
  initialize(o: { appKey: string; bannerUnit: string; interstitialUnit: string; rewardedUnit: string; personalisedAds: boolean; testSuite: boolean }): Promise<void>;
  showBanner(o: { bottomOffset: number }): Promise<void>;
  hideBanner(): Promise<void>;
  showFullScreen(o: { kind: 'interstitial' | 'rewarded' }): Promise<{ shown: boolean; completed: boolean }>;
  openTestSuite(): Promise<void>;
  setConsent(o: { personalisedAds: boolean }): Promise<void>;
  addListener(event: 'bannerState', fn: (e: { loaded: boolean }) => void): Promise<{ remove: () => void }>;
}

let nativeReady = false;
let nativeBridge: AdsBridge | undefined;
let nativePlugin: LevelPlayNative | undefined;
/** The LevelPlay bridge, only on Android, only with ads on, an app key set and the consent question answered. */
function levelPlay(): AdsBridge | undefined {
  if (getAdConsent() === null) return undefined;
  if (!ADS_ENABLED || !LEVELPLAY.appKeyAndroid || Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('LevelPlayAds')) return undefined;
  if (nativeBridge) return nativeBridge;
  const native = registerPlugin<LevelPlayNative>('LevelPlayAds');
  nativePlugin = native;
  void native.addListener('bannerState', e => setBannerLoaded(Boolean(e?.loaded))).catch(() => {});
  nativeBridge = {
    showBanner: (_p, bottomOffset) => { if (nativeReady) void native.showBanner({ bottomOffset }).catch(() => {}); },
    hideBanner: () => { void native.hideBanner().catch(() => {}); },
    showInterstitial: async () => { if (nativeReady) await native.showFullScreen({ kind: 'interstitial' }); },
    showRewarded: async () => (nativeReady ? (await native.showFullScreen({ kind: 'rewarded' })).completed : false),
  };
  const personalised = getAdConsent() === 'yes';
  void native
    .initialize({
      appKey: LEVELPLAY.appKeyAndroid,
      bannerUnit: LEVELPLAY.adUnits.banner,
      interstitialUnit: LEVELPLAY.adUnits.interstitial,
      rewardedUnit: LEVELPLAY.adUnits.rewarded,
      personalisedAds: personalised,
      testSuite: LEVELPLAY.testSuite,
    })
    .then(() => { nativeReady = true; })
    .catch(() => { nativeReady = false; });
  return nativeBridge;
}

const bridge = (): AdsBridge | undefined =>
  (typeof window !== 'undefined' ? (window as unknown as { BlockForgeAds?: AdsBridge }).BlockForgeAds : undefined) ?? levelPlay();

/**
 * Call once at start-up. With ads on, starts LevelPlay once the player has answered the consent
 * question (right away if they already have). Does nothing while ads are off.
 */
export function initAds(): void {
  if (!ADS_ENABLED) return;
  bridge();
  onAdConsentChange(c => {
    if (!nativePlugin) { bridge(); return; }
    void nativePlugin.setConsent({ personalisedAds: c === 'yes' }).catch(() => {});
  });
}

/**
 * Layout preview for testing only: set window.__BF_AD_PREVIEW = true (for example from a test
 * script) to see the reserved space with ads still off. The app never sets it.
 */
export const isAdLayoutPreview = (): boolean =>
  typeof window !== 'undefined' && (window as unknown as { __BF_AD_PREVIEW?: boolean }).__BF_AD_PREVIEW === true;

/** Online right now? Offline, no banner is asked for and no space is shown. */
export const isOnline = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;

// Whether the native side has a banner loaded (set by the LevelPlay plugin's "bannerState" event).
let bannerLoaded = false;
const bannerListeners = new Set<() => void>();
export function onAdStateChange(fn: () => void): () => void {
  bannerListeners.add(fn);
  return () => { bannerListeners.delete(fn); };
}
function setBannerLoaded(v: boolean): void {
  if (bannerLoaded === v) return;
  bannerLoaded = v;
  bannerListeners.forEach(fn => fn());
}

/** Ask the network for a banner here? Only with ads on, at an allowed place, and online. */
export const shouldRequestBanner = (placement: AdPlacement): boolean =>
  ADS_ENABLED && BANNER_PLACEMENTS.includes(placement) && isOnline();

/**
 * Show the banner space? Only once a banner has actually loaded, so offline or with no ad to
 * show, the screen looks exactly as it does without ads. (The layout preview used by tests
 * always shows it.)
 */
export const shouldReserveBanner = (placement: AdPlacement): boolean =>
  (isAdLayoutPreview() && BANNER_PLACEMENTS.includes(placement)) || (shouldRequestBanner(placement) && bannerLoaded);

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
  try {
    if (visible) bridge()?.showBanner?.(placement, bottomOffset);
    else { bridge()?.hideBanner?.(placement); setBannerLoaded(false); }
  } catch { /* ignore */ }
}
