import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPuzzleDefinition, evaluatePlacementMove, evaluatePuzzleOutcome, canPlaceBlock,
  PUZZLE_COUNT, type BlockShape,
} from '../GameEngine';

/** Tries every order and every position of the tray pieces; returns a winning line or null. */
function solvePuzzle(stage: number, size: number): string[] | null {
  const def = createPuzzleDefinition(stage, size);
  const dfs = (grid: number[][], tray: (BlockShape | null)[], moves: number, lines: number, path: string[]): string[] | null => {
    for (let i = 0; i < tray.length; i++) {
      const piece = tray[i];
      if (!piece) continue;
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        if (!canPlaceBlock(grid, piece, r, c)) continue;
        const res = evaluatePlacementMove({
          grid, block: piece, row: r, col: c, gridSize: size, gameMode: 'puzzle', comboCount: 0,
          turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0, multiplier: { active: false, duration: 0 },
        });
        const nextTray = tray.map((b, j) => (j === i ? null : b));
        const nextLines = lines + res.linesCleared;
        const step = [...path, `piece ${i} at ${r},${c}`];
        const outcome = evaluatePuzzleOutcome(res.finalGrid, nextTray, moves - 1, nextLines, def.targetLines);
        if (outcome === 'solved') return step;
        if (outcome === 'in_progress') {
          const found = dfs(res.finalGrid, nextTray, moves - 1, nextLines, step);
          if (found) return found;
        }
      }
    }
    return null;
  };
  return dfs(def.initialGrid, def.tray, def.moveLimit, 0, []);
}

test('Puzzle Lab: every stage is solvable on every board size', () => {
  for (const size of [6, 8, 10]) {
    for (let stage = 1; stage <= PUZZLE_COUNT; stage++) {
      assert.ok(solvePuzzle(stage, size), `puzzle ${stage} on ${size}x${size} has no solution`);
    }
  }
});

test('Puzzle Lab: no line starts complete, and the stages are all different', () => {
  for (const size of [6, 8, 10]) {
    const layouts = new Set<string>();
    for (let stage = 1; stage <= PUZZLE_COUNT; stage++) {
      const def = createPuzzleDefinition(stage, size);
      const g = def.initialGrid;
      for (let i = 0; i < size; i++) {
        assert.ok(g[i].some(v => v === 0), `puzzle ${stage} row ${i} starts full`);
        assert.ok(g.some(row => row[i] === 0), `puzzle ${stage} column ${i} starts full`);
      }
      assert.equal(def.moveLimit, def.tray.length);
      layouts.add(JSON.stringify([g, def.tray.map(b => b.grid)]));
    }
    assert.equal(layouts.size, PUZZLE_COUNT, `${size}x${size}: some puzzles repeat`);
  }
});

test('Puzzle Lab: stages past the last one show the last puzzle', () => {
  assert.equal(createPuzzleDefinition(PUZZLE_COUNT + 5).stage, PUZZLE_COUNT);
});

test('Store packs never cost more than buying the same power-ups one by one', async () => {
  const { POWER_UP_PACKS } = await import('../storeCatalog');
  const { POWERUP_COIN_COST } = await import('../PowerUpsSystem');
  for (const pack of POWER_UP_PACKS) {
    for (const g of pack.grants) {
      if (g.kind !== 'powerup') continue;
      const single = POWERUP_COIN_COST[g.id];
      assert.ok(single, `${g.id} has no single price`);
      assert.ok(pack.price <= single * g.amount, `${pack.name}: ${pack.price} > ${single} × ${g.amount}`);
    }
  }
});

test('Power-ups are off in Daily, Hardcore and Puzzle lab', async () => {
  const { arePowerUpsAllowedInMode } = await import('../GameEngine');
  for (const m of ['daily', 'hardcore', 'puzzle']) assert.equal(arePowerUpsAllowedInMode(m), false, m);
  for (const m of ['classic', 'endless', 'zen', 'time_attack', 'survival', 'level', 'ghost', 'event', 'weekly', 'dna']) assert.equal(arePowerUpsAllowedInMode(m), true, m);
});

