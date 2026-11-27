import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as EconomyManager from '../EconomyManager';

const ROOT_DIR = path.resolve(process.cwd());

test('Phase 6A.1: AdminPanel.tsx is permanently removed from src/', () => {
  const adminPanelPath = path.join(ROOT_DIR, 'src', 'AdminPanel.tsx');
  assert.equal(fs.existsSync(adminPanelPath), false, 'src/AdminPanel.tsx must not exist');
});

test('Phase 6A.2: EconomyManager exports no admin, sandbox, lockdown, global push, or audit functions', () => {
  const removedAdminExports = [
    'resolveAdminSandboxConfig',
    'verifyAdminSandboxPasscode',
    'isEmergencyLockdown',
    'setEmergencyLockdown',
    'subscribeToLockdownUpdates',
    'emitLockdownUpdate',
    'emitAdminConfigUpdate',
    'getAdminEconomyConfig',
    'setAdminEconomyConfig',
    'getAdminLiveOpsConfig',
    'setAdminLiveOpsConfig',
    'getGlobalPushBanner',
    'publishGlobalPushBanner',
    'dismissGlobalPushBanner',
    'getAdminAuditLogs',
    'appendAdminAuditLog',
  ];

  for (const fnName of removedAdminExports) {
    assert.equal(
      fnName in EconomyManager,
      false,
      `Removed admin function "${fnName}" must not be exported by EconomyManager`
    );
  }

  // Verify core player-facing economy functions remain intact
  const requiredPlayerExports = [
    'getCoins',
    'setCoins',
    'addCoins',
    'spendCoins',
    'getGems',
    'setGems',
    'addGems',
    'spendGems',
    'getTickets',
    'addTickets',
    'spendTickets',
    'getPowerUpCount',
    'addPowerUp',
    'consumePowerUp',
    'getEquippedLoadout',
    'equipPowerUpToSlot',
    'completeCampaignStage',
    'completePuzzleStage',
    'getEventTokens',
    'addEventTokens',
    'spendEventTokens',
    'claimDailyLoginReward',
    'getEffectiveShopPrice',
  ];

  for (const fnName of requiredPlayerExports) {
    assert.equal(
      typeof (EconomyManager as Record<string, unknown>)[fnName],
      'function',
      `Player-facing economy function "${fnName}" must remain available`
    );
  }
});

test('Phase 6A.3: App.tsx, MainMenuUltra.tsx, .env.example, vite.config.ts, and package.json contain no admin UI, triggers, passcodes, or unused admin dependencies', () => {
  const appSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'App.tsx'), 'utf8');
  const menuSource = fs.readFileSync(path.join(ROOT_DIR, 'src', 'MainMenuUltra.tsx'), 'utf8');
  const envExample = fs.readFileSync(path.join(ROOT_DIR, '.env.example'), 'utf8');
  const viteConfig = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  const pkgJson = fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8');

  const forbiddenInApp = [
    'AdminPanel',
    'showAdminLogin',
    'handleAdminTrigger',
    'verifyAdminSandboxPasscode',
    'resolveAdminSandboxConfig',
    'isEmergencyLockdown',
    'setEmergencyLockdown',
    'Local Admin Sandbox',
    '77781',
    'VITE_ENABLE_ADMIN_SANDBOX',
    'VITE_ADMIN_SANDBOX_CODE',
  ];

  for (const token of forbiddenInApp) {
    assert.equal(
      appSource.includes(token),
      false,
      `src/App.tsx must not contain "${token}"`
    );
  }

  assert.equal(menuSource.includes('getGlobalPushBanner'), false);
  assert.equal(menuSource.includes('dismissGlobalPushBanner'), false);

  assert.equal(envExample.includes('VITE_ENABLE_ADMIN_SANDBOX'), false);
  assert.equal(envExample.includes('VITE_ADMIN_SANDBOX_CODE'), false);
  assert.equal(envExample.toLowerCase().includes('admin'), false);

  assert.equal(viteConfig.includes('recharts'), false);
  assert.equal(pkgJson.includes('"recharts"'), false);
});

test('Phase 6A.4: Production dist/ bundle (when built) contains zero admin components, passcodes, or sandbox env flags', () => {
  const distAssetsDir = path.join(ROOT_DIR, 'dist', 'assets');
  if (!fs.existsSync(distAssetsDir)) return;

  const files = fs.readdirSync(distAssetsDir);
  assert.equal(
    files.some((f) => f.toLowerCase().includes('adminpanel') || f.toLowerCase().includes('recharts')),
    false,
    'dist/assets/ must not contain AdminPanel or vendor-recharts chunks'
  );

  const forbiddenBundleStrings = [
    'AdminPanel',
    '77781',
    'VITE_ADMIN_SANDBOX_CODE',
    'VITE_ENABLE_ADMIN_SANDBOX',
    'resolveAdminSandboxConfig',
    'verifyAdminSandboxPasscode',
    'isEmergencyLockdown',
    'setAdminEconomyConfig',
    'setAdminLiveOpsConfig',
    'publishGlobalPushBanner',
    'getAdminAuditLogs',
  ];

  for (const file of files) {
    if (!file.endsWith('.js') && !file.endsWith('.css')) continue;
    const content = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
    for (const token of forbiddenBundleStrings) {
      assert.equal(
        content.includes(token),
        false,
        `Production asset "${file}" must not contain "${token}"`
      );
    }
  }
});

