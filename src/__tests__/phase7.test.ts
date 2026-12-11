import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ANDROID_APP_CONFIG, resolveAndroidBackAction } from '../AndroidReadiness';

const ROOT_DIR = path.resolve(process.cwd());

test('Phase 7.1: Capacitor Android configuration and unique application ID are properly configured', () => {
  const capConfigPath = path.join(ROOT_DIR, 'capacitor.config.json');
  assert.equal(fs.existsSync(capConfigPath), true, 'capacitor.config.json must exist');

  const capConfig = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
  assert.equal(capConfig.appId, 'com.numanx.blockforge');
  assert.equal(capConfig.appName, 'Block Forge');
  assert.equal(capConfig.webDir, 'dist');
  assert.equal(capConfig.server?.androidScheme, 'https');
  assert.equal(capConfig.android?.allowMixedContent, false);
  assert.equal(capConfig.android?.webContentsDebuggingEnabled, false);

  assert.equal(ANDROID_APP_CONFIG.appId, 'com.numanx.blockforge');
  assert.equal(ANDROID_APP_CONFIG.versionName, '1.6.0');
  assert.equal(ANDROID_APP_CONFIG.versionCode, 8);
  assert.equal(ANDROID_APP_CONFIG.orientation, 'portrait');
  assert.equal(ANDROID_APP_CONFIG.permissions.length, 0);
});

test('Phase 7.2: Web App Manifest, PNG Launcher Icons, and Offline Service Worker are valid and bundled', () => {
  const manifestPath = path.join(ROOT_DIR, 'public', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.short_name, 'Block Forge');
  assert.ok(manifest.short_name.length <= 12, 'short_name must be <= 12 chars for Android home screen');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'portrait-primary');

  const purposes = manifest.icons.map((i: { purpose: string }) => i.purpose);
  assert.equal(
    purposes.includes('any maskable'),
    false,
    'Manifest must separate "any" and "maskable" icon purposes'
  );
  assert.equal(purposes.includes('any'), true);
  assert.equal(purposes.includes('maskable'), true);

  const requiredPngs = [
    'pwa-192x192.png',
    'pwa-512x512.png',
    'pwa-maskable-512x512.png',
    'apple-touch-icon.png',
  ];

  for (const iconFile of requiredPngs) {
    const p = path.join(ROOT_DIR, 'public', iconFile);
    assert.equal(fs.existsSync(p), true, `public/${iconFile} must exist`);
    const buf = fs.readFileSync(p);
    // Verify PNG magic signature: 89 50 4E 47 0D 0A 1A 0A
    assert.equal(buf[0], 0x89);
    assert.equal(buf[1], 0x50);
    assert.equal(buf[2], 0x4e);
    assert.equal(buf[3], 0x47);
  }

  const swPath = path.join(ROOT_DIR, 'public', 'sw.js');
  assert.equal(fs.existsSync(swPath), true, 'public/sw.js must exist for offline launch support');
});

test('Phase 7.3: Android hardware/gesture Back-button state resolver prioritizes modals, targeting, and pause before exiting', () => {
  assert.equal(
    resolveAndroidBackAction({ view: 'game', activeTargetPowerUp: 'hammer', isPaused: false, isGameOver: false }),
    'cancel_powerup'
  );
  assert.equal(
    resolveAndroidBackAction({ view: 'game', hasDraggingBlock: true, isPaused: false, isGameOver: false }),
    'cancel_drag'
  );
  assert.equal(
    resolveAndroidBackAction({ view: 'game', showRestartConfirm: true, isPaused: true, isGameOver: false }),
    'close_restart_confirm'
  );
  assert.equal(
    resolveAndroidBackAction({ view: 'game', isPaused: false, isGameOver: false }),
    'pause_game'
  );
  assert.equal(
    resolveAndroidBackAction({ view: 'game', isPaused: true, isGameOver: false }),
    'exit_to_menu'
  );
  assert.equal(
    resolveAndroidBackAction({ view: 'game', isPaused: false, isGameOver: true }),
    'exit_to_menu'
  );
  assert.equal(
    resolveAndroidBackAction({ view: 'settings' }),
    'close_view'
  );
  assert.equal(
    resolveAndroidBackAction({ view: 'menu', activeModal: 'shop' }),
    'close_modal'
  );
  assert.equal(
    resolveAndroidBackAction({ view: 'menu', activeModal: null }),
    'allow_system_back'
  );
});

test('Phase 7.4: Offline launch readiness — zero render-blocking external CSS @import or ad/tracking SDKs', () => {
  const cssContent = fs.readFileSync(path.join(ROOT_DIR, 'src', 'index.css'), 'utf8');
  assert.equal(
    cssContent.includes('fonts.googleapis.com'),
    false,
    'src/index.css must not contain render-blocking external Google Fonts @import for offline Android startup'
  );

  const pkgContent = fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8');
  assert.equal(pkgContent.toLowerCase().includes('admob'), false, 'AdMob must not be in package.json');
});
