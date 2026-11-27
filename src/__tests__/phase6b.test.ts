import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(process.cwd());

test('Phase 6B.1: AdOverlay.tsx and AdsEngine.ts are permanently removed', () => {
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'src', 'AdOverlay.tsx')), false, 'src/AdOverlay.tsx must not exist');
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'src', 'AdsEngine.ts')), false, 'src/AdsEngine.ts must not exist');
});

test('Phase 6B.2: Source files contain no simulated rewarded/interstitial ad flows or misleading ad-removal claims', () => {
  const filesToCheck = [
    'App.tsx',
    'GameBoard.tsx',
    'DailyRewardsSystem.tsx',
    'PremiumShop.tsx',
    'SettingsSystem.tsx',
    'MainMenuUltra.tsx',
  ];

  const forbiddenAdStrings = [
    'AdsEngine',
    'AdOverlay',
    'GlobalAdOverlay',
    'showRewarded',
    'showInterstitial',
    'WATCH AD TO REVIVE',
    'Watch Ad Now',
    'Sponsored Offer',
    'Remove Ads',
    'Ad-Free Play',
    'No Forced Ads',
    'commondatastorage.googleapis.com',
  ];

  for (const file of filesToCheck) {
    const content = fs.readFileSync(path.join(ROOT_DIR, 'src', file), 'utf8');
    for (const token of forbiddenAdStrings) {
      assert.equal(
        content.includes(token),
        false,
        `src/${file} must not contain simulated ad flow or claim "${token}"`
      );
    }
  }
});

test('Phase 6B.3: Production dist/ bundle (when built) is free of ad-engine and admin-panel code', () => {
  const distAssetsDir = path.join(ROOT_DIR, 'dist', 'assets');
  if (!fs.existsSync(distAssetsDir)) return;

  const files = fs.readdirSync(distAssetsDir);
  const forbiddenBundleTokens = [
    'GlobalAdOverlay',
    'showRewarded',
    'showInterstitial',
    'WATCH AD TO REVIVE',
    'Watch Ad Now',
    'commondatastorage.googleapis.com',
    'AdminPanel',
    '77781',
    'VITE_ADMIN_SANDBOX_CODE',
    'VITE_ENABLE_ADMIN_SANDBOX',
  ];

  for (const file of files) {
    if (!file.endsWith('.js') && !file.endsWith('.css')) continue;
    const content = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
    for (const token of forbiddenBundleTokens) {
      assert.equal(
        content.includes(token),
        false,
        `dist/assets/${file} must not contain "${token}"`
      );
    }
  }
});
