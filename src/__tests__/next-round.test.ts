// Next round (1.3.0): docs/PLAN-NEXT-ROUND.md, built step by step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readGameScreen } from './gameScreenSource';

const read = (f: string) => f === 'GameBoard.tsx' ? readGameScreen() : readFileSync(join(process.cwd(), 'src', f), 'utf8');

test('Top bar: Settings shows on phones, Pause and Mute on one side, Settings on the other', () => {
  const hud = read('game/TopHud.tsx');
  assert.doesNotMatch(hud, /hidden sm:flex/, 'Settings is not hidden below 640 px any more');
  assert.match(hud, /label="Settings"/);
  // Controls swap sides for left-handed play
  assert.match(hud, /data-hud-controls className=\{cn\("flex items-center min-w-0", settings\.leftHanded \? "order-3/);
  assert.match(hud, /settings\.leftHanded \? "order-1 justify-self-start items-start -ml-2" : "order-3 justify-self-end items-end -mr-2"/);
  // Each icon keeps a 44px touch area
  assert.match(hud, /min-w-\[44px\] min-h-\[44px\] w-11 h-11 rounded-full/);
});

test('Top bar: no boxes around text or numbers', () => {
  const hud = read('game/TopHud.tsx');
  // The icon buttons have no frame
  const btn = hud.slice(hud.indexOf('const HudIconButton'), hud.indexOf('/** A text line'));
  assert.doesNotMatch(btn, /border/);
  // Score, Best and rank: no card, no pill
  const score = hud.slice(hud.indexOf('data-hud-score'), hud.indexOf('{/* Settings: right'));
  const withoutCombo = score.slice(0, score.indexOf('{/* Combo popup */}')) + score.slice(score.indexOf('</AnimatePresence>'));
  assert.doesNotMatch(withoutCombo, /border|rounded-panel|bg-surface/, 'score area is plain text');
  // Mode notes and the save tick: text with an icon
  const notes = hud.slice(hud.indexOf('{/* Settings: right'), hud.indexOf('{/* Full width under the icons'));
  assert.doesNotMatch(notes, /border|rounded-btn|bg-surface-soft|bg-sky-soft/);
  // Thin bars without an outline
  const bar = hud.slice(hud.indexOf('const HudBar'), hud.indexOf('/** Top bar of the game screen'));
  assert.doesNotMatch(bar, /border/);
  const vfx = read('game/GameVfx.tsx');
  const meter = vfx.slice(vfx.indexOf('export const OverdriveMeterBar'), vfx.indexOf('// Tactical Hold'));
  assert.doesNotMatch(meter, /border|rounded-btn/, 'the Power meter is text and a thin bar');
});

test('Top bar: the phone Power meter sits in the top bar, not above the board', () => {
  const hud = read('game/TopHud.tsx');
  const board = read('GameBoard.tsx');
  assert.match(hud, /<OverdriveMeterBar overdrive=\{overdrive!\} boostAllowed=\{overdriveBoostAllowed\} compact \/>/);
  assert.match(hud, /lg:hidden/, 'desktop keeps the left panel meter');
  assert.doesNotMatch(board, /Mobile-only Compact Power meter/);
  assert.match(board, /powerDimmed=\{isPaused \|\| isGameOver\}/);
});

class MemStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}
const mem = () => new MemStorage() as unknown as Storage;

test('Level picking: the game plays the first stage not cleared yet', async () => {
  const P = await import('../levelPicker');
  const eco = await import('../EconomyManager');
  const st = mem();
  assert.equal(P.pickNextCampaignStage(st), 1);
  for (let s = 1; s <= 5; s++) eco.completeCampaignStage(s, 150, st);
  assert.equal(P.pickNextCampaignStage(st), 6);
  // An old build let you pick stage 3 to replay: the stored stage no longer decides
  eco.setCampaignStage(3, st);
  assert.equal(P.pickNextCampaignStage(st), 6);
});

test('Level picking: everything cleared, the game picks the fewest stars, after the last one played', async () => {
  const P = await import('../levelPicker');
  const eco = await import('../EconomyManager');
  const { CAMPAIGN_STAGE_COUNT } = await import('../GameEngine');
  const st = mem();
  for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) { eco.completeCampaignStage(s, 0, st); eco.recordCampaignStars(s, 3, st); }
  st.setItem('nx_campaign_stars_40', '1');
  st.setItem('nx_campaign_stars_120', '1');
  st.setItem('nx_campaign_stars_7', '2');
  assert.equal(P.isCampaignAllCleared(st), true);
  eco.setCampaignStage(50, st);
  assert.equal(P.pickNextCampaignStage(st), 120, 'fewest stars (1), first after stage 50');
  eco.setCampaignStage(120, st);
  assert.equal(P.pickNextCampaignStage(st), 40, 'wraps round to the other 1-star stage');
});

test('Level picking: 3 losses in a row make an easier version; clearing resets it', async () => {
  const P = await import('../levelPicker');
  const eco = await import('../EconomyManager');
  const E = await import('../GameEngine');
  const st = mem();
  for (let s = 1; s <= 11; s++) eco.completeCampaignStage(s, 0, st);
  const stage = P.pickNextCampaignStage(st);
  assert.equal(stage, 12);
  eco.recordCampaignLoss(stage, st); eco.recordCampaignLoss(stage, st);
  assert.equal(P.isEasierCampaignStage(stage, st), false, 'not after 2');
  eco.recordCampaignLoss(stage, st);
  assert.equal(P.isEasierCampaignStage(stage, st), true, 'after 3');
  const normal = E.createCampaignStageConfig(stage, 8);
  const easy = P.campaignConfigToPlay(stage, 8, st);
  assert.equal(easy.easier, true);
  assert.equal(normal.easier, undefined);
  if (normal.moveLimit > 0) assert.equal(easy.moveLimit, Math.ceil(normal.moveLimit * 1.2), 'about 20% more moves');
  assert.ok(E.countObstacles(easy.initialGrid) < E.countObstacles(normal.initialGrid), 'fewer obstacles');
  assert.deepEqual(easy.starMoves, normal.starMoves, 'the star bar stays the same');
  eco.completeCampaignStage(stage, 0, st);
  assert.equal(eco.getCampaignLosses(stage, st), 0, 'clearing resets the losses');
  assert.equal(P.isEasierCampaignStage(stage, st), false);
});

test('Level picking: every easier version is a fair, smaller version of its stage', async () => {
  const E = await import('../GameEngine');
  for (const size of [6, 8, 10]) {
    for (let stage = 1; stage <= E.CAMPAIGN_STAGE_COUNT; stage++) {
      const n = E.createCampaignStageConfig(stage, size);
      const e = E.createCampaignStageConfig(stage, size, { easier: true });
      assert.ok(E.countObstacles(e.initialGrid) <= E.countObstacles(n.initialGrid), `stage ${stage} ${size}: no more obstacles`);
      assert.ok(E.countObstacles(e.initialGrid) >= 1, `stage ${stage} ${size}: at least one obstacle left`);
      assert.ok(e.moveLimit >= n.moveLimit, `stage ${stage} ${size}: no fewer moves`);
      if (e.goal.kind === 'obstacles') assert.equal(e.goal.target, E.countObstacles(e.initialGrid), 'the break goal matches the board');
      else assert.deepEqual(e.goal, n.goal);
    }
  }
});

test('Level picking: a saved Campaign game resumes its own stage, old saves keep the stored stage', async () => {
  const P = await import('../levelPicker');
  const eco = await import('../EconomyManager');
  const E = await import('../GameEngine');
  const st = mem();
  for (let s = 1; s <= 9; s++) eco.completeCampaignStage(s, 0, st);
  const base = { gameMode: 'level', gridSize: 8, grid: E.createEmptyGrid(8), score: 10, blocksInTray: [null, null, null], comboCount: 0, turnsPlayed: 2, momentum: 0, pressure: 0, multiplier: { active: false, duration: 0 }, stats: { linesCleared: 0, blocksPlaced: 2, maxCombo: 0, megaClears: 0, isNewBest: false }, sessionTime: 30 };
  E.saveIsolatedSession(st, { ...base, campaignStage: 4, campaignEasier: false });
  assert.deepEqual(P.nextCampaignStageToPlay(8, st), { stage: 4, easier: false, resumed: true });
  const loaded = E.loadIsolatedSession(st, 'level', 8);
  assert.equal(loaded?.campaignStage, 4, 'the stage comes back with the board');
  // A save from before the stage redesign (1.3.0) belongs to an old board: it is dropped and the
  // game picks the stage again (cleared stages stay cleared)
  st.setItem('nx_campaign_stage', '7');
  st.setItem(E.getSessionStorageKey('level', 8), JSON.stringify({ ...base, schemaVersion: undefined }));
  assert.equal(E.loadIsolatedSession(st, 'level', 8), null);
  st.setItem(E.getSessionStorageKey('level', 8), JSON.stringify({ ...base, campaignStage: 4 }));
  assert.equal(P.nextCampaignStageToPlay(8, st).resumed, false);
  // Nothing saved: the game's pick
  assert.deepEqual(P.nextCampaignStageToPlay(8, st), { stage: 10, easier: false, resumed: false });
});

test('Level picking: Puzzle lab plays the first unsolved puzzle, and the hint after 2 fails is a real first move', async () => {
  const P = await import('../levelPicker');
  const eco = await import('../EconomyManager');
  const E = await import('../GameEngine');
  const st = mem();
  assert.equal(P.pickNextPuzzle(st), 1);
  for (let s = 1; s <= 4; s++) eco.completePuzzleStage(s, 0, st);
  assert.equal(P.pickNextPuzzle(st), 5);
  eco.recordPuzzleFail(5, st);
  assert.equal(P.shouldShowPuzzleHint(5, st), false, 'not after 1 fail');
  eco.recordPuzzleFail(5, st);
  assert.equal(P.shouldShowPuzzleHint(5, st), true, 'after 2 fails');
  eco.completePuzzleStage(5, 0, st);
  assert.equal(eco.getPuzzleFails(5, st), 0, 'solving resets the fails');
  // The hint is the first move of a real solution on every size
  for (const size of [6, 8, 10]) {
    for (let stage = 1; stage <= E.PUZZLE_COUNT; stage++) {
      const def = E.createPuzzleDefinition(stage, size);
      const mv = P.puzzleFirstMove(stage, size);
      assert.ok(mv, `puzzle ${stage} ${size}: has a hint`);
      assert.ok(E.canPlaceBlock(def.initialGrid, def.tray[mv!.piece], mv!.row, mv!.col), 'the hinted piece fits there');
    }
  }
  // All solved: the next one in order
  for (let s = 1; s <= E.PUZZLE_COUNT; s++) eco.completePuzzleStage(s, 0, st);
  eco.setPuzzleStage(E.PUZZLE_COUNT, st);
  assert.equal(P.pickNextPuzzle(st), 1);
});

test('Level picking: no stage or puzzle picker is left, the end screen offers Next stage and Try again', () => {
  const map = read('game/CampaignMap.tsx');
  assert.doesNotMatch(map, /onSelect/);
  const tiles = map.slice(map.indexOf('<ol className="grid grid-cols-5'), map.indexOf('</ol>'));
  assert.doesNotMatch(tiles, /<button/, 'stage tiles cannot be tapped');
  const modes = read('GameModesSystem.tsx');
  assert.doesNotMatch(modes, /setCampaignStage|setPuzzleStage/, 'the modes screen cannot change the stage');
  assert.doesNotMatch(modes, /aria-label=\{`Puzzle \$\{st\}/, 'no puzzle buttons');
  assert.match(modes, /data-puzzle-progress/);
  const over = read('game/GameOverlays.tsx');
  assert.doesNotMatch(over, /replayed from the map|replayed from the Puzzle lab screen/);
  assert.match(over, /Next stage\n/);
  assert.match(over, /'Try again'/);
  const board = read('GameBoard.tsx');
  assert.match(board, /setCampaignStage\(pickNextCampaignStage\(\)\)/, 'Next stage is the game pick');
  assert.match(board, /setPuzzleStage\(pickNextPuzzle\(\)\)/);
  assert.match(board, /settleLevelAttempt\(\);\n\s*if \(gameMode === 'level'/, 'Try again counts the loss first');
});

// --- Step 3: obstacles that feel good, then crates, bombs and vines ---

test('Obstacles: crates, vines and bombs fill their square, break with one clear and are counted by type', async () => {
  const E = await import('../GameEngine');
  assert.deepEqual([E.CRATE_CELL_VALUE, E.VINE_CELL_VALUE, E.CRACKED_ICE_CELL_VALUE, E.STONE_CELL_VALUE, E.ICE_CELL_VALUE], [95, 94, 96, 97, 98]);
  assert.equal(E.bombCell(5), 105);
  assert.equal(E.bombTimer(105), 5);
  assert.equal(E.bombTimer(97), 0);
  assert.ok(E.isBombCell(101) && E.isBombCell(109) && !E.isBombCell(100) && !E.isBombCell(110));
  const g = E.createEmptyGrid(6);
  for (let c = 0; c < 6; c++) g[0][c] = 1;
  g[0][0] = E.CRATE_CELL_VALUE; g[0][1] = E.VINE_CELL_VALUE; g[0][2] = E.bombCell(4); g[0][3] = E.STONE_CELL_VALUE; g[0][4] = E.ICE_CELL_VALUE;
  g[3][3] = E.VINE_CELL_VALUE;
  assert.deepEqual(E.countObstaclesByKind(g), { stone: 1, ice: 1, crate: 1, bomb: 1, vine: 2, balloon: 0, steel: 0, hourglass: 0, dynamite: 0, lock: 0, key: 0 });
  assert.equal(E.countObstacles(g), 6);
  const after = E.checkLines(g).grid;
  assert.deepEqual(after[0], [0, 0, 0, 0, E.CRACKED_ICE_CELL_VALUE, 0], 'a full row with obstacles in it clears');
  assert.deepEqual(E.findBrokenObstacles(g, after).map(b => b.kind), ['crate', 'vine', 'bomb', 'stone', 'ice']);
  // Each counts and scores as an obstacle when a line clears it
  const move = E.createEmptyGrid(6);
  for (let c = 0; c < 5; c++) move[5][c] = 1;
  move[5][0] = E.CRATE_CELL_VALUE; move[5][1] = E.bombCell(3); move[5][2] = E.VINE_CELL_VALUE;
  const res = E.evaluatePlacementMove({
    grid: move, block: { id: 'x', grid: [[1]], color: 1, rarity: 'common', type: 'standard' }, row: 5, col: 5,
    gridSize: 6, gameMode: 'level', comboCount: 0, turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0,
    multiplier: { active: false, duration: 0 },
  });
  assert.equal(res.obstaclesCleared, 3);
  assert.equal(E.OBSTACLE_POINTS, 12, 'the "+12" pop is what each one scores');
});

test('Obstacles: a bomb loses a move each move and at 0 turns the 8 squares around it to stone', async () => {
  const E = await import('../GameEngine');
  const g = E.createEmptyGrid(6);
  g[2][2] = E.bombCell(2);
  g[1][1] = 3; g[1][2] = E.ICE_CELL_VALUE; g[3][3] = E.CRACKED_ICE_CELL_VALUE; g[2][3] = E.CRATE_CELL_VALUE;
  const one = E.advanceCampaignObstacles(g, g, 0, 1);
  assert.equal(one.grid[2][2], E.bombCell(1));
  assert.deepEqual(one.burst, []);
  const two = E.advanceCampaignObstacles(one.grid, one.grid, 0, 2);
  assert.deepEqual(two.burst, [{ r: 2, c: 2 }]);
  assert.equal(two.grid[2][2], 0, 'the bomb itself is gone');
  for (const [r, c] of [[1, 1], [1, 3], [2, 1], [3, 1], [3, 2], [3, 3]]) assert.equal(two.grid[r][c], E.STONE_CELL_VALUE, `${r},${c} turned to stone`);
  assert.equal(two.grid[1][2], E.ICE_CELL_VALUE, 'other obstacles stay as they are');
  assert.equal(two.grid[2][3], E.CRATE_CELL_VALUE);
  assert.equal(two.petrified.length, 6);
  assert.equal(two.grid[0][0], 0, 'squares further away are untouched');
  // A warning when a bomb comes down to 3
  const w = E.createEmptyGrid(6); w[0][0] = E.bombCell(4);
  assert.equal(E.advanceCampaignObstacles(w, w, 0, 1).bombWarning, true);
  // A bomb in a cleared line is gone before it can tick
  const c = E.createEmptyGrid(6); c[0][0] = E.bombCell(1);
  assert.deepEqual(E.advanceCampaignObstacles(c, E.createEmptyGrid(6), 0, 1).burst, []);
});

test('Obstacles: a vine grows after 3 moves without a vine cleared, into an empty square next to one', async () => {
  const E = await import('../GameEngine');
  assert.equal(E.VINE_GROW_EVERY, 3);
  const g = E.createEmptyGrid(6);
  g[2][2] = E.VINE_CELL_VALUE;
  let t = E.advanceCampaignObstacles(g, g, 0, 7);
  assert.equal(t.vineMoves, 1); assert.equal(t.grown, null);
  t = E.advanceCampaignObstacles(t.grid, t.grid, t.vineMoves, 8);
  assert.equal(t.vineMoves, 2);
  t = E.advanceCampaignObstacles(t.grid, t.grid, t.vineMoves, 9);
  assert.ok(t.grown, 'the third move grows one');
  assert.equal(t.vineMoves, 0);
  assert.equal(Math.abs(t.grown!.r - 2) + Math.abs(t.grown!.c - 2), 1, 'next to the vine');
  assert.equal(E.countObstaclesByKind(t.grid).vine, 2);
  assert.deepEqual(E.advanceCampaignObstacles(g, g, 2, 9).grid, t.grid, 'the same move picks the same square');
  // Clearing a vine starts the count again
  const cut = E.createEmptyGrid(6); cut[4][4] = E.VINE_CELL_VALUE;
  const before = cut.map(r => r.slice()); before[0][0] = E.VINE_CELL_VALUE;
  assert.equal(E.advanceCampaignObstacles(before, cut, 2, 1).vineMoves, 0);
  // No vines: nothing counts
  assert.equal(E.advanceCampaignObstacles(E.createEmptyGrid(6), E.createEmptyGrid(6), 2, 1).vineMoves, 0);
});

test('Obstacles: crates from world 3, bombs from world 7, vines from world 11, on the squares stone had', async () => {
  const E = await import('../GameEngine');
  for (const size of [6, 8, 10]) {
    for (let s = 1; s <= E.CAMPAIGN_STAGE_COUNT; s++) {
      const c = E.createCampaignStageConfig(s, size);
      if (c.world < E.CRATE_FIRST_WORLD) assert.equal(c.crateCount, 0, `stage ${s}`);
      if (c.world < E.BOMB_FIRST_WORLD) assert.equal(c.bombCount, 0, `stage ${s}`);
      if (c.world < E.VINE_FIRST_WORLD) assert.equal(c.vineCount, 0, `stage ${s}`);
      if (c.bombCount) {
        const least = s <= 200 ? 6 : 5;
        assert.ok(c.bombTimer >= least && c.bombTimer <= 9, `stage ${s}: bombs start with ${least} to 9 moves`);
        const timers = c.initialGrid.flat().filter(E.isBombCell).map(E.bombTimer);
        assert.equal(Math.min(...timers), c.bombTimer);
        // a bomb rush starts its bombs 2 moves apart; elsewhere every bomb has the same count
        if (c.twist !== 'bombs') assert.ok(timers.every(t => t === c.bombTimer));
      }
      const easy = E.createCampaignStageConfig(s, size, { easier: true });
      if (easy.bombCount) assert.ok(easy.bombTimer >= c.bombTimer, 'the easier version gives bombs more moves');
    }
    // Each type first shows up in its world
    assert.ok(Array.from({ length: 10 }, (_, i) => E.createCampaignStageConfig(21 + i, size)).some(c => c.crateCount > 0), `${size}: crates in world 3`);
    assert.ok(Array.from({ length: 10 }, (_, i) => E.createCampaignStageConfig(61 + i, size)).some(c => c.bombCount > 0), `${size}: bombs in world 7`);
    assert.ok(Array.from({ length: 10 }, (_, i) => E.createCampaignStageConfig(101 + i, size)).some(c => c.vineCount > 0), `${size}: vines in world 11`);
  }
  // Worlds 1 and 2 have stone and ice only (and plain blocks on Cluttered stages)
  for (let s = 1; s <= 20; s++) {
    const g = E.createCampaignStageConfig(s, 8).initialGrid;
    for (const row of g) for (const v of row) assert.ok(v <= 9 || v === E.STONE_CELL_VALUE || v === E.ICE_CELL_VALUE);
  }
});

test('Obstacles: saved Campaign games keep crates, bombs, vines and the vine count; other modes drop them', async () => {
  const E = await import('../GameEngine');
  const grid = [[E.CRATE_CELL_VALUE, E.bombCell(6)], [E.VINE_CELL_VALUE, 0]];
  assert.deepEqual(E.sanitizeSessionGrid(grid, 2, 'level'), grid);
  assert.deepEqual(E.sanitizeSessionGrid(grid, 2, 'classic'), [[0, 0], [0, 0]]);
  const st = mem();
  const g8 = E.createEmptyGrid(8); g8[0][0] = E.bombCell(4); g8[1][1] = E.VINE_CELL_VALUE;
  const base = { gameMode: 'level', gridSize: 8, grid: g8, score: 0, blocksInTray: [null, null, null], comboCount: 0, turnsPlayed: 1, momentum: 0, pressure: 0, multiplier: { active: false, duration: 0 }, stats: { linesCleared: 0, blocksPlaced: 1, maxCombo: 0, megaClears: 0, isNewBest: false }, sessionTime: 0 };
  E.saveIsolatedSession(st, { ...base, campaignStage: 110, vineMoves: 2 });
  const loaded = E.loadIsolatedSession(st, 'level', 8)!;
  assert.equal(loaded.grid[0][0], E.bombCell(4), 'the bomb keeps its moves');
  assert.equal(loaded.grid[1][1], E.VINE_CELL_VALUE);
  assert.equal(loaded.vineMoves, 2);
  E.saveIsolatedSession(st, { ...base, campaignStage: 110, vineMoves: 99 });
  assert.equal(E.loadIsolatedSession(st, 'level', 8)!.vineMoves, 0, 'a broken count starts again');
});

test('Obstacles: sounds, vibration, pops, shake, art and the one-time cards are wired in', async () => {
  const board = read('GameBoard.tsx');
  assert.match(board, /audio\.playObstacleBreak\(broken\.map\(b => b\.kind\)\)/, 'each type has its own sound');
  assert.match(board, /addCoins\(crates \* CRATE_COINS\)/, 'a crate pays its coins');
  assert.match(board, /burstObstacles\(grid, clearedGrid, draggingBlock\.block\.type === 'bomb' \? BOMB_PIECE_OBSTACLE_POINTS : OBSTACLE_POINTS\)/, 'the pop shows what each break scored');
  assert.match(board, /scored\.length > 0 && !motionOff[\s\S]{0,80}setShakeIntensity/, 'every break shakes the board, not with Reduce motion or Battery saver');
  // Bigger breaks: a flash, a ring, falling chips and sparks per square; a wide ring for a bomb burst
  const burstCss = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8');
  for (const cls of ['nx-burst-flash', 'nx-burst-ring', 'nx-shard-fall', 'nx-burst-spark']) {
    assert.ok(board.includes(cls), `${cls} drawn on the board`);
    assert.match(burstCss, new RegExp(`\\.${cls}[\\s\\S]*prefers-reduced-motion[\\s\\S]*\\.${cls}`), `${cls} is off with reduced motion`);
  }
  assert.ok(board.includes('nx-burst-blast'), 'a bursting bomb sends a wide ring');
  assert.match(board, /Smash ×\$\{scored\.length\}/, '"Smash ×N" for 3 or more');
  assert.ok(/nx-bomb-live/.test(board) && /nx-vine-live/.test(board), 'bombs breathe and vines sway');
  assert.match(board, /tickObstacles\(grid, clearedGrid, stats\.blocksPlaced \+ 1\)/, 'bombs and vines move after each placed piece');
  assert.match(board, /data-obstacle-pops/);
  assert.match(board, /data-obstacle=\{obstacleLookOf\(value\)\}/, 'each obstacle square names its type');
  assert.match(board, /className="nx-sparkle"/, 'ice catches the light now and then');
  assert.match(board, /vineMoves,\n/, 'Undo brings back the vine count');
  assert.match(board, /<ObstacleIntroModal kind=\{showHowTo \|\| isGameOver \? null : obstacleIntro\}/);
  const audioSrc = read('AudioEngine.ts');
  for (const k of ["has('stone')", "has('ice')", "has('cracked-ice')", "has('crate')", "has('vine')", "has('bomb')"]) assert.ok(audioSrc.includes(k), k);
  assert.match(audioSrc, /this\.triggerHaptic\(scored >= 2 \? 'heavy' : 'medium'\)/, 'the vibration follows the Haptic intensity setting');
  const hud = read('game/TopHud.tsx');
  assert.match(hud, /data-obstacles-left/, 'the goal line lists what is left by type');
  assert.match(hud, /Vines grow in \{campaignStatus\.vineGrowIn\}/);
  const art = read('game/ObstacleArt.tsx');
  assert.match(art, /title: 'New: crates',\n\s+body: `Break them for coins\. One clear opens a crate and drops \$\{CRATE_COINS\} coins\.`/);
  assert.match(art, /title: 'New: bombs'/);
  assert.match(art, /title: 'New: vines'/);
  assert.doesNotMatch(art + read('game/ObstacleIntro.tsx'), /!['"`]/, 'no exclamation marks');
  const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8');
  for (const cls of ['.nx-shard-crate', '.nx-shard-vine', '.nx-shard-bomb']) {
    const start = css.indexOf(`\n${cls} {`);
    assert.ok(start > 0, `${cls} is defined`);
    const rule = css.slice(start, css.indexOf('\n}', start));
    assert.match(rule, /color-mix\(in srgb, var\(--color-/, `${cls} is mixed from palette tokens`);
    assert.doesNotMatch(rule, /#[0-9a-f]{3,8}\b/i, `${cls} has no hard-coded colour`);
  }
  assert.match(css, /html\.reduce-motion \.nx-sparkle,\nhtml\.battery-saver \.nx-sparkle \{ display: none; \}/);
});

test('Obstacles: the one-time card shows once per new type', async () => {
  const A = await import('../game/ObstacleArt');
  const E = await import('../GameEngine');
  const st = mem();
  const g = E.createEmptyGrid(6);
  g[0][0] = E.VINE_CELL_VALUE; g[1][1] = E.CRATE_CELL_VALUE;
  assert.equal(A.nextObstacleIntro(g, E.obstacleKind, st), 'crate');
  A.markObstacleSeen('crate', st);
  assert.equal(A.nextObstacleIntro(g, E.obstacleKind, st), 'vine');
  A.markObstacleSeen('vine', st);
  assert.equal(A.nextObstacleIntro(g, E.obstacleKind, st), null);
});

test('Callouts and score pops are text with no box; the obstacle goal line has numbers, not names', () => {
  const vfx = read('game/GameVfx.tsx');
  const layer = vfx.slice(vfx.indexOf('export const FloatingCalloutsLayer'), vfx.indexOf('// Power meter Gauge Bar'));
  assert.doesNotMatch(layer, /bg-accent|bg-surface|border-2|rounded-btn|rounded-card/, 'no chip behind "Good", "Excellent" or "Clear"');
  assert.match(layer, /nx-callout/);
  const board = read('GameBoard.tsx');
  const pop = board.slice(board.indexOf('data-obstacle-pops'), board.indexOf('data-obstacle-pops') + 900);
  assert.doesNotMatch(pop, /bg-accent|border border-ink|rounded-pill/, 'the "+12" has no pill');
  const hud = read('game/TopHud.tsx');
  assert.match(hud, /<span className="sr-only">\{OBSTACLE_NAMES\[o\.kind\]\}<\/span>/, 'names only for screen readers');
});

// --- Step 4: Campaign 400 stages and Puzzle lab 100 puzzles ---

test('Puzzle lab 31-100: solvable on every size, and the order of the pieces matters', async () => {
  const E = await import('../GameEngine');
  const { GENERATED_PUZZLES } = await import('../puzzleData');
  assert.equal(GENERATED_PUZZLES.length, 70);
  const seen = new Set<string>();
  for (let s = 31; s <= E.PUZZLE_COUNT; s++) {
    const p = GENERATED_PUZZLES[s - 31];
    const tier = E.getPuzzleTier(s).name;
    for (const [k, size] of [6, 8, 10].entries()) {
      const def = E.createPuzzleDefinition(s, size);
      const sols = E.puzzleOrdersThatWork(def);
      assert.ok(sols.length > 0, `puzzle ${s} on ${size}x${size} has no solution`);
      assert.equal(sols.length, p.orders[k], `puzzle ${s} on ${size}x${size}: the saved count of orders is right`);
      if (tier === 'Master') assert.ok(sols.length < 6, `puzzle ${s} (${size}x${size}): at least one order fails`);
      if (tier === 'Genius') assert.ok(sols.length <= 2, `puzzle ${s} (${size}x${size}): at most two orders work`);
      // The text tells the truth about this board size
      assert.match(def.description, sols.length === 1 ? /^Only one order of the pieces works\.$/ : new RegExp(`^${sols.length} of the 6 orders`));
      // Play every winning line through the real game rules
      for (const sol of sols) {
        assert.equal(sol.moves.length, 3, `puzzle ${s} needs all 3 pieces`);
        let grid = def.initialGrid, lines = 0;
        const tray: (import('../GameEngine').BlockShape | null)[] = [...def.tray];
        let outcome = 'in_progress';
        sol.moves.forEach((m, i) => {
          assert.ok(E.canPlaceBlock(grid, tray[m.piece]!, m.row, m.col), `puzzle ${s}: move ${i + 1} fits`);
          const res = E.evaluatePlacementMove({
            grid, block: tray[m.piece]!, row: m.row, col: m.col, gridSize: size, gameMode: 'puzzle', comboCount: 0,
            turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0, multiplier: { active: false, duration: 0 },
          });
          grid = res.finalGrid; lines += res.linesCleared; tray[m.piece] = null;
          outcome = E.evaluatePuzzleOutcome(grid, tray, def.moveLimit - i - 1, lines, def.targetLines);
        });
        assert.equal(outcome, 'solved', `puzzle ${s} on ${size}x${size}: order ${sol.order.join('')} really wins`);
      }
      seen.add(JSON.stringify([size, def.initialGrid, def.tray.map(b => b.grid)]));
    }
  }
  assert.equal(seen.size, 70 * 3, 'no generated puzzle repeats');
});

test('Puzzle lab: the fast solver agrees with a full search on the real rules', async () => {
  const E = await import('../GameEngine');
  // For a few puzzles, force each order through the slow engine search and compare
  const slowOrderWorks = (def: import('../GameEngine').PuzzleDefinition, order: number[]) => {
    const size = def.gridSize;
    const dfs = (grid: number[][], k: number, lines: number): boolean => {
      const piece = def.tray[order[k]];
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        if (!E.canPlaceBlock(grid, piece, r, c)) continue;
        const res = E.evaluatePlacementMove({
          grid, block: piece, row: r, col: c, gridSize: size, gameMode: 'puzzle', comboCount: 0,
          turnsPlayed: 0, momentum: 0, pressure: 0, sessionTime: 0, multiplier: { active: false, duration: 0 },
        });
        const left = def.tray.map((b, j) => (order.slice(0, k + 1).includes(j) ? null : b));
        const out = E.evaluatePuzzleOutcome(res.finalGrid, left, def.moveLimit - k - 1, lines + res.linesCleared, def.targetLines);
        if (out === 'solved') return true;
        if (out === 'in_progress' && dfs(res.finalGrid, k + 1, lines + res.linesCleared)) return true;
      }
      return false;
    };
    return dfs(def.initialGrid, 0, 0);
  };
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const [stage, size] of [[5, 6], [31, 6], [64, 6], [80, 6], [100, 6], [66, 8]] as const) {
    const def = E.createPuzzleDefinition(stage, size);
    const fast = new Set(E.puzzleOrdersThatWork(def).map(s => s.order.join('')));
    for (const o of orders) assert.equal(slowOrderWorks(def, o), fast.has(o.join('')), `puzzle ${stage} ${size}x${size} order ${o.join('')}`);
  }
});

test('Players who finished 1.2 carry on: stage 201 and puzzle 31 come next', async () => {
  const { pickNextCampaignStage, pickNextPuzzle } = await import('../levelPicker');
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => store.clear(), key: () => null, get length() { return store.size; },
  } as unknown as Storage;
  // A 1.2 save: all 200 stages and all 30 puzzles done, the stage stuck at the old last one
  for (let s = 1; s <= 200; s++) { store.set(`nx_campaign_completed_${s}`, 'true'); store.set(`nx_campaign_stars_${s}`, '3'); }
  store.set('nx_campaign_stage', '200');
  for (let s = 1; s <= 30; s++) store.set(`nx_puzzle_solved_${s}`, 'true');
  store.set('nx_puzzle_stage', '30');
  assert.equal(pickNextCampaignStage(storage), 201);
  assert.equal(pickNextPuzzle(storage), 31);
});

test('Step 4 copy: 400 stages in 40 worlds, 100 puzzles, nothing says 200 or hand-made', () => {
  const modes = read('GameModesSystem.tsx');
  assert.match(modes, /400 stages in 40 worlds/);
  assert.match(modes, /"400 stages"/);
  assert.doesNotMatch(modes, /200 stages|20 worlds|hand-made/);
  assert.match(read('MainMenuUltra.tsx'), /badge: "400 stages"/);
  assert.doesNotMatch(read('MainMenuUltra.tsx'), /200 stages/);
  assert.match(read('../package.json'), /"puzzles": "tsx scripts\/puzzles\/generate\.ts"/);
});

// --- Step 5c: mode upgrades and the 22 new voice lines ---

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

test('Voice: 40 lines, the script and the recording list match the game', async () => {
  const v = await import('../voiceClips');
  assert.equal(v.VOICE_LINES.length, 40);
  const script = readFileSync(join(process.cwd(), 'docs', 'VOICEOVER-SCRIPT.md'), 'utf8');
  const list = readFileSync(join(process.cwd(), 'docs', 'VOICE-LINES.md'), 'utf8');
  for (const l of v.VOICE_LINES) {
    assert.ok(script.includes(`| ${l.id} | ${l.text} |`), `script has ${l.id}`);
    assert.ok(list.includes(`| ${l.text} | ${l.id}. |`), `recording list has ${l.id}`);
  }
  assert.doesNotMatch(script, /\(planned\)/, 'Part B is in use now');
});

test('Voice: every fixed line the game says has a recording slot', async () => {
  const v = await import('../voiceClips');
  const src = read('GameBoard.tsx') + read('App.tsx');
  const said = [...src.matchAll(/audio\.(?:announce|announceNext|playGameOver)\((['"])([^'"]+)\1\)/g)].map((m) => m[2]);
  const choices = [...src.matchAll(/\? (['"])([^'"]+[.!])\1/g), ...src.matchAll(/: (['"])([^'"]+[.!])\1/g)].map((m) => m[2]);
  const voiceIds = new Set(v.VOICE_LINES.map((l) => l.id));
  assert.ok(said.length >= 15, `found ${said.length} lines`);
  for (const t of said) assert.ok(v.voiceLineIdsFor(t), `no slot for "${t}"`);
  for (const t of ['All obstacles broken!', 'Stone smashed!', 'Crate opened!', 'Ice cracked!', "Time's up!"]) {
    assert.ok(choices.includes(t) || src.includes(`"${t}"`), `game says "${t}"`);
    assert.ok(v.voiceLineIdsFor(t), `slot for "${t}"`);
  }
  assert.deepEqual(v.voiceLineIdsFor('Great! Time bonus!'), ['great', 'time-bonus']);
  assert.deepEqual(v.voiceLineIdsFor('Boss stage. Good luck.'), ['boss-stage'], 'one line with two sentences is one clip');
  // Every new line is used somewhere in the game
  for (const id of ['stage-clear', 'three-stars', 'new-world', 'boss-stage', 'out-of-moves', 'puzzle-solved', 'try-again', 'times-up', 'ten-seconds', 'time-bonus', 'new-best', 'power-full', 'ice-cracked', 'stone-smashed', 'all-obstacles', 'crate-opened', 'bomb-warning', 'vines-growing', 'daily-streak', 'welcome-back', 'take-your-time', 'milestone']) {
    assert.ok(voiceIds.has(id));
    const text = v.VOICE_LINES.find((l) => l.id === id)!.text;
    assert.ok(src.includes(`'${text}'`) || src.includes(`"${text}"`) || src.includes(` ${text}'`), `"${text}" is said by the game`);
  }
});

test('Voice: a second line waits for the first instead of cutting it off', () => {
  const engine = read('AudioEngine.ts');
  assert.match(engine, /public announceNext\(/);
  assert.match(engine, /public playGameOver\(line = "Game over\."\)/);
  assert.match(engine, /public setCalm\(on: boolean\)/);
  assert.match(engine, /public playClockTick\(/);
});

test('Blitz: big clears add seconds, the last 10 seconds tick and turn red', async () => {
  const e = await import('../GameEngine');
  assert.equal(e.BLITZ_DOUBLE_BONUS, 2);
  assert.equal(e.BLITZ_CROSS_BONUS, 3);
  const board = read('GameBoard.tsx');
  assert.match(board, /isCross \? BLITZ_CROSS_BONUS : linesCleared >= 2 \? BLITZ_DOUBLE_BONUS/);
  assert.match(board, /audio\.playClockTick\(/);
  assert.match(read('game/TopHud.tsx'), /sessionTime <= 10/);
});

test('Zen: a calm wipe, time played instead of the score', () => {
  const board = read('GameBoard.tsx');
  assert.match(board, /zenWipe && "nx-zen-wipe"/);
  assert.doesNotMatch(board, /Zen renewal/);
  const css = read('index.css');
  assert.match(css, /@keyframes nx-zen-wipe/);
  const reduced = css.slice(css.indexOf('prefers-reduced-motion'));
  assert.ok(css.match(/prefers-reduced-motion[\s\S]*?nx-zen-wipe/), 'the wipe stops when motion is reduced');
  assert.ok(reduced.length > 0);
  const hud = read('game/TopHud.tsx');
  assert.match(hud, /data-zen-time/);
  assert.match(hud, /Time played/);
});

test('Classic: a milestone every 500 points, never for points from before a save', async () => {
  const e = await import('../GameEngine');
  assert.equal(e.CLASSIC_MILESTONE, 500);
  const board = read('GameBoard.tsx');
  assert.match(board, /milestoneRef\.current = Math\.floor\(restored\.score \/ CLASSIC_MILESTONE\)/);
  assert.match(board, /New best score/);
});

test('Daily: last 7 days, yesterday to beat, and the streak count', async () => {
  const econ = await import('../EconomyManager');
  const s = memStore();
  const now = Date.UTC(2026, 11, 10, 12); // Thu 10 Dec 2026
  assert.equal(econ.dailySeedDaysAgo(0, now), 20261210);
  assert.equal(econ.dailySeedDaysAgo(1, now), 20261209);
  assert.equal(econ.getDailyPlayStreak(now, s), 0);
  s.setItem('nx_daily_played_20261209', '8400');
  s.setItem('nx_daily_played_20261208', '12000');
  s.setItem('nx_daily_played_20261206', '500');
  assert.equal(econ.getDailyScore(20261209, s), 8400);
  assert.equal(econ.getDailyPlayStreak(now, s), 2, 'a missed day ends the streak');
  const week = econ.getRecentDailyScores(now, s);
  assert.equal(week.length, 7);
  assert.equal(week[6].day, 'Today');
  assert.equal(week[5].day, 'Wed');
  assert.equal(week[5].score, 8400);
  assert.equal(week[6].score, null);
  const modes = read('GameModesSystem.tsx');
  assert.match(modes, /data-daily-week/);
  assert.match(modes, /Your last 7 days/);
  assert.match(read('game/TopHud.tsx'), /data-daily-target/);
});

test('Welcome back: only after a day away, never on the first open', async () => {
  const econ = await import('../EconomyManager');
  const s = memStore();
  const t = Date.UTC(2026, 11, 10);
  assert.equal(econ.shouldWelcomeBack(t, s), false, 'first open');
  assert.equal(econ.shouldWelcomeBack(t + 3_600_000, s), false, 'an hour later');
  assert.equal(econ.shouldWelcomeBack(t + 3_600_000 + 86_400_000, s), true, 'a day later');
  assert.equal(econ.shouldWelcomeBack(t + 3_600_000 + 86_400_000 + 60_000, s), false, 'once only');
});

test('Puzzle lab: free Undo for the last move, also from the Try again screen', () => {
  const board = read('GameBoard.tsx');
  assert.match(board, /data-puzzle-undo/);
  assert.match(board, /const puzzleUndoAllowed = gameMode === 'puzzle' && !!history && puzzleStatus !== 'solved'/);
  assert.match(board, /ariaLabel="Undo the last move"/);
  assert.match(read("game/ToolButton.tsx"), /min-w-\[52px\] min-h-\[52px\]/, "a 52px touch target");
  // The power-up Undo and the puzzle Undo restore the same snapshot
  assert.equal((board.match(/applyUndoSnapshot\(history\)/g) || []).length, 2);
  const over = read('game/GameOverlays.tsx');
  assert.match(over, /gameMode === 'puzzle' && puzzleStatus === 'failed' && onUndoLastMove/);
  assert.match(over, /Undo last move/);
});
