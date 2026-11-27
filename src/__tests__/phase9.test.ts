import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ANDROID_APP_CONFIG } from '../AndroidReadiness';

const ROOT_DIR = path.resolve(process.cwd());

test('Phase 9.1: Native Capacitor Android project exists and is synchronized with production web assets', () => {
  const androidDir = path.join(ROOT_DIR, 'android');
  assert.equal(fs.existsSync(androidDir), true, 'android/ directory must exist');

  const gradlewPath = path.join(androidDir, 'gradlew');
  const gradlewBatPath = path.join(androidDir, 'gradlew.bat');
  assert.equal(fs.existsSync(gradlewPath), true, 'android/gradlew must exist');
  assert.equal(fs.existsSync(gradlewBatPath), true, 'android/gradlew.bat must exist for Windows builds');

  const syncedCapConfigPath = path.join(androidDir, 'app', 'src', 'main', 'assets', 'capacitor.config.json');
  assert.equal(fs.existsSync(syncedCapConfigPath), true, 'Synced capacitor.config.json must exist in android assets');
  const syncedCapConfig = JSON.parse(fs.readFileSync(syncedCapConfigPath, 'utf8'));
  assert.equal(syncedCapConfig.appId, 'com.numanx.blockforge');
  assert.equal(syncedCapConfig.appName, 'Block Forge');
  assert.equal(syncedCapConfig.webDir, 'dist');

  const syncedPublicDir = path.join(androidDir, 'app', 'src', 'main', 'assets', 'public');
  assert.equal(fs.existsSync(path.join(syncedPublicDir, 'index.html')), true, 'Synced index.html must exist');
  assert.equal(fs.existsSync(path.join(syncedPublicDir, 'manifest.json')), true, 'Synced manifest.json must exist');
  assert.equal(fs.existsSync(path.join(syncedPublicDir, 'sw.js')), true, 'Synced sw.js must exist');
  assert.equal(fs.existsSync(path.join(syncedPublicDir, 'pwa-192x192.png')), true, 'Synced pwa-192x192.png must exist');
  assert.equal(fs.existsSync(path.join(syncedPublicDir, 'pwa-512x512.png')), true, 'Synced pwa-512x512.png must exist');

  const syncedAssetsDir = path.join(syncedPublicDir, 'assets');
  assert.equal(fs.existsSync(syncedAssetsDir), true, 'Synced assets/ bundle directory must exist');
  const assetFiles = fs.readdirSync(syncedAssetsDir);
  assert.ok(assetFiles.some((f) => f.endsWith('.js')), 'Synced assets/ must include compiled JS bundle');
  assert.ok(assetFiles.some((f) => f.endsWith('.css')), 'Synced assets/ must include compiled CSS bundle');
});

test('Phase 9.2: Gradle configuration aligns with com.numanx.blockforge v1.0.0 (versionCode 1, minSdk 24, targetSdk 36) and externalizes signing', () => {
  const variablesGradle = fs.readFileSync(path.join(ROOT_DIR, 'android', 'variables.gradle'), 'utf8');
  assert.ok(variablesGradle.includes('minSdkVersion = 24'), 'minSdkVersion must be 24');
  assert.ok(variablesGradle.includes('compileSdkVersion = 36'), 'compileSdkVersion must be 36');
  assert.ok(variablesGradle.includes('targetSdkVersion = 36'), 'targetSdkVersion must be 36');

  const appBuildGradle = fs.readFileSync(path.join(ROOT_DIR, 'android', 'app', 'build.gradle'), 'utf8');
  assert.ok(appBuildGradle.includes('namespace = "com.numanx.blockforge"'), 'namespace must be com.numanx.blockforge');
  assert.ok(appBuildGradle.includes('applicationId "com.numanx.blockforge"'), 'applicationId must be com.numanx.blockforge');
  assert.ok(appBuildGradle.includes('versionCode 1'), 'versionCode must be 1');
  assert.ok(appBuildGradle.includes('versionName "1.0.0"'), 'versionName must be "1.0.0"');

  // Verify alignment with ANDROID_APP_CONFIG
  assert.equal(ANDROID_APP_CONFIG.appId, 'com.numanx.blockforge');
  assert.equal(ANDROID_APP_CONFIG.versionName, '1.0.0');
  assert.equal(ANDROID_APP_CONFIG.versionCode, 1);
  assert.equal(ANDROID_APP_CONFIG.minSdkVersion, 24);
  assert.equal(ANDROID_APP_CONFIG.targetSdkVersion, 36);

  // Verify release signing reads from keystore.properties or env vars without hardcoded passwords
  assert.ok(appBuildGradle.includes('keystore.properties'), 'build.gradle must support keystore.properties');
  assert.ok(appBuildGradle.includes('BF_UPLOAD_STORE_FILE'), 'build.gradle must support BF_UPLOAD_STORE_FILE env var');
  assert.equal(
    appBuildGradle.toLowerCase().includes('admob') || appBuildGradle.toLowerCase().includes('play-services-ads'),
    false,
    'build.gradle must not include any ad SDK dependencies'
  );
});

