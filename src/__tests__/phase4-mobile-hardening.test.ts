// Audit Phase 4: the Android back button, the service worker cache name, the dragged piece moved
// by transform with listeners bound once per drag, every timer tracked, the backup decision, and
// GameBoard split into hooks (drag, game flow, Campaign obstacle events).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createTimeoutTracker, type TimerApi } from '../game/useTrackedTimeouts';
import { dispatchBackPress, routeBackPress } from '../nativeBack';
import { cloneTransform } from '../game/useDragPointer';

const ROOT = process.cwd();
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function fakeTimers() {
  let next = 1;
  const waiting = new Map<number, () => void>();
  const api: TimerApi = {
    setTimeout: (fn) => { const id = next++; waiting.set(id, fn); return id as unknown as ReturnType<typeof setTimeout>; },
    clearTimeout: (id) => { waiting.delete(id as unknown as number); },
  };
  const fire = (id: number) => { const fn = waiting.get(id); waiting.delete(id); fn?.(); };
  return { api, waiting, fire };
}

test('timeout tracker forgets timers that ran and cancels the rest at once', () => {
  const t = fakeTimers();
  const tracker = createTimeoutTracker(t.api);
  const ran: string[] = [];
  const a = tracker.schedule(() => ran.push('a'), 100) as unknown as number;
  tracker.schedule(() => ran.push('b'), 200);
  tracker.schedule(() => ran.push('c'), 300);
  assert.equal(tracker.pending(), 3);
  t.fire(a);
  assert.deepEqual(ran, ['a']);
  assert.equal(tracker.pending(), 2);
  tracker.clearAll();
  assert.equal(tracker.pending(), 0);
  assert.equal(t.waiting.size, 0, 'cancelled timers never fire');
  assert.deepEqual(ran, ['a']);
});

test('back press: a screen that handles it keeps the app open; nothing open sends it to the background', () => {
  const target = new EventTarget();
  let left = 0;
  assert.equal(routeBackPress(() => dispatchBackPress(target), () => { left++; }), 'left');
  assert.equal(left, 1);

  const handler = (e: Event) => e.preventDefault();
  target.addEventListener('popstate', handler);
  assert.equal(routeBackPress(() => dispatchBackPress(target), () => { left++; }), 'handled');
  assert.equal(left, 1, 'a handled press never leaves the app');
  target.removeEventListener('popstate', handler);
});

test('the back button goes through @capacitor/app, and no screen listens for the Cordova event', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.dependencies['@capacitor/app'], '@capacitor/app is a dependency');
  const plugins = JSON.parse(read('android/app/src/main/assets/capacitor.plugins.json'));
  assert.ok(plugins.some((p: { pkg: string }) => p.pkg === '@capacitor/app'), 'Android project has the App plugin');
  assert.match(read('android/capacitor.settings.gradle'), /:capacitor-app/);
  assert.match(read('src/main.tsx'), /installNativeBackButton\(\)/);
  // The App plugin also fires document 'backbutton'; listening to both would handle one press twice
  for (const f of ['src/App.tsx', 'src/MainMenuUltra.tsx', 'src/GameBoard.tsx', 'src/game/useGameLifecycle.ts']) {
    assert.equal(/addEventListener\(\s*['"]backbutton['"]/.test(read(f)), false, `${f} has no 'backbutton' listener`);
  }
  assert.match(read('src/nativeBack.ts'), /minimizeApp/);
});

test('service worker cache is named from the app version', () => {
  const sw = read('public/sw.js');
  assert.equal(sw.includes("'block-forge-v1.1.0'"), false, 'no fixed cache name');
  assert.match(sw, /searchParams\.get\('v'\)/);
  assert.match(read('src/main.tsx'), /sw\.js\?v=\$\{encodeURIComponent\(APP_VERSION\)\}/);
  assert.match(read('vite.config.ts'), /__APP_VERSION__/);
});

test('the dragged piece moves by transform, with listeners bound once per drag', () => {
  assert.equal(cloneTransform(120.456, 80), 'translate3d(120.46px, 80px, 0)');
  const board = read('src/GameBoard.tsx');
  assert.equal(/style\.(left|top)\s*=/.test(board), false, 'no per-frame left/top writes');
  assert.match(board, /useDragPointer\(dragActive,/);
  assert.equal(board.includes("window.addEventListener('pointermove'"), false, 'pointer listeners live in useDragPointer');
  const hook = read('src/game/useDragPointer.ts');
  assert.match(hook, /\}, \[active, latest\]\);/, 'bound again only when a drag starts or ends');
  assert.match(hook, /style\.transform = cloneTransform/);
});

test('every timer in the game screen and the obstacle events is tracked', () => {
  for (const f of ['src/GameBoard.tsx', 'src/game/useSurvivalEvents.ts']) {
    const src = read(f);
    // The only raw timers left are cleared by their own effect or ref (save indicator, hints)
    const raw = src.match(/(?<![.\w])(window\.)?setTimeout\(/g) ?? [];
    const allowed = f.endsWith('GameBoard.tsx') ? 4 : 0;
    assert.ok(raw.length <= allowed, `${f}: ${raw.length} untracked setTimeout calls`);
  }
  assert.match(read('src/game/useTrackedTimeouts.ts'), /useEffect\(\(\) => \(\) => tracker\.clearAll\(\), \[tracker\]\)/);
});

test('GameBoard is split into hooks for drag, game flow and obstacle events', () => {
  const board = read('src/GameBoard.tsx');
  for (const hook of ['useDragPointer', 'useDragClonePosition', 'useBackPress', 'useAppBackground', 'useTrackedTimeouts', 'useSurvivalEvents']) {
    assert.match(board, new RegExp(`${hook}\\(`), `GameBoard uses ${hook}`);
  }
  assert.equal(board.includes('const burstObstacles = useCallback'), false, 'obstacle events moved out');
  assert.ok(board.split('\n').length < 3764, 'GameBoard is shorter than at the audit');
});

test('Android backup decision is recorded in the manifest', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android:allowBackup="true"/);
  assert.match(manifest, /allowBackup stays on/);
});
