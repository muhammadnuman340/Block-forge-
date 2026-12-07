/**
 * Light / Night / Match system for the whole UI. Free for everyone (an accessibility setting,
 * not a Store item). Night sets <html data-ui="night">, which swaps the colour tokens in
 * src/index.css; components do not change.
 */
import { useEffect, useState } from 'react';

export type Appearance = 'light' | 'night' | 'system';

export const APPEARANCE_KEY = 'nx_opt_appearance';
export const APPEARANCE_EVENT = 'appearance_changed';
export const APPEARANCE_LABELS: Record<Appearance, string> = { light: 'Light', night: 'Night', system: 'Match system' };

const isAppearance = (v: unknown): v is Appearance => v === 'light' || v === 'night' || v === 'system';

export function getAppearance(): Appearance {
  try {
    const v = localStorage.getItem(APPEARANCE_KEY);
    return isAppearance(v) ? v : 'light';
  } catch {
    return 'light';
  }
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

export function resolveNight(appearance: Appearance = getAppearance()): boolean {
  return appearance === 'night' || (appearance === 'system' && systemPrefersDark());
}

export function isNightUi(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.ui === 'night';
}

/** Applies the stored choice to <html> and the theme-color meta tag. Safe to call often. */
export function applyAppearance(appearance: Appearance = getAppearance()): void {
  if (typeof document === 'undefined') return;
  const night = resolveNight(appearance);
  const root = document.documentElement;
  const was = root.dataset.ui === 'night';
  if (night) root.dataset.ui = 'night';
  else delete root.dataset.ui;
  // Browser and Android status bar follow the page colour token (light or night)
  const page = getComputedStyle(root).getPropertyValue('--color-page').trim();
  if (page) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page);
  if (was !== night) window.dispatchEvent(new Event(APPEARANCE_EVENT));
}

export function setAppearance(appearance: Appearance): void {
  try {
    localStorage.setItem(APPEARANCE_KEY, appearance);
  } catch {
    /* storage full or blocked: still apply for this session */
  }
  applyAppearance(appearance);
}

let started = false;
/** Call once before the first render: applies the choice and follows the system while on "Match system". */
export function initAppearance(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  applyAppearance();
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (getAppearance() === 'system') applyAppearance('system');
  });
}

/** True while the night UI is showing; re-renders when it changes. */
export function useNightUi(): boolean {
  const [night, setNight] = useState(isNightUi);
  useEffect(() => {
    const update = () => setNight(isNightUi());
    update();
    window.addEventListener(APPEARANCE_EVENT, update);
    return () => window.removeEventListener(APPEARANCE_EVENT, update);
  }, []);
  return night;
}
