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

test('Puzzle lab: 100 puzzles in five tiers, and saved progress goes past puzzle 10', async () => {
  const { PUZZLE_COUNT, PUZZLE_TIERS, getPuzzleTier, createPuzzleDefinition } = await import('../GameEngine');
  const eco = await import('../EconomyManager');
  assert.equal(PUZZLE_COUNT, 100);
  let next = 1;
  for (const t of PUZZLE_TIERS) {
    assert.equal(t.first, next, `${t.name} starts right after the tier before it`);
    assert.equal(t.last - t.first + 1, t.first <= 30 ? 10 : 35, `${t.name} has ${t.first <= 30 ? 10 : 35} puzzles`);
    next = t.last + 1;
  }
  assert.equal(next - 1, PUZZLE_COUNT, 'the tiers cover every puzzle');
  assert.deepEqual([1, 10, 11, 20, 21, 30, 31, 65, 66, 100].map(s => getPuzzleTier(s).name),
    ['Starter', 'Starter', 'Tricky', 'Tricky', 'Expert', 'Expert', 'Master', 'Master', 'Genius', 'Genius']);
  for (const size of [6, 8, 10]) {
    const names = new Set<string>();
    for (let s = 1; s <= PUZZLE_COUNT; s++) {
      const def = createPuzzleDefinition(s, size);
      if (s <= 30) names.add(def.name);
      else assert.equal(def.name, getPuzzleTier(s).name, 'generated puzzles go by their tier, not a made-up name');
      assert.equal(def.tray.length, 3, `puzzle ${s} gives 3 pieces, as the screen says`);
    }
    assert.equal(names.size, 30, 'every hand-made puzzle has its own name');
  }

  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => store.clear(),
    key: () => null,
    get length() { return store.size; },
  } as unknown as Storage;
  for (let s = 1; s <= 10; s++) eco.completePuzzleStage(s, 120, storage);
  assert.equal(eco.getPuzzleStage(storage), 11, 'solving puzzle 10 opens puzzle 11');
  assert.equal(eco.isPuzzleStageCompleted(10, storage), true);
  assert.equal(eco.setPuzzleStage(25, storage), 25, 'a later puzzle can be selected');
  assert.equal(eco.getPuzzleStage(storage), 25, 'and it is remembered');
  assert.equal(eco.setPuzzleStage(999, storage), PUZZLE_COUNT, 'nothing past the last puzzle');
  const last = eco.completePuzzleStage(PUZZLE_COUNT, 120, storage);
  assert.equal(last.firstSolve, true);
  assert.equal(last.nextStage, PUZZLE_COUNT, 'the last puzzle opens nothing new');

  const modes = read('GameModesSystem.tsx');
  assert.doesNotMatch(modes, /'10 hand-made|"10 puzzles"|10 puzzles,|After puzzle 10/, 'no copy still says 10');
  assert.match(modes, /PUZZLE_TIERS\.map\(tier =>/, 'the picker is grouped by tier');
  assert.equal(read('EconomyManager.ts').includes('Math.min(10, '), false, 'progress is not capped at 10');
});

test('Campaign obstacles: real objects on an empty square, never a block tile', () => {
  // Changed in the polish round (design A): a boulder, an ice cube, a crate, a bomb and a vine
  const board = read('GameBoard.tsx');
  assert.match(board, /: isObstacleSquare\(value\)\s*\? cn\(activeTheme\.cellWell \?\? "cell-well border-line", "nx-obj-cell"\)/, 'the square stays empty under the object');
  assert.doesNotMatch(board, /nx-stone nx-light-scope block-tactile/, 'no block bevel on an obstacle');
  assert.match(board, /<ObstacleObject kind=\{obstacleLookOf\(value\)!\}/);
  const art = read('game/ObstacleArt.tsx');
  for (const k of ['stone', 'crate', 'bomb', 'vine']) assert.match(art, new RegExp(`kind === '${k}' &&`), `${k} has its own drawing`);
  assert.match(art, /kind === 'ice' \|\| kind === 'cracked-ice'/);
  assert.doesNotMatch(art, /#[0-9a-f]{3,8}\b/i, 'colours come from tokens');
  const css = fs.readFileSync(path.join(process.cwd(), 'src', 'index.css'), 'utf8');
  for (const cls of ['.nx-stone', '.nx-shard-ice']) {
    const start = css.indexOf(`\n${cls} {`);
    assert.ok(start > 0, `${cls} is defined`);
    const rule = css.slice(start, css.indexOf('\n}', start));
    assert.match(rule, /color-mix\(in srgb, var\(--color-/, `${cls} is mixed from palette tokens`);
    assert.doesNotMatch(rule, /#[0-9a-f]{3,8}\b/i, `${cls} has no hard-coded colour`);
  }
  const map = read('game/CampaignMap.tsx');
  assert.match(map, /<ObstacleObject kind=\{obstacleLookOf\(v\)!\}/, 'the map picture matches the board');
});

test('Campaign obstacles: broken ice stays as cracked ice, and breaking throws chips and shards', async () => {
  const E = await import('../GameEngine');
  const g = E.createEmptyGrid(6);
  for (let c = 0; c < 6; c++) g[0][c] = 1;
  g[0][1] = E.ICE_CELL_VALUE;
  g[0][3] = E.STONE_CELL_VALUE;
  const once = E.checkLines(g).grid;
  assert.equal(once[0][1], E.CRACKED_ICE_CELL_VALUE, 'ice cracks on its first clear');
  assert.equal(once[0][3], 0, 'stone goes with one clear');
  assert.equal(E.countObstacles(once), 0, 'cracked ice counts as broken for the goal, as it did before');
  assert.deepEqual(E.findBrokenObstacles(g, once), [{ r: 0, c: 1, kind: 'ice' }, { r: 0, c: 3, kind: 'stone' }]);

  for (let c = 0; c < 6; c++) if (c !== 1) once[0][c] = 2;
  const twice = E.checkLines(once).grid;
  assert.equal(twice[0][1], 0, 'cracked ice goes on the next clear, like any block');
  assert.deepEqual(E.findBrokenObstacles(once, twice), [{ r: 0, c: 1, kind: 'cracked-ice' }], 'cracked ice going has its own shatter');

  const cross = E.createEmptyGrid(6);
  for (let i = 0; i < 6; i++) { cross[2][i] = 1; cross[i][2] = 1; }
  cross[2][2] = E.ICE_CELL_VALUE;
  assert.equal(E.checkLines(cross).grid[2][2], 0, 'a row and a column through the same ice still shatter it');

  // The placement result is unchanged: cracking ice is what counts and scores
  const move = E.createEmptyGrid(6);
  for (let c = 0; c < 5; c++) move[5][c] = 1;
  move[5][0] = E.ICE_CELL_VALUE;
  const res = E.evaluatePlacementMove({
    grid: move, block: { id: 'x', grid: [[1]], color: 1, rarity: 'common', type: 'standard' }, row: 5, col: 5,
    gridSize: 6, gameMode: 'level', comboCount: 0, turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0,
    multiplier: { active: false, duration: 0 },
  });
  assert.equal(res.obstaclesCleared, 1);
  assert.equal(res.finalGrid[5][0], E.CRACKED_ICE_CELL_VALUE);

  const saved = [[E.CRACKED_ICE_CELL_VALUE, 0], [0, E.ICE_CELL_VALUE]];
  assert.deepEqual(E.sanitizeSessionGrid(saved, 2, 'level'), saved, 'a saved Campaign game keeps its cracked ice');
  assert.deepEqual(E.sanitizeSessionGrid(saved, 2, 'classic'), [[0, 0], [0, 0]], 'and no other mode gets it');

  const board = read('GameBoard.tsx');
  assert.match(board, /data-obstacle=\{obstacleLookOf\(value\)\}/);
  assert.match(read('game/ObstacleArt.tsx'), /if \(value === CRACKED_ICE_CELL_VALUE\) return 'cracked-ice';/, 'cracked ice has its own, paler drawing');
  assert.match(board, /', cracked ice \(broken, clears like a block\)'/, 'screen readers hear it is already broken');
  assert.match(board, /burstObstacles\(grid, clearedGrid, /, 'a drop breaks obstacles with the effect');
  assert.equal((board.match(/burstObstacles\(grid, res\.grid\)/g) || []).length, 2, 'and so do both power-up paths');
  assert.match(board, /const motionOff = settings\.reduceMotion \|\| settings\.batterySaver;[\s\S]{0,1500}if \(motionOff\) return broken;/, 'no flying pieces with Reduce motion or battery saver');
  assert.match(board, /obstacle\$\{scored\.length > 1 \? 's' : ''\} broken/);
  const css = fs.readFileSync(path.join(process.cwd(), 'src', 'index.css'), 'utf8');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\n  \.nx-shard \{ display: none; \}/, 'nor with the system setting');
  assert.match(read('GameModesSystem.tsx'), /Ice cracks on the first clear \(that counts as broken\) and goes on the second/);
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