// Phase 2 (audit P1-7): a Daily tray that would leave no good move is now replaced, so a seeded
// tray can depend on the board. What stays fixed for everyone: momentum never changes a seeded
// deal, the same board and seed always give the same tray, and the shared piece stream moves on
// the same way whatever the board, so the next tray on an ordinary board is the same for all.
test('Seeded deals do not depend on momentum, and a replaced tray does not shift later trays', async () => {
  const E = await import('../GameEngine');
  const { setUsePRNG } = await import('../PRNG');
  const crowded = () => {
    const g = E.createEmptyGrid(8);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 8; c++) g[r][c] = 1;
    return g;
  };
  const key = (tray: any[]) => tray.map(b => JSON.stringify(b.grid) + b.type).join('|');
  const seq = (firstOnCrowded: boolean, momentum: number) => {
    setUsePRNG(true, 20261129);
    const out = [0, 1, 2, 3].map(i =>
      key(E.getRandomBlocks(3, i === 0 && firstOnCrowded ? crowded() : E.createEmptyGrid(8), false, momentum)));
    setUsePRNG(false);
    return out;
  };
  assert.deepEqual(seq(false, 100), seq(false, 0));
  assert.deepEqual(seq(true, 0), seq(true, 0));
  assert.deepEqual(seq(true, 0).slice(1), seq(false, 0).slice(1));
});

test('Scoring matches How to play: 10 / 25 / 40 per clear, 1 per square, +5 per combo step, +200 board clear', async () => {
  const E = await import('../GameEngine');
  const score = (lines: number, combo = 0, stray = true) => {
    const g = E.createEmptyGrid(8);
    for (let r = 0; r < lines; r++) for (let c = 1; c < 8; c++) g[r][c] = 1;
    if (stray) g[7][7] = 1;
    const block = { id: 'b', grid: Array.from({ length: lines }, () => [1]), color: 1, rarity: 'common', type: 'standard' } as any;
    return E.evaluatePlacementMove({ grid: g, block, row: 0, col: 0, gridSize: 8, gameMode: 'classic', comboCount: combo, turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0, multiplier: { active: false, duration: 0 } }).pointsEarned;
  };
  assert.equal(score(1), 10 + 1);
  assert.equal(score(2), 25 + 2);
  assert.equal(score(3), 40 + 3);
  assert.equal(score(1, 1), 10 + 5 + 1);
  assert.equal(score(1, 0, false), 10 + 1 + 200);
});

