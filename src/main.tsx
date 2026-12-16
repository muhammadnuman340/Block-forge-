import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initAds } from './ads';
import { initAppearance } from './ui/appearance';
import { installNativeBackButton } from './nativeBack';

// Light / Night / Match system, before the first paint (Settings > Display > Appearance)
initAppearance();

// Starts LevelPlay ads only when ADS_ENABLED is true (it is false); otherwise does nothing.
initAds();

// Android back button: the open screen handles it; on the main menu the app goes to the background
installNativeBackButton();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Set by vite.config.ts from package.json
declare const __APP_VERSION__: string;
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

const isProdBuild = Boolean(
  (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && isProdBuild) {
  window.addEventListener('load', () => {
    // The version names the worker's cache, so each release replaces the last one's files
    navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(APP_VERSION)}`).catch(() => {
      // Service worker registration is progressive enhancement; ignore in restricted WebViews
    });
  });
}

