// Personalised-ads consent, asked once when ads are on and changeable in Settings.
// Stored on this device only. Until the player answers, ads are not started at all; after a "no"
// they are non-personalised. Raise CONSENT_VERSION if the ad partners or the wording change, so
// everyone is asked again.

export const PERSONALISED_ADS_KEY = 'nx_ads_personalised';
export const CONSENT_VERSION_KEY = 'nx_ads_consent_version';
export const CONSENT_AT_KEY = 'nx_ads_consent_at';
export const CONSENT_VERSION = '1';
/** Who gets the data when the player says yes. Shown in the prompt and in Settings. */
export const AD_PARTNERS = 'Unity LevelPlay and Unity Ads';

const store = (): Storage | null => {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
};

export type AdConsent = 'yes' | 'no' | null;

/** The player's answer for the current consent version, or null if not asked yet. */
export function getAdConsent(storage: Storage | null = store()): AdConsent {
  try {
    if (!storage || storage.getItem(CONSENT_VERSION_KEY) !== CONSENT_VERSION) return null;
    const v = storage.getItem(PERSONALISED_ADS_KEY);
    return v === 'true' ? 'yes' : v === 'false' ? 'no' : null;
  } catch {
    return null;
  }
}

type Listener = (c: AdConsent) => void;
const listeners = new Set<Listener>();
export function onAdConsentChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function setAdConsent(personalised: boolean, storage: Storage | null = store(), now: Date = new Date()): void {
  try {
    storage?.setItem(PERSONALISED_ADS_KEY, personalised ? 'true' : 'false');
    storage?.setItem(CONSENT_VERSION_KEY, CONSENT_VERSION);
    storage?.setItem(CONSENT_AT_KEY, now.toISOString());
  } catch { /* storage blocked: the answer lasts for this session only */ }
  const c: AdConsent = personalised ? 'yes' : 'no';
  listeners.forEach(fn => fn(c));
}
