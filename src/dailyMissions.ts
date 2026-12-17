// Daily missions that track real play. Progress is counted when a game ends and
// resets at midnight UTC, the same moment as the daily reward and Daily challenge.
import { addPowerUp, claimIdempotentReward, hasForgePass } from './EconomyManager';

export type MissionTier = 'standard' | 'bonus' | 'premium' | 'event';
export type RewardType = 'coins' | 'xp' | 'powerup' | 'shards' | 'chest';
type Metric = 'lines' | 'games' | 'powerUps' | 'bestCombo' | 'dailyDone';

export interface Mission {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  tier: MissionTier;
  rewardType: RewardType;
  rewardAmount: number;
  completed: boolean;
  claimed: boolean;
  /** UTC day (YYYY-MM-DD) the mission belongs to */
  day?: string;
  /** Needs the Forge pass to claim */
  needsPass?: boolean;
}

interface MissionDef extends Omit<Mission, 'progress' | 'completed' | 'claimed' | 'day'> {
  metric: Metric;
}

export const MISSION_DEFS: MissionDef[] = [
  { id: 'm1', title: 'Line clearer', description: 'Clear 20 lines in any mode.', metric: 'lines', target: 20, tier: 'standard', rewardType: 'coins', rewardAmount: 200 },
  { id: 'm2', title: 'Warm up', description: 'Finish 3 games.', metric: 'games', target: 3, tier: 'standard', rewardType: 'xp', rewardAmount: 150 },
  { id: 'm3', title: 'Power user', description: 'Use 2 power-ups.', metric: 'powerUps', target: 2, tier: 'standard', rewardType: 'powerup', rewardAmount: 1 },
  { id: 'm4', title: 'Combo run', description: 'Reach a combo of 5 in one game.', metric: 'bestCombo', target: 5, tier: 'bonus', rewardType: 'shards', rewardAmount: 5 },
  { id: 'm5', title: 'Full set', description: 'Claim all 3 daily missions. Needs the Forge pass.', metric: 'dailyDone', target: 3, tier: 'premium', rewardType: 'chest', rewardAmount: 10, needsPass: true },
];

export interface DailyProgress {
  day: string;
  lines: number;
  games: number;
  powerUps: number;
  bestCombo: number;
}

const PROGRESS_KEY = 'nx_daily_mission_progress';
const STREAK_KEY = 'nx_mission_streak';

const defaultStorage = (): Storage | null => (typeof localStorage !== 'undefined' ? localStorage : null);
export const utcDay = (now: number = Date.now()) => new Date(now).toISOString().slice(0, 10);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

export function getDailyProgress(storage: Storage | null = defaultStorage(), now: number = Date.now()): DailyProgress {
  const day = utcDay(now);
  const empty: DailyProgress = { day, lines: 0, games: 0, powerUps: 0, bestCombo: 0 };
  try {
    const raw = JSON.parse(storage?.getItem(PROGRESS_KEY) || 'null');
    if (!raw || raw.day !== day) return empty;
    return { day, lines: num(raw.lines), games: num(raw.games), powerUps: num(raw.powerUps), bestCombo: num(raw.bestCombo) };
  } catch {
    return empty;
  }
}

/** Called once when a game ends. */
export function recordDailyProgress(
  game: { linesCleared: number; maxCombo: number; powerUpsUsed: number },
  storage: Storage | null = defaultStorage(),
  now: number = Date.now()
): DailyProgress {
  const p = getDailyProgress(storage, now);
  const next: DailyProgress = {
    day: p.day,
    lines: p.lines + num(game.linesCleared),
    games: p.games + 1,
    powerUps: p.powerUps + num(game.powerUpsUsed),
    bestCombo: Math.max(p.bestCombo, num(game.maxCombo)),
  };
  try {
    storage?.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: progress for this game is lost */
  }
  return next;
}

const claimKey = (day: string, id: string) => `mission_${day}_${id}`;
const isClaimed = (storage: Storage | null, day: string, id: string) => {
  try {
    return storage?.getItem(`nx_claimed_reward_${claimKey(day, id)}`) === 'true';
  } catch {
    return false;
  }
};

export function buildMissions(storage: Storage | null = defaultStorage(), now: number = Date.now()): Mission[] {
  const p = getDailyProgress(storage, now);
  const dailyDone = MISSION_DEFS.filter(d => d.tier === 'standard' && isClaimed(storage, p.day, d.id)).length;
  const values: Record<Metric, number> = { lines: p.lines, games: p.games, powerUps: p.powerUps, bestCombo: p.bestCombo, dailyDone };
  return MISSION_DEFS.map(({ metric, ...def }) => {
    const value = values[metric];
    return {
      ...def,
      day: p.day,
      progress: Math.min(def.target, value),
      completed: value >= def.target,
      claimed: isClaimed(storage, p.day, def.id),
    };
  });
}

export function claimMissionReward(mission: Mission): boolean {
  if (!mission || !mission.completed || mission.claimed) return false;
  if (mission.needsPass && !hasForgePass()) return false;
  const key = mission.day ? claimKey(mission.day, mission.id) : `mission_${mission.id}`;
  const already = (r: { claimed: boolean; reason?: string }) => r.claimed || r.reason === 'Reward already claimed';
  if (mission.rewardType === 'coins') return already(claimIdempotentReward(key, 'coins', mission.rewardAmount));
  if (mission.rewardType === 'xp') return already(claimIdempotentReward(key, 'xp', mission.rewardAmount));
  if (mission.rewardType === 'powerup') {
    const res = claimIdempotentReward(key, 'gems', mission.rewardAmount);
    if (res.claimed) addPowerUp('hammer', mission.rewardAmount);
    return already(res);
  }
  // shards and chests are paid out as gems
  return already(claimIdempotentReward(key, 'gems', mission.rewardAmount));
}

/** Days in a row on which all 3 daily missions were claimed. */
export function getMissionStreak(storage: Storage | null = defaultStorage(), now: number = Date.now()): number {
  try {
    const raw = JSON.parse(storage?.getItem(STREAK_KEY) || 'null');
    if (!raw || typeof raw.last !== 'string') return 0;
    const today = utcDay(now);
    const yesterday = utcDay(now - 86_400_000);
    return raw.last === today || raw.last === yesterday ? num(raw.count) : 0;
  } catch {
    return 0;
  }
}

/** Call after a claim; counts today once all 3 daily missions are claimed. */
export function updateMissionStreak(storage: Storage | null = defaultStorage(), now: number = Date.now()): number {
  const today = utcDay(now);
  const allClaimed = MISSION_DEFS.filter(d => d.tier === 'standard').every(d => isClaimed(storage, today, d.id));
  if (!allClaimed) return getMissionStreak(storage, now);
  try {
    const raw = JSON.parse(storage?.getItem(STREAK_KEY) || 'null');
    if (raw?.last === today) return num(raw.count);
    const count = raw?.last === utcDay(now - 86_400_000) ? num(raw.count) + 1 : 1;
    storage?.setItem(STREAK_KEY, JSON.stringify({ last: today, count }));
    return count;
  } catch {
    return 0;
  }
}

export function msUntilUtcMidnight(now: number = Date.now()): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - now;
}
