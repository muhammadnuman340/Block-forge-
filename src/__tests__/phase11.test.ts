import test from 'node:test';
import assert from 'node:assert/strict';
import { claimDailyLoginReward, getDailyStreakState, STREAK_GRACE_MS, getModeBestScore, updateModeBestScore } from '../EconomyManager';
import { createCampaignStageConfig, getRandomBlocks, createEmptyGrid, canPlaceBlock, BASE_SHAPES, EXTRA_SHAPES, startGentleDeals, stopGentleDeals, getGentleTraysLeft, isGentleStartEligible, GENTLE_TRAYS_PER_GAME } from '../GameEngine';
import { setUsePRNG } from '../PRNG';
import { getLifetimeStats, recordFinishedGame, formatPlayTime, getRecentGames, addRecentGame, HISTORY_MAX } from '../lifetimeStats';
import { getPlayerName, setPlayerName, playerInitials, DEFAULT_PLAYER_NAME, PLAYER_NAME_MAX } from '../playerName';
import { campaignTargetScore } from '../game/CampaignMap';
import { REAL_MONEY_STORE_ENABLED } from '../PremiumShop';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  key(i: number) { return Array.from(this.map.keys())[i] ?? null; }
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) { this.map.set(k, String(v)); }
  removeItem(k: string) { this.map.delete(k); }
}

test('Phase 11: daily streak state follows real claims and the 48-hour rule', () => {
  const store = new MemoryStorage();
  assert.deepEqual(getDailyStreakState(store), { day: 1, claimedToday: false, lapsed: false });

  assert.equal(claimDailyLoginReward(1, 'coins', 500, store).claimed, true);
  const afterClaim = getDailyStreakState(store);
  assert.equal(afterClaim.claimedToday, true);
  assert.equal(afterClaim.day, 2, 'next claim counts as day 2');

  // Claimed yesterday (inside the grace window): streak continues
  store.setItem('nx_last_claim_date', String(Date.now() - 26 * 60 * 60 * 1000));
  assert.deepEqual(getDailyStreakState(store), { day: 2, claimedToday: false, lapsed: false });

  // Past the grace window: streak shows as restarted at day 1
  store.setItem('nx_last_claim_date', String(Date.now() - STREAK_GRACE_MS - 60_000));
  assert.deepEqual(getDailyStreakState(store), { day: 1, claimedToday: false, lapsed: true });
});

test('Phase 11: lifetime stats add up across finished games and survive bad data', () => {
  const store = new MemoryStorage();
  assert.deepEqual(getLifetimeStats(store), { gamesPlayed: 0, linesCleared: 0, bestCombo: 0, secondsPlayed: 0, longestGame: 0 });
  recordFinishedGame({ linesCleared: 6, maxCombo: 3, seconds: 95 }, store);
  const two = recordFinishedGame({ linesCleared: 4, maxCombo: 2, seconds: 30 }, store);
  assert.deepEqual(two, { gamesPlayed: 2, linesCleared: 10, bestCombo: 3, secondsPlayed: 125, longestGame: 95 });
  store.setItem('nx_lifetime_stats', '{not json');
  assert.equal(getLifetimeStats(store).gamesPlayed, 0, 'corrupt data falls back to zeros');
  assert.equal(formatPlayTime(45), '45s');
  assert.equal(formatPlayTime(125), '2m');
  assert.equal(formatPlayTime(3 * 3600 + 5 * 60), '3h 5m');
});

test('Phase 11: player name defaults to Player, trims, caps length and makes initials', () => {
  const store = new MemoryStorage();
  assert.equal(getPlayerName(store), DEFAULT_PLAYER_NAME);
  assert.equal(setPlayerName('   Numan    Khan   ', store), 'Numan Khan');
  assert.equal(getPlayerName(store), 'Numan Khan');
  assert.equal(setPlayerName('x'.repeat(40), store).length, PLAYER_NAME_MAX);
  assert.equal(setPlayerName('   ', store), DEFAULT_PLAYER_NAME, 'blank names fall back to Player');
  assert.equal(playerInitials('Numan Khan'), 'NK');
  assert.equal(playerInitials('Player'), 'PL');
});