test('Power-ups do what the Power-ups screen says', async () => {
  const E = await import('../GameEngine');
  const base = { score: 0, comboCount: 0, momentum: 0, pressure: 40, multiplier: { active: false, duration: 0 }, freezeTimeRemaining: 0, gameMode: 'classic' };
  const g = E.createEmptyGrid(8);
  for (let c = 0; c < 8; c++) g[3][c] = 1;
  for (let r = 0; r < 8; r++) g[r][5] = 1;
  const small = { id: 's', grid: [[1]], color: 1, rarity: 'common', type: 'standard' } as any;
  const mid = { id: 'm', grid: [[1, 1]], color: 1, rarity: 'common', type: 'standard' } as any;
  const big = { id: 'b', grid: [[1, 1, 1], [1, 1, 1]], color: 1, rarity: 'common', type: 'standard' } as any;
  const tray = [mid, big, small];
  const run = (id: string, extra: any = {}) => E.executePowerUpAction({ ...base, powerUpId: id, grid: g, tray, ...extra });
  // Line blaster: the row AND the column through the tapped square
  const lb = run('line_blaster', { targetRow: 3, targetCol: 5 });
  assert.ok(lb.grid[3].every(v => v === 0) && lb.grid.every(r => r[5] === 0));
  // Hammer: one block, +50
  const hm = run('hammer', { targetRow: 0, targetCol: 5 });
  assert.equal(hm.grid.flat().filter(Boolean).length, g.flat().filter(Boolean).length - 1);
  assert.equal(hm.scoreDelta, 5);
  // Bomb: 3x3 around the square
  const bm = run('grid_bomb', { targetRow: 3, targetCol: 5 });
  for (let r = 2; r <= 4; r++) for (let c = 4; c <= 6; c++) assert.equal(bm.grid[r][c], 0);
  // Shuffle: 3 new pieces
  assert.equal(run('shuffle').tray.filter(Boolean).length, 3);
  // Freeze: 15 seconds, pressure -20%
  const fr = run('freeze'); assert.equal(fr.freezeTimeRemaining, 15); assert.equal(fr.pressure, 20);
  // Single block: replaces the biggest piece with a 1x1
  const wd = run('wild'); assert.deepEqual(wd.tray[1]!.grid, [[1]]); assert.deepEqual(wd.tray[0]!.grid, [[1, 1]]);
  // Clone: copies the smallest piece over the biggest one
  const cl = run('clone'); assert.deepEqual(cl.tray[1]!.grid, [[1]]); assert.deepEqual(cl.tray[2]!.grid, [[1]]);
  // Magnet: blocks fall to the bottom
  const mg = run('magnet'); assert.ok(mg.valid);
  // Combo boost: x2 for 3 moves and combo +2
  const cb = run('combo_boost'); assert.deepEqual(cb.multiplier, { active: true, duration: 3 }); assert.equal(cb.comboCount, 2);
  // Board wipe: empty board, +300
  const rr = run('reality_reset'); assert.ok(rr.grid.flat().every(v => v === 0)); assert.equal(rr.scoreDelta, 30);
  // Special tray: bomb, gold and x2
  assert.deepEqual(run('dna_surge').tray.map(b => b!.type), ['bomb', 'gold', 'multiplier']);
  // Gold rain: 120 coins
  assert.equal(run('golden_rain').coinsDelta, 120);
});

test('Backup and restore: round trip, rejects other files, keeps only progress keys', async () => {
  const { buildBackup, parseBackup, applyBackup } = await import('../backupRestore');
  const mk = () => { const m = new Map<string, string>(); return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, String(v)); }, removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear(), m } as any; };
  const a = mk();
  a.setItem('nx_coins', '1234'); a.setItem('savedSession_classic_8', '{"score":5}'); a.setItem('other_app', 'x');
  const file = JSON.stringify(buildBackup(a, new Date('2026-12-01T10:00:00Z')));
  const parsed = parseBackup(file);
  assert.equal(parsed.ok, true);
  const b = mk();
  b.setItem('nx_coins', '1'); b.setItem('nx_gems', '99'); b.setItem('keep_me', 'y');
  assert.equal(applyBackup(b, (parsed as any).backup), true);
  assert.equal(b.getItem('nx_coins'), '1234');
  assert.equal(b.getItem('nx_gems'), null, 'progress not in the backup is cleared');
  assert.equal(b.getItem('savedSession_classic_8'), '{"score":5}');
  assert.equal(b.getItem('keep_me'), 'y', 'non-game keys are untouched');
  assert.equal(b.getItem('other_app'), null, 'only progress keys are restored');
  assert.equal(parseBackup('not json').ok, false);
  assert.equal(parseBackup(JSON.stringify({ app: 'other', data: { nx_coins: '5' } })).ok, false);
  assert.equal(parseBackup(JSON.stringify({ app: 'block-forge', data: { evil: 'x' } })).ok, false);
});

