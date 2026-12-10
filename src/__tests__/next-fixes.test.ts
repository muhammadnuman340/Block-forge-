import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'src', f), 'utf8');

// --- A tiny stand-in for the Web Audio API, enough for the engine to build its graph ---
class FakeParam {
  value = 0;
  setValueAtTime() { return this; }
  linearRampToValueAtTime() { return this; }
  exponentialRampToValueAtTime() { return this; }
  setTargetAtTime() { return this; }
  cancelScheduledValues() { return this; }
}
class FakeNode {
  gain = new FakeParam(); frequency = new FakeParam(); detune = new FakeParam(); Q = new FakeParam();
  pan = new FakeParam(); threshold = new FakeParam(); knee = new FakeParam(); ratio = new FakeParam();
  attack = new FakeParam(); release = new FakeParam();
  type = ''; buffer: unknown = null; onended: unknown = null;
  connect() { return this; }
  disconnect() {}
  start() {}
  stop() {}
}
class FakeAudioContext {
  currentTime = 0;
  sampleRate = 44100;
  state: 'running' | 'suspended' = 'running';
  destination = new FakeNode();
  createGain() { return new FakeNode(); }
  createBiquadFilter() { return new FakeNode(); }
  createStereoPanner() { return new FakeNode(); }
  createDynamicsCompressor() { return new FakeNode(); }
  createOscillator() { return new FakeNode(); }
  createBufferSource() { return new FakeNode(); }
  createBuffer(_c: number, length: number, sampleRate: number) {
    return { sampleRate, length, getChannelData: () => new Float32Array(length) };
  }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  resume() { this.state = 'running'; return Promise.resolve(); }
  decodeAudioData() { return Promise.resolve(null); }
}

const flush = () => new Promise((r) => setTimeout(r, 0));

test('Music: the screen\'s track comes back after the app returns, after unmute and after the slider', async () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
  };
  (globalThis as any).window = { AudioContext: FakeAudioContext };
  const { AudioEngine } = await import('../AudioEngine');
  const e = new AudioEngine();
  const playing = () => (e as any).currentMusicType;
  try {
    assert.equal(e.isUnlocked(), false, 'no audio context before the first tap');
    e.playMusic('menu'); // first tap on Home
    assert.equal(e.isUnlocked(), true);
    assert.equal(playing(), 'menu');

    // Notification shade, app switcher, screen off
    e.suspendForBackground();
    assert.equal(playing(), null, 'silent in the background');
    e.playMusic('game'); // a screen change while hidden is remembered, not played
    assert.equal(playing(), null);
    e.resumeFromBackground();
    await flush();
    assert.equal(playing(), 'game', 'the wanted track starts again when the app is back');

    // Mute and unmute (the speaker button)
    e.setIntensity(5);
    e.toggleMute();
    assert.equal(playing(), null);
    e.toggleMute();
    assert.equal(playing(), 'game', 'unmuting starts the music again');
    assert.equal((e as any).currentIntensityLevel, 0, 'a restarted track starts calm');

    // Settings: unmute writes the saved flag before anything reads it
    e.setMuted(true);
    assert.equal(store.get('nx_opt_muteAll'), 'true');
    e.setMuted(false);
    assert.equal(store.get('nx_opt_muteAll'), 'false');
    assert.equal(playing(), 'game');

    // Music slider to 0 and back up
    e.setVolumes(1, 0.4, 0, 1, 0.2);
    assert.equal(playing(), null);
    e.setVolumes(1, 0.4, 0.3, 1, 0.2);
    assert.equal(playing(), 'game', 'raising the music slider starts the music again');

    // A screen that stops its music on purpose (game over) keeps it stopped
    e.stopMusic();
    e.suspendForBackground();
    e.resumeFromBackground();
    await flush();
    assert.equal(playing(), null, 'stopMusic() is final until a screen asks again');

    // A new track always starts calm
    e.playMusic('game');
    e.setIntensity(4);
    e.stopMusic();
    e.playMusic('game');
    assert.equal((e as any).currentIntensityLevel, 0);
  } finally {
    e.stopMusic();
    delete (globalThis as any).window;
  }
});