test('Phase 11: campaign map shows the same target score the engine plays', () => {
  for (let stage = 1; stage <= 50; stage++) {
    assert.equal(campaignTargetScore(stage), createCampaignStageConfig(stage).targetScore, `stage ${stage}`);
  }
});

test('Phase 11: real-money store stays off until billing is connected', () => {
  assert.equal(REAL_MONEY_STORE_ENABLED, false);
});

test('Phase 11: seeded runs use only classic shapes; normal play can deal the new ones', () => {
  const key = (g: number[][]) => JSON.stringify(g);
  const base = new Set(BASE_SHAPES.map(s => key(s.grid)));
  const extra = new Set(EXTRA_SHAPES.map(s => key(s.grid)));
  assert.equal(EXTRA_SHAPES.length, 10);
  for (const g of extra) assert.equal(base.has(g), false, 'extra shapes are new, not duplicates');

  const grid = createEmptyGrid(8);
  setUsePRNG(true, 20261128);
  try {
    for (let i = 0; i < 200; i++) {
      for (const b of getRandomBlocks(3, grid, true)) assert.equal(extra.has(key(b.grid)), false, 'seeded run dealt a new shape');
    }
  } finally {
    setUsePRNG(false);
  }
  let sawExtra = false;
  for (let i = 0; i < 400 && !sawExtra; i++) {
    sawExtra = getRandomBlocks(3, grid, true).some(b => extra.has(key(b.grid)));
  }
  assert.equal(sawExtra, true, 'normal play should deal the new shapes');
});

test('Phase 11: each mode keeps its own best; the old shared record moves to Endless once', () => {
  const store = new MemoryStorage();
  store.setItem('bestScore_8', '5000'); // record from before per-mode bests
  assert.equal(getModeBestScore('endless', 8, store), 5000, 'old record becomes the Endless best');
  assert.equal(getModeBestScore('zen', 8, store), 0, 'other modes start fresh');

  assert.equal(updateModeBestScore('zen', 8, 90000, store), true);
  assert.equal(getModeBestScore('endless', 8, store), 5000, 'a long Zen run does not change the Endless best');
  assert.equal(store.getItem('bestScore_8'), '90000', 'overall best for the board still updates');

  assert.equal(updateModeBestScore('time_attack', 8, 1200, store), true, 'Blitz can set its own best');
  assert.equal(updateModeBestScore('time_attack', 8, 900, store), false, 'lower score is not a best');
  assert.equal(getModeBestScore('campaign', 8, store), getModeBestScore('level', 8, store), 'campaign is an alias of level');
  assert.equal(getModeBestScore('endless', 10, store), 0, 'board sizes are separate');
});

test('Phase 11: match history keeps the newest games first and caps the list', () => {
  const store = new MemoryStorage();
  assert.deepEqual(getRecentGames(store), []);
  for (let i = 1; i <= HISTORY_MAX + 5; i++) {
    addRecentGame({ mode: 'endless', gridSize: 8, score: i * 10, linesCleared: i, maxCombo: 1, seconds: 60, at: i, isNewBest: false }, store);
  }
  const games = getRecentGames(store);
  assert.equal(games.length, HISTORY_MAX);
  assert.equal(games[0].score, (HISTORY_MAX + 5) * 10, 'newest first');
  store.setItem('nx_recent_games', '{broken');
  assert.deepEqual(getRecentGames(store), [], 'corrupt history is ignored');
});

test('Phase 11: normal play never deals a tray where nothing fits while the board has room', () => {
  // Board full except one empty cell: only a 1x1 piece can fit
  const grid = createEmptyGrid(8).map(row => row.map(() => 1));
  grid[3][4] = 0;
  const fits = (b: any) => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (canPlaceBlock(grid, b, r, c)) return true; return false; };
  for (let i = 0; i < 150; i++) {
    const tray = getRandomBlocks(3, grid, false, 0);
    assert.equal(tray.length, 3);
    assert.equal(tray.some(fits), true, `deal ${i} had no piece that fits`);
  }
});

