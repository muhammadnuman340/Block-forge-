// Polish round (1.3.0): docs/PLAN-POLISH.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (f: string) => readFileSync(join(process.cwd(), 'src', f), 'utf8');

const memStore = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  } as Storage;
};

test('Smaller numbers: points are a tenth of before', async () => {
  const E = await import('../GameEngine');
  assert.equal(E.POINT_SCALE, 10);
  assert.equal(E.scalePoints(1000), 100);
  assert.equal(E.scalePoints(125), 13);
  assert.equal(E.CLASSIC_MILESTONE, 500);
  const T = await import('../game/GameTypes');
  const at = (name: string) => T.RANK_TIERS.find((t) => t.name === name)?.minScore;
  assert.equal(at('Silver'), 1000);
  assert.equal(at('Legend'), 50000);
});

test('Smaller numbers: saved scores are divided by 10 once, and only once', async () => {
  const econ = await import('../EconomyManager');
  const s = memStore();
  s.setItem('bestScore_8', '12345');
  s.setItem('nx_best_score', '8000');
  s.setItem('nx_best_blitz_8', '4200');
  s.setItem('nx_daily_played_20261210', '9990');
  s.setItem('nx_recent_games', JSON.stringify([{ score: 5000, mode: 'classic' }, { score: 0 }]));
  s.setItem('savedSession_classic_8', JSON.stringify({ score: 2350, grid: [[0]] }));
  s.setItem('nx_coins', '700');
  assert.equal(econ.migratePointScale(s), true);
  assert.equal(s.getItem('bestScore_8'), '1235');
  assert.equal(s.getItem('nx_best_score'), '800');
  assert.equal(s.getItem('nx_best_blitz_8'), '420');
  assert.equal(s.getItem('nx_daily_played_20261210'), '999');
  assert.deepEqual(JSON.parse(s.getItem('nx_recent_games')!), [{ score: 500, mode: 'classic' }, { score: 0 }]);
  assert.deepEqual(JSON.parse(s.getItem('savedSession_classic_8')!), { score: 235, grid: [[0]] });
  assert.equal(s.getItem('nx_coins'), '700', 'coins are not scores');
  // A second run changes nothing
  assert.equal(econ.migratePointScale(s), false);
  assert.equal(s.getItem('bestScore_8'), '1235');
  // A new player gets the flag without anything to convert
  const fresh = memStore();
  assert.equal(econ.migratePointScale(fresh), true);
  assert.equal(fresh.getItem(econ.POINT_SCALE_KEY), '10');
});

test('Smaller numbers: texts match the new values', () => {
  assert.match(read('game/HowToPlay.tsx'), /One line scores 10, two 25, three 40/);
  assert.match(read('GameBoard.tsx'), /Needs 100 points/);
  assert.match(read('GameModesSystem.tsx'), /each one is worth 12 points/);
});

test('Old best scores show in Classic, not 0', async () => {
  const econ = await import('../EconomyManager');
  const s = memStore();
  s.setItem('bestScore_8', '1234');
  assert.equal(econ.getModeBestScore('classic', 8, s), 1234);
  assert.equal(econ.updateModeBestScore('zen', 8, 3000, s), true);
  assert.equal(econ.getModeBestScore('classic', 8, s), 1234, 'a Zen run does not change the Classic best');
});