test('Music: Home starts its music at once after a game; the game does not cancel it on background', () => {
  const menu = read('MainMenuUltra.tsx');
  assert.match(menu, /if \(audio\.isUnlocked\(\)\) \{[\s\S]{0,200}audio\.playMusic\('menu'\);/, 'Home plays at once when sound is allowed');
  const board = read('GameBoard.tsx');
  const lifecycle = board.slice(board.indexOf('const handleLifecycleBackground'), board.indexOf("window.addEventListener('popstate', handleAndroidBack)"));
  assert.ok(lifecycle.length > 0);
  assert.equal(lifecycle.includes('audio.stopMusic()'), false, 'going to the background must not forget the track');
  const app = read('App.tsx');
  assert.match(app, /pointerdown/, 'a tap brings the sound back if a phone never sends "focus"');
  assert.match(read('SettingsSystem.tsx'), /audio\.setMuted\(v\)/, 'the Settings mute switch saves before it unmutes');
});

test('Music: even layer levels, tamed square and sawtooth themes, gentle compressor', async () => {
  const { MUSIC_LAYER_LEVEL, MUSIC_THEME_TRIM, MUSIC_THEMES, waveLevel } = await import('../AudioEngine');
  assert.ok(waveLevel('square') <= 0.5 && waveLevel('sawtooth') <= 0.5, 'bright waveforms are turned down');
  assert.equal(waveLevel('sine'), 1);
  for (const theme of MUSIC_THEMES) {
    const trim = MUSIC_THEME_TRIM[theme];
    assert.ok(trim >= 0.5 && trim <= 1.5, `${theme} has a measured trim`);
  }
  // No layer may dominate the others the way the old kick (0.6) and square snare (0.3) did
  assert.ok(MUSIC_LAYER_LEVEL.kick <= MUSIC_LAYER_LEVEL.bass, 'kick no louder than the bass');
  assert.ok(MUSIC_LAYER_LEVEL.arpBed > 0, 'a calm game still has the part a phone speaker can play');
  const engine = read('AudioEngine.ts');
  assert.match(engine, /masterCompressor\.ratio\.value = 3;/);
  assert.match(engine, /masterCompressor\.threshold\.value = -14;/);
  assert.equal(/snareOsc\.type = 'square'/.test(engine), false, 'the buzzy square snare is gone');
});

test('Labels: "No fit" sits under the piece, so it never meets the rarity label or a BOMB / GOLD badge', () => {
  const board = read('GameBoard.tsx');
  const noFit = board.match(/data-testid="tray-no-fit" className="([^"]+)"/);
  assert.ok(noFit, 'the No fit caption exists');
  assert.match(noFit![1], /-bottom-2\.5/, 'No fit is anchored to the bottom edge');
  assert.doesNotMatch(noFit![1], /-top-/, 'and not to the top edge the rarity label uses');
  assert.match(noFit![1], /whitespace-nowrap/);
  // The slot itself is no longer dimmed (that faded the labels too); only the piece's cells are
  assert.doesNotMatch(board, /!isPlayable && "opacity-45 grayscale-\[35%\]",\n\s*\/\/ Rarity backdrop glow/);
  assert.match(board, /\/\/ Dim only the piece[^\n]*\n\s*!isPlayable && "opacity-45 grayscale-\[35%\]"/);
});

test('Labels: the Fast play / High pressure chip stays on one line at 360dp', () => {
  const hud = read('game/TopHud.tsx');
  const chip = hud.slice(hud.indexOf('data-testid="hud-bonus-chip"'), hud.indexOf('</AnimatePresence>', hud.indexOf('data-testid="hud-bonus-chip"')));
  assert.match(chip, /whitespace-nowrap/, 'never wraps');
  assert.match(chip, /max-\[400px\]:sr-only">\{gameMode === 'survival' \? 'High pressure ' : 'Fast play '\}<\/span>×1\.5/, 'the words stay for screen readers on narrow phones');
});

test('Store: only in the bottom bar, which carries the weekly "New stock" dot', () => {
  const home = read('MainMenuUltra.tsx');
  const quick = home.slice(home.lastIndexOf('<div', home.indexOf('data-quick-actions')), home.indexOf('INLINE SEASON PASS'));
  assert.ok(quick.length > 0, 'Quick actions found');
  assert.equal(/id: 'shop'/.test(quick), false, 'no Store tile in Quick actions');
  assert.match(quick, /grid-cols-3/, 'three tiles fill the row');
  const nav = home.slice(home.indexOf('BOTTOM NAVIGATION DOCK'), home.indexOf('GLOBAL FEATURE MODAL'));
  assert.match(nav, /\{ id: 'shop', icon: ShoppingCart, label: 'Store' \}/, 'the bottom bar still has the Store');
  assert.match(nav, /const showNewStock = tab\.id === 'shop' && weeklyNew;/);
  assert.match(nav, /data-store-new/, 'the dot is on the Store tab');
  assert.match(nav, /new stock this week/, 'and screen readers hear it');
  assert.equal((home.match(/data-store-new/g) || []).length, 1, 'one dot only');
});