test('Phase 11: new players get a gentle start in casual modes only, then normal pieces', () => {
  const area = (g: number[][]) => g.flat().filter(Boolean).length;
  const isGentle = (g: number[][]) => area(g) <= 4 && g.length <= 3 && g[0].length <= 3;
  assert.equal(isGentleStartEligible('endless', 0), true);
  assert.equal(isGentleStartEligible('endless', 3), false, 'only the first 3 games');
  assert.equal(isGentleStartEligible('hardcore', 0), false, 'never in hard or competitive modes');
  assert.equal(isGentleStartEligible('daily', 0), false);

  const grid = createEmptyGrid(8);
  try {
    startGentleDeals('classic', 0);
    for (let tray = 0; tray < GENTLE_TRAYS_PER_GAME; tray++) {
      for (const b of getRandomBlocks(3, grid, true)) assert.equal(isGentle(b.grid), true, `tray ${tray} dealt a big piece`);
    }
    assert.equal(getGentleTraysLeft(), 0, 'gentle trays are used up after the opening');
    let sawBig = false;
    for (let i = 0; i < 300 && !sawBig; i++) sawBig = getRandomBlocks(3, grid, true).some(b => !isGentle(b.grid));
    assert.equal(sawBig, true, 'normal pieces return after the opening');

    startGentleDeals('time_attack', 0);
    assert.equal(getGentleTraysLeft(), 0, 'Blitz gets no gentle start');
  } finally {
    stopGentleDeals();
  }
});

test('Phase 12: daily missions count real finished games, reset at midnight UTC, and streak only on full days', async () => {
  const { buildMissions, recordDailyProgress, getMissionStreak, updateMissionStreak, utcDay } = await import('../dailyMissions');
  const store = new MemoryStorage();
  const day1 = Date.UTC(2026, 10, 27, 10, 0);
  const day2 = day1 + 86_400_000;

  // A fresh install starts at zero (it used to start at 14/20 with a 4-day streak)
  assert.equal(buildMissions(store, day1).every(m => m.progress === 0 && !m.completed), true);
  assert.equal(getMissionStreak(store, day1), 0);

  recordDailyProgress({ linesCleared: 12, maxCombo: 3, powerUpsUsed: 1 }, store, day1);
  recordDailyProgress({ linesCleared: 9, maxCombo: 5, powerUpsUsed: 1 }, store, day1);
  const m = Object.fromEntries(buildMissions(store, day1).map(x => [x.id, x]));
  assert.equal(m.m1.progress, 20, 'progress is capped at the target');
  assert.equal(m.m1.completed, true);
  assert.equal(m.m2.progress, 2);
  assert.equal(m.m3.completed, true);
  assert.equal(m.m4.completed, true, '×5 combo reached');

  // Next day: everything starts again
  assert.equal(buildMissions(store, day2).every(x => x.progress === 0), true);

  // Streak needs all 3 daily missions claimed that day
  const claim = (now: number, ids: string[]) => ids.forEach(id => store.setItem(`nx_claimed_reward_mission_${utcDay(now)}_${id}`, 'true'));
  claim(day1, ['m1', 'm2']);
  assert.equal(updateMissionStreak(store, day1), 0);
  claim(day1, ['m3']);
  assert.equal(updateMissionStreak(store, day1), 1);
  claim(day2, ['m1', 'm2', 'm3']);
  assert.equal(updateMissionStreak(store, day2), 2);
  assert.equal(getMissionStreak(store, day2 + 3 * 86_400_000), 0, 'a missed day resets the streak');
});

test('Phase 12: achievements show real progress from play, not preset values', async () => {
  const { rehydrateAchievements } = await import('../AchievementsSystem');
  const store = new MemoryStorage();
  const fresh = rehydrateAchievements(null, store);
  assert.equal(fresh.some(a => a.state !== 'locked'), false, 'nothing is unlocked on a fresh install');
  assert.equal(fresh.filter(a => a.progress > 0 && a.id !== 'pr2' && a.id !== 'cl1').length, 0);

  recordFinishedGame({ linesCleared: 55, maxCombo: 6, seconds: 620 }, store);
  store.setItem('nx_best_score', '1200');
  const after = Object.fromEntries(rehydrateAchievements(null, store).map(a => [a.id, a]));
  assert.equal(after.sk2.state, 'unlocked', '50 lines cleared');
  assert.equal(after.cb1.state, 'unlocked', '×5 combo');
  assert.equal(after.sk3.state, 'unlocked', '10-minute game');
  assert.equal(after.sc1.state, 'unlocked', '1,000 points');
  assert.equal(after.sc2.state, 'locked');
  assert.equal(after.sc2.progress, 1200);
});