test('Phase 9.3: AndroidManifest.xml enforces portrait orientation, disables cleartext traffic, and declares zero dangerous or ad permissions', () => {
  const manifestXml = fs.readFileSync(
    path.join(ROOT_DIR, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'),
    'utf8'
  );

  assert.ok(
    manifestXml.includes('android:screenOrientation="portrait"'),
    'MainActivity must enforce portrait orientation'
  );
  assert.ok(
    manifestXml.includes('android:usesCleartextTraffic="false"'),
    'Application must disable cleartext HTTP traffic'
  );
  assert.ok(
    manifestXml.includes('android:exported="true"'),
    'MainActivity must explicitly declare android:exported="true" for Android 12+ compatibility'
  );

  const forbiddenPermissions = [
    'AD_ID',
    'ACCESS_FINE_LOCATION',
    'ACCESS_COARSE_LOCATION',
    'CAMERA',
    'RECORD_AUDIO',
    'READ_CONTACTS',
    'READ_EXTERNAL_STORAGE',
    'WRITE_EXTERNAL_STORAGE',
    'READ_PHONE_STATE',
  ];

  for (const perm of forbiddenPermissions) {
    assert.equal(
      manifestXml.includes(perm),
      false,
      `AndroidManifest.xml must not request "${perm}" permission`
    );
  }
});

test('Phase 9.4: MainActivity.java wires OnBackPressedCallback to WebView history and launcher icons are valid PNGs', () => {
  const mainActivityJava = fs.readFileSync(
    path.join(ROOT_DIR, 'android', 'app', 'src', 'main', 'java', 'com', 'numanx', 'blockforge', 'MainActivity.java'),
    'utf8'
  );

  assert.ok(mainActivityJava.includes('package com.numanx.blockforge;'));
  assert.ok(mainActivityJava.includes('OnBackPressedCallback'));
  assert.ok(mainActivityJava.includes('webView.canGoBack()'));
  assert.ok(mainActivityJava.includes('webView.goBack()'));

  const bgXml = fs.readFileSync(
    path.join(ROOT_DIR, 'android', 'app', 'src', 'main', 'res', 'values', 'ic_launcher_background.xml'),
    'utf8'
  );
  assert.ok(bgXml.includes('#0B0F1A'), 'Adaptive icon background color must match #0B0F1A');

  const mipmapDirs = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
  for (const dir of mipmapDirs) {
    for (const file of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      const iconPath = path.join(ROOT_DIR, 'android', 'app', 'src', 'main', 'res', dir, file);
      assert.equal(fs.existsSync(iconPath), true, `${dir}/${file} must exist`);
      const buf = fs.readFileSync(iconPath);
      assert.equal(buf[0], 0x89, `${dir}/${file} must have valid PNG header`);
      assert.equal(buf[1], 0x50);
      assert.equal(buf[2], 0x4e);
      assert.equal(buf[3], 0x47);
    }
  }
});

test('Phase 9.5: All Phase 1 through Phase 9 checkpoints remain preserved on disk', () => {
  const expectedCheckpoints = [
    '.phase1_checkpoint',
    '.phase4_rc_checkpoint',
    '.phase5_rc_checkpoint',
    '.phase6a_rc_checkpoint',
    '.phase7_rc_checkpoint',
    '.phase8_rc_checkpoint',
    '.phase8_1_rc_checkpoint',
    '.phase8_2_rc_checkpoint',
    '.phase9_rc_checkpoint',
  ];

  for (const cp of expectedCheckpoints) {
    assert.equal(
      fs.existsSync(path.join(ROOT_DIR, cp)),
      true,
      `Checkpoint directory "${cp}" must remain intact`
    );
  }
});
