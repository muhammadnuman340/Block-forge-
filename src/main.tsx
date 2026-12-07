import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initAds } from './ads';
import { initAppearance } from './ui/appearance';

// Light / Night / Match system, before the first paint (Settings > Display > Appearance)
initAppearance();

// Starts LevelPlay ads only when ADS_ENABLED is true (it is false); otherwise does nothing.
initAds();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

const isProdBuild = Boolean(
  (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && isProdBuild) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Service worker registration is progressive enhancement; ignore in restricted WebViews
    });
  });
}