test('Coloured popups: each kind of popup has its own colour', async () => {
  const { popupLineTone, obstacleTone, HERO_TONE } = await import('../game/popupTone');
  assert.equal(popupLineTone('Clear'), 'text-sky-ink');
  assert.equal(popupLineTone('Double clear'), 'text-mint-ink');
  assert.equal(popupLineTone('Triple clear'), 'text-violet-ink');
  assert.equal(popupLineTone('Mega clear'), 'text-coral-ink');
  assert.equal(popupLineTone('Cross double clear'), 'text-tangerine-ink');
  assert.equal(popupLineTone('Combo 3'), 'text-violet-ink');
  assert.equal(popupLineTone('Combo 3, double clear'), 'text-violet-ink');
  assert.equal(popupLineTone('Board clear'), HERO_TONE, 'yellow only for the hero moment');
  assert.equal(popupLineTone('+15 coins'), 'text-tangerine-ink');
  assert.equal(popupLineTone('+2 seconds'), 'text-sky-ink');
  assert.equal(popupLineTone('+5'), 'text-sky-ink', 'points take the colour of their size');
  assert.equal(popupLineTone('+13'), 'text-mint-ink');
  assert.equal(popupLineTone('+48'), 'text-violet-ink');
  assert.equal(popupLineTone('+200'), 'text-coral-ink');
  assert.equal(popupLineTone('New best score'), 'text-tangerine-ink');
  assert.equal(popupLineTone('Milestone'), 'text-ink');
  assert.equal(popupLineTone('Needs 100 points', 'text-danger font-bold'), 'text-danger', 'errors stay red');
  assert.equal(obstacleTone('stone'), 'text-ink-muted');
  assert.equal(obstacleTone('ice'), 'text-sky-ink');
  assert.equal(obstacleTone('crate'), 'text-tangerine-ink');
  // Only token colours
  const src = read('game/popupTone.ts');
  assert.doesNotMatch(src, /#[0-9a-f]{3,8}\b/i);
  const used = new Set([...src.matchAll(/text-([a-z-]+)/g)].map(m => m[1]));
  const css = read('index.css');
  for (const name of used) assert.match(css, new RegExp(`--color-${name}:`), `token for text-${name}`);
});

test('Coloured popups: wired into the popup layer, obstacle points and clear popups', () => {
  const vfx = read('game/GameVfx.tsx');
  assert.match(vfx, /popupLineTone\(line, t\.color\)/);
  const board = read('GameBoard.tsx');
  assert.match(board, /obstacleTone\(p\.kind\)/);
  assert.match(board, /const msg = `\$\{headline\}\\n\$\{POPUP_POINTS_TOKEN\}/, 'a clear shows its points too');
  assert.match(board, /popText\.replace\(POPUP_POINTS_TOKEN, `\+\$\{totalMovePoints\}`\)/, 'the points shown include the Power meter boost');
  assert.match(read('index.css'), /\.nx-callout-hero \{/);
});

test('Milestone waits for the move\'s own popups and is not repeated after a resume', () => {
  const board = read('GameBoard.tsx');
  assert.match(board, /showing\.some\(t => t\.poster\) \? MILESTONE_AFTER_POSTER_MS : showing\.length > 0 \? MILESTONE_AFTER_POPUP_MS : 0/);
  assert.match(board, /if \(prev === 0\) \{ milestoneRef\.current = reached; return; \}/);
  assert.match(board, /const MILESTONE_AFTER_POSTER_MS = 1400;/);
});

test('Obstacles are real objects drawn from tokens, the same on the board, goal line, map and card', () => {
  const art = read('game/ObstacleArt.tsx');
  assert.match(art, /export const ObstacleObject/);
  assert.doesNotMatch(art, /#[0-9a-f]{3,8}\b/i);
  const css = read('index.css');
  const used = new Set([...art.matchAll(/V\('([a-z-]+)'\)/g)].map(m => m[1]));
  assert.ok(used.size >= 15);
  for (const name of used) assert.match(css, new RegExp(`--color-${name}:`), `token --color-${name}`);
  // The --color-ob-* tokens sit in a plain :root block, so the page has them although no class uses them
  const root = css.slice(css.indexOf('\n:root {'), css.indexOf('\n}', css.indexOf('\n:root {')));
  assert.match(root, /--color-ob-stone:/);
  assert.match(read('game/CampaignMap.tsx'), /<ObstacleObject/);
  assert.match(art, /size === 'lg'[\s\S]{0,200}<ObstacleObject kind=\{kind\} timer=\{timer\}/);
  // A hot bomb glows; spark and glow stop with Reduce motion
  assert.match(art, /const hot = kind === 'bomb' && timer > 0 && timer <= 3/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{\n  :is\(\.nx-fuse-spark, \.nx-bomb-glow\) \{ animation: none; \}/);
});

test('Game modes is a screen of its own, with a back arrow, and the bottom bar stays', () => {
  const fm = read('FeatureModals.tsx');
  assert.match(fm, /if \(type === 'modes' \|\| mapWorld\) \{/);
  assert.match(fm, /data-modes-screen[\s\S]{0,120}className="absolute inset-0 z-40/, 'below the menu bottom bar (z-50)');
  assert.match(fm, /<GameModesSystem onPlayGame=\{onPlayGame\} onClose=\{onClose\} mapWorld=\{mapWorld\} \/>/);
  const gm = read('GameModesSystem.tsx');
  assert.match(gm, /aria-label="Back"/);
  assert.match(gm, /<h1 className="[^"]*">Game modes<\/h1>/);
  assert.match(read('MainMenuUltra.tsx'), /className="fixed left-1\/2 -translate-x-1\/2 z-50/);
  // Android back closes it (history entry from openModal)
  // Android back arrives as 'popstate' (nativeBack.ts); the Cordova 'backbutton' listener never fired
  assert.match(read('MainMenuUltra.tsx'), /window\.addEventListener\('popstate', handleModalBack\)/);
  assert.match(gm, /pb-\[calc\(6rem\+env\(safe-area-inset-bottom\)\)\]/);
});

test('Map replay: only a cleared stage can be replayed, once, and it comes before the game\'s pick', async () => {
  const { requestCampaignReplay, peekCampaignReplay, takeCampaignReplay, nextCampaignStageToPlay, CAMPAIGN_REPLAY_KEY } = await import('../levelPicker.ts');
  const { completeCampaignStage } = await import('../EconomyManager.ts');
  const s = memStore();
  for (let st = 1; st <= 4; st++) completeCampaignStage(st, 0, s);
  assert.equal(nextCampaignStageToPlay(8, s).stage, 5);
  assert.equal(requestCampaignReplay(9, s), false, 'a stage not cleared yet cannot be replayed');
  assert.equal(requestCampaignReplay(0, s), false);
  assert.equal(s.getItem(CAMPAIGN_REPLAY_KEY), null);
  assert.equal(requestCampaignReplay(3, s), true);
  assert.equal(peekCampaignReplay(s), 3);
  assert.deepEqual(nextCampaignStageToPlay(8, s), { stage: 3, easier: false, resumed: false });
  assert.equal(takeCampaignReplay(s), 3);
  assert.equal(takeCampaignReplay(s), null, 'the replay is used once');
  assert.equal(nextCampaignStageToPlay(8, s).stage, 5, 'then the game picks again');
  s.setItem(CAMPAIGN_REPLAY_KEY, '200');
  assert.equal(peekCampaignReplay(s), null, 'a stale or edited value is ignored');
});

test('Campaign map is a full screen: worlds, a winding path, a play bar and a stage card with replay', () => {
  const map = read('game/CampaignMap.tsx');
  for (const hook of ['data-campaign-map', 'data-world-twists', 'data-campaign-play-bar', 'data-replay-stage', 'data-map-scroll', 'aria-label="Previous world"', 'aria-label="Next world"']) {
    assert.ok(map.includes(hook), `map has ${hook}`);
  }
  assert.match(map, /requestCampaignReplay\(stage\)/);
  assert.doesNotMatch(map, /hover:bg-accent/, 'yellow is not a hover colour');
  const modes = read('GameModesSystem.tsx');
  assert.match(modes, /detailMode\?\.id === 'level'[\s\S]{0,80}<CampaignMap/);
  const board = read('GameBoard.tsx');
  assert.match(board, /takeCampaignReplay\(\)/);
  assert.match(board, /Replay: stage/);
  const css = read('index.css');
  assert.match(css, /--color-world-1:/);
  assert.match(css, /html\[data-ui="night"\][^{]*\{[^}]*--color-world-1:/);
});

test('Score counts up in the colour of the gain, and Best turns tangerine once beaten', async () => {
  const { gainTone, NEW_BEST_TONE } = await import('../game/popupTone');
  assert.equal(gainTone(0), 'text-ink');
  assert.equal(gainTone(4), 'text-sky-ink');
  assert.equal(gainTone(20), 'text-mint-ink');
  assert.equal(gainTone(50), 'text-violet-ink');
  assert.equal(gainTone(200), 'text-coral-ink');
  assert.equal(NEW_BEST_TONE, 'text-tangerine-ink');
  const vfx = read('game/GameVfx.tsx');
  assert.match(vfx, /1 - Math\.pow\(1 - progress, 3\)/, 'ease-out cubic, like the design system count-up');
  assert.match(vfx, /data-counting/);
  assert.match(vfx, /<PopupLine line=\{line\} \/>/, 'popup numbers count up too');
  const hud = read('game/TopHud.tsx');
  assert.match(hud, /<AnimatedCounter value=\{score\} toneFor=\{gainTone\} \/>/);
  assert.match(hud, /stats\.isNewBest \? 'New best' : 'Best'/);
  assert.doesNotMatch(hud, /key=\{gameMode === 'zen' \? 'zen' : score\}/, 'the score is not remounted on every change, so it can count');
});

test('Natural obstacles: shaded from tokens, soft shadow, outlined in their own darker shade', () => {
  const art = read('game/ObstacleArt.tsx');
  assert.doesNotMatch(art, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(art, /accent-ink/, 'no black sticker outline any more');
  for (const t of ['ob-moss', 'ob-shadow', 'ob-wood-light', 'ob-grain', 'ob-metal', 'ob-rope', 'ob-leaf-dark', 'ob-bomb-hi']) {
    assert.match(art, new RegExp(`V\\('${t}'\\)`), `${t} is used`);
  }
  assert.match(art, /radialGradient/, 'the boulder and bomb are lit, not flat');
  const css = read('index.css');
  const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
  for (const t of ['ob-moss', 'ob-shadow', 'ob-wood-light', 'ob-metal', 'ob-berry-dark']) assert.match(root, new RegExp(`--color-${t}:`));
});

test('Natural map: each world has a land with its own ground, road and scenery', async () => {
  const { landOfWorld, landTintIndex } = await import('../game/MapScenery');
  assert.equal(landOfWorld(1), 'grass');
  assert.equal(landOfWorld(6), 'snow');
  assert.equal(landOfWorld(7), 'sand');
  assert.equal(landOfWorld(8), 'water');
  assert.equal(landOfWorld(9), 'fire');
  assert.equal(landOfWorld(19), 'sky');
  for (let w = 1; w <= 40; w++) assert.ok(landTintIndex(w) >= 1 && landTintIndex(w) <= 8, `world ${w} has a ground colour`);
  const scen = read('game/MapScenery.tsx');
  assert.doesNotMatch(scen, /#[0-9a-f]{3,8}\b/i);
  assert.match(scen, /aria-hidden="true" data-map-scenery/);
  const map = read('game/CampaignMap.tsx');
  assert.match(map, /<MapScenery world=\{world\} pts=\{pts\} \/>/);
  assert.match(map, /--color-map-road-edge/);
  const css = read('index.css');
  assert.match(css, /--color-map-road: #/);
  assert.match(css, /html\[data-ui="night"\][^{]*\{[^}]*--color-map-road:/);
});

test('Wide screens: side panels are plain sections with the same box-less tools', () => {
  const side = read('game/GameSidePanels.tsx');
  assert.doesNotMatch(side, /rounded-card bg-surface-soft border/, 'no cards');
  assert.match(side, /<HoldTool/);
  assert.match(side, /<ToolButton/);
  assert.doesNotMatch(side, /Board space|−1k/, 'no board-fill box, no stale Purge cost');
  assert.doesNotMatch(read('game/GameVfx.tsx'), /HoldSlotWidget/, 'the old boxed Hold is gone');
});

test('Colour pass: top icons and every tool have their own colour, from -ink tokens', async () => {
  const { HUD_TONE, TOOL_TONE, toolTone } = await import('../game/toolTone');
  const css = read('index.css');
  const tones = [...Object.values(HUD_TONE), ...Object.values(TOOL_TONE)];
  for (const t of tones) {
    assert.match(t, /^text-([a-z]+-ink|danger)$/, `${t} is an ink tone (readable day and night)`);
    assert.match(css, new RegExp(`--color-${t.slice(5)}:`));
  }
  assert.notEqual(toolTone('hammer'), toolTone('shuffle'));
  assert.equal(toolTone('unknown'), 'text-ink');
  assert.doesNotMatch(tones.join(' '), /accent/, 'yellow stays for the tool in use');
  const btn = read('game/ToolButton.tsx');
  assert.match(btn, /toolTone\(tool\)/);
  assert.match(btn, /active && 'bg-accent text-ink'/);
  const hud = read('game/TopHud.tsx');
  for (const k of ['pause', 'sound', 'settings']) assert.match(hud, new RegExp(`HUD_TONE\\.${k}`));
});

test('Board sits near the tools and pieces on phones; one-hand mode moves it all the way down', () => {
  const gb = read('GameBoard.tsx');
  assert.match(gb, /data-board-space="top" className=\{cn\("min-h-0", settings\.oneHandMode \? "flex-1" : "flex-\[4\] lg:flex-1"\)\}/);
  assert.match(gb, /data-board-space="bottom" className=\{cn\("min-h-0", settings\.oneHandMode \? "h-2" : "flex-1"\)\}/);
  assert.ok(gb.indexOf('data-board-space="top"') < gb.indexOf('ref={gridRef}'), 'top space comes before the board');
  assert.ok(gb.indexOf('ref={gridRef}') < gb.indexOf('data-board-space="bottom"'), 'bottom space comes after the board');
  assert.doesNotMatch(gb, /justify-end pb-6/, 'old one-hand rule replaced');
});

test('Bigger tray pieces that sit higher, still fitting their slot', () => {
  const gb = read('GameBoard.tsx');
  assert.match(gb, /const base = n > 5 \? 18 : n > 4 \? 24 : 32;/, 'bigger squares than before (14/18/26)');
  assert.match(gb, /TRAY_H = 'clamp\(92px, 15dvh, 150px\)'/);
  assert.match(gb, /data-tray className="h-\[clamp\(92px,15dvh,150px\)\]/, 'tray height matches the size cap');
  assert.match(gb, /\(\$\{TRAY_SLOT_W\} - 8px\) \/ \$\{cols\}/, 'a wide piece stays inside its third of the tray');
  assert.match(gb, /mx-auto mt-1 mb-7 relative z-20/, 'tray lifted off the bottom edge');
});

test('Richer Campaign map: a landmark per land, textured ground, numbered stops, a you-are-here pin', async () => {
  const { landmarkSpot } = await import('../game/MapScenery');
  const scen = read('game/MapScenery.tsx');
  for (const land of ['grass', 'water', 'rock', 'snow', 'sand', 'fire', 'sky']) assert.match(scen, new RegExp(`case '${land}':`), `${land} has a landmark`);
  assert.match(scen, /export const MapLandmark/);
  assert.match(scen, /export const MapGroundPatches/);
  assert.match(scen, /const shown = items\.filter/, 'scenery keeps clear of the landmark');
  const spot = landmarkSpot([{ x: 0.5, y: 92 }, { x: 0.76, y: 184 }, { x: 0.76, y: 276 }]);
  assert.ok(spot.x < 0.35 && spot.y === 230, 'the landmark stands left of the road where the road is on the right');
  const map = read('game/CampaignMap.tsx');
  assert.match(map, /<MapLandmark world=\{world\} pts=\{pts\} \/>/);
  assert.match(map, /<MapGroundPatches world=\{world\} height=\{height\} \/>/);
  assert.match(map, /data-stop-lock/, 'a locked stop shows its number with a small lock');
  assert.match(map, /data-map-pin/);
  assert.match(map, /shadow-\[0_5px_0_var\(--color-line-strong\)\]/, 'stops are raised buttons');
  assert.doesNotMatch(map, /#[0-9a-fA-F]{3,6}\b/, 'colours from tokens only');
  const css = read('index.css');
  assert.match(css, /\.nx-map-pin \{ animation: nx-map-pin/);
  assert.match(css, /html\.reduce-motion \.nx-map-pin/, 'the pin stays still with reduce motion');
});

test('3D landmarks: one small Blender render per land, with the flat drawing as a fallback', async () => {
  const { landmarkImage } = await import('../game/MapScenery');
  const { statSync, existsSync } = await import('node:fs');
  for (const land of ['grass', 'water', 'rock', 'snow', 'sand', 'fire', 'sky'] as const) {
    const file = join(process.cwd(), 'public', landmarkImage(land));
    assert.ok(existsSync(file), `${land} has a 3D picture`);
    assert.ok(statSync(file).size < 60 * 1024, `${land} stays small for the offline app`);
  }
  assert.ok(!landmarkImage('grass').startsWith('/'), 'a relative path, so it loads inside the Android app');
  const scen = read('game/MapScenery.tsx');
  assert.match(scen, /onError=\{\(\) => setFailed\(true\)\}/, 'falls back to the drawing');
  assert.match(scen, /alt="" draggable=\{false\} decoding="async" aria-hidden="true"/, 'decoration only, decoded off the main thread');
  assert.ok(existsSync(join(process.cwd(), 'scripts', 'blender', 'landmarks.py')), 'the Blender scene script is kept');
});

test('3D obstacles: a Blender picture for each look, bomb count and spark on top, flat drawing as fallback', async () => {
  const { obstacleImage } = await import('../game/ObstacleArt');
  const { statSync, existsSync } = await import('node:fs');
  for (const look of ['stone', 'ice', 'cracked-ice', 'crate', 'bomb', 'vine'] as const) {
    const file = join(process.cwd(), 'public', obstacleImage(look));
    assert.ok(existsSync(file), `${look} has a 3D picture`);
    assert.ok(statSync(file).size < 20 * 1024, `${look} stays small`);
  }
  assert.equal(obstacleImage('bomb', true), '3d/obstacle-bomb-hot.webp', 'a bomb about to go off glows red');
  assert.equal(obstacleImage('ice', true), '3d/obstacle-ice.webp');
  const art = read('game/ObstacleArt.tsx');
  assert.match(art, /data-bomb-timer>\{timer\}<\/text>/, 'the count is still drawn by the game');
  assert.match(art, /BOMB_FUSE_TIP\[0\] - 76/, 'the spark sits on the 3D fuse tip');
  assert.match(art, /onError=\{\(\) => setFailed\(true\)\}/);
  assert.match(art, /kind === 'vine' \? flip : undefined/, 'only the vine is mirrored; the others keep their light from the top left');
});

test('3D trophy and stars on win screens, from Blender, with fallbacks', async () => {
  const { statSync, existsSync } = await import('node:fs');
  for (const f of ['trophy', 'star', 'star-empty']) {
    const file = join(process.cwd(), 'public', '3d', `${f}.webp`);
    assert.ok(existsSync(file), `${f} picture`);
    assert.ok(statSync(file).size < 30 * 1024, `${f} stays small`);
  }
  const ov = read('game/GameOverlays.tsx');
  assert.match(ov, /\{isWinMoment && <WinTrophy \/>\}/, 'the trophy shows only on a win');
  assert.match(ov, /<WinStar key=\{i\} index=\{i\} filled=\{i <= campaignStars\} \/>/);
  assert.match(ov, /role="img" aria-label=\{`\$\{campaignStars\} of 3 stars`\}/, 'the stars still read as a count');
  assert.match(ov, /alt="" aria-hidden="true"/, 'pictures are decoration');
  assert.equal((ov.match(/onError=\{\(\) => setFailed\(true\)\}/g) ?? []).length, 2, 'both fall back if a picture cannot load');
  assert.ok(existsSync(join(process.cwd(), 'scripts', 'blender', 'trophy.py')));
});