test('Ads are prepared but off: no reserved space, no rewarded offer, no network code', async () => {
  const ads = await import('../ads');
  const fs = await import('node:fs');
  assert.equal(ads.ADS_ENABLED, false, 'ADS_ENABLED stays false until ads are approved');
  assert.equal(ads.shouldReserveBanner('menu-banner'), false);
  assert.equal(ads.shouldReserveBanner('gameover-banner'), false);
  assert.deepEqual([...ads.BANNER_PLACEMENTS], ['menu-banner', 'gameover-banner'], 'banners only on the menu and game over, never during play');
  assert.equal(ads.canOfferRewarded(), false);
  assert.equal(await ads.showRewarded('continue'), false);
  await ads.noteGameFinished();
  const src = fs.readFileSync('src/ads.ts', 'utf8');
  for (const bad of ['fetch(', 'XMLHttpRequest', '<script', 'import(']) assert.equal(src.includes(bad), false, `ads.ts must not contain ${bad}`);
});

test('New themes: Night board has dark empty squares, Soft raised uses the raised style', async () => {
  const { ALL_THEMES } = await import('../ThemesSystem');
  const night = ALL_THEMES.find(t => t.id === 'theme_night')!;
  const raised = ALL_THEMES.find(t => t.id === 'theme_raised')!;
  assert.ok(night && raised);
  assert.ok(night.cellWell, 'dark board needs dark empty squares');
  assert.ok(raised.blockColors.every(c => c.includes('block-raised')));
  assert.equal(night.isOwned && raised.isOwned, true, 'both are free');
});

test('LevelPlay ads are prepared but left out of builds: switch off, no keys, no AdMob', async () => {
  const fs = await import('node:fs');
  const ads = await import('../ads');
  assert.equal(ads.LEVELPLAY.testSuite, true);
  assert.equal(ads.LEVELPLAY.appKeyAndroid, '', 'app key is filled in only when ads are approved');
  assert.match(fs.readFileSync('android/gradle.properties', 'utf8'), /^bfAds=false$/m);
  const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(gradle.includes("implementation 'com.unity3d.ads-mediation:mediation-sdk:"), 'LevelPlay SDK');
  assert.ok(gradle.includes("implementation 'com.unity3d.ads-mediation:unityads-adapter:"), 'Unity Ads through LevelPlay');
  assert.ok(gradle.includes('if (adsEnabled) {'), 'ad SDKs only with the switch');
  assert.ok(gradle.includes("if (adsEnabled) java.srcDirs += 'src/levelplay/java'"), 'plugin source only with the switch');
  assert.ok(!/admob|play-services-ads|googlemobileads/i.test(gradle), 'no Google ad network in the build');
  assert.ok(!gradle.includes("'com.unity3d.ads:unity-ads:"), 'no direct Unity Ads integration');
  assert.ok(!fs.existsSync('android/app/src/main/java/com/numanx/blockforge/LevelPlayAdsPlugin.java'), 'plugin must not sit in the default source set');
  assert.ok(fs.existsSync('android/app/src/levelplay/java/com/numanx/blockforge/LevelPlayAdsPlugin.java'));
  const main = fs.readFileSync('android/app/src/main/java/com/numanx/blockforge/MainActivity.java', 'utf8');
  assert.ok(main.includes('Class.forName("com.numanx.blockforge.LevelPlayAdsPlugin")'), 'registered by name so builds without ads compile');
  assert.ok(!/import com\.unity3d|import com\.ironsource/.test(main), 'MainActivity must not import an ad SDK');
});

test('Ad consent: not asked while ads are off, stored per version, no answer means no ads start', async () => {
  const c = await import('../adConsent');
  const ads = await import('../ads');
  const m = new Map<string, string>();
  const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } as any;
  assert.equal(c.getAdConsent(st), null);
  let heard: string | null = null;
  const off = c.onAdConsentChange(v => { heard = v; });
  c.setAdConsent(false, st, new Date('2026-12-03T10:00:00Z'));
  assert.equal(c.getAdConsent(st), 'no');
  assert.equal(heard, 'no');
  c.setAdConsent(true, st);
  assert.equal(c.getAdConsent(st), 'yes');
  off();
  st.setItem(c.CONSENT_VERSION_KEY, '0');
  assert.equal(c.getAdConsent(st), null, 'a new consent version asks again');
  assert.equal(ads.shouldAskAdConsent(), false, 'never asked while ADS_ENABLED is false');
  const fs = await import('node:fs');
  const src = fs.readFileSync('src/ads.ts', 'utf8');
  assert.ok(src.includes('if (getAdConsent() === null) return undefined;'), 'LevelPlay never starts before the question is answered');
  const prompt = fs.readFileSync('src/game/AdConsentPrompt.tsx', 'utf8');
  const btn = (label: string) => { const i = prompt.indexOf(label); return prompt.slice(prompt.lastIndexOf('className=', i), i); };
  assert.equal(btn('No, thanks'), btn('Yes, personalise'), 'both answers look the same');
});

test('Privacy policy matches the build: no ads now, an ads version ready to swap in', async () => {
  const fs = await import('node:fs');
  const ads = await import('../ads');
  const live = fs.readFileSync('public/privacy.html', 'utf8');
  const withAds = fs.readFileSync('docs/privacy-with-ads.html', 'utf8');
  if (!ads.ADS_ENABLED) {
    assert.ok(live.includes('no ads'), 'while ads are off the live policy says there are no ads');
    assert.ok(!live.includes('Unity'), 'live policy must not describe ad partners that are not in the app');
  } else {
    assert.ok(live.includes('Unity LevelPlay'), 'with ads on, the live policy must be the ads version');
  }
  assert.ok(!live.includes('Rivals in Ranks'), 'Ranks no longer shows rivals');
  for (const must of ['Unity LevelPlay', 'Unity Ads', 'advertising ID', 'Settings → Progress and privacy → Personalised ads', 'https://unity.com/legal/game-player-and-app-user-privacy-policy', 'If you say no']) {
    assert.ok(withAds.includes(must), `ads policy must mention: ${must}`);
  }
  assert.ok(fs.existsSync('store-assets/data-safety-with-ads.md'));
});

test('Announcer: every spoken game line has a recording slot, missing clips fall back to the device voice', async () => {
  const fs = await import('node:fs');
  const v = await import('../voiceClips');
  const ids = v.VOICE_LINES.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length, 'line ids are unique');
  for (const id of ids) assert.match(id, /^[a-z]+(-[a-z]+)*$/, `file-friendly id: ${id}`);
  // Every fixed line the game says must have a slot, so a full set of clips covers all of them.
  const board = fs.readFileSync('src/GameBoard.tsx', 'utf8');
  const engine = fs.readFileSync('src/AudioEngine.ts', 'utf8');
  const spoken = [...board.matchAll(/voiceMsg = "([^"]+)"/g), ...engine.matchAll(/this\.announce\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(spoken.length >= 15);
  for (const text of spoken) assert.ok(v.voiceLineIdsFor(text), `no recording slot for "${text}"`);
  assert.deepEqual(v.voiceLineIdsFor('Great! Nice comeback!'), ['great', 'nice-comeback'], 'two-part lines play two clips');
  assert.equal(v.voiceLineIdsFor('Classic tab'), null, 'menu tab names stay with the device voice');
  const urls = { great: '/a/great.mp3', 'nice-comeback': '/a/nc.mp3' };
  assert.deepEqual(v.voiceClipUrlsFor('Great! Nice comeback!', urls), ['/a/great.mp3', '/a/nc.mp3']);
  assert.equal(v.voiceClipUrlsFor('Excellent!', urls), null, 'no clip means device voice');
  assert.equal(v.voiceClipUrlsFor('Excellent! Nice comeback!', urls), null, 'never half clip, half device voice');
  // The recording list in the docs matches the code.
  const doc = fs.readFileSync('docs/VOICE-LINES.md', 'utf8');
  for (const id of ids) assert.ok(doc.includes(`${id}.`), `docs/VOICE-LINES.md lists ${id}`);
  const script = fs.readFileSync('scripts/prepare-voice.sh', 'utf8');
  for (const id of ids) assert.ok(new RegExp(`\\b${id}\\b`).test(script), `prepare-voice.sh knows ${id}`);
});
