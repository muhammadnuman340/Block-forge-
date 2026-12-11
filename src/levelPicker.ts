// The game picks the levels (Plan A, decided 10 Dec 2026). There is no stage or puzzle picker:
// Campaign and Puzzle lab always play what these functions choose.
//
// - The next stage (or puzzle) is the first one not cleared yet.
// - Lose the same stage 3 times in a row and it is rebuilt a little easier.
// - Fail the same puzzle twice and the game shows where the first piece goes.
// - When everything is cleared, Campaign picks the stages with the fewest stars (and Puzzle lab
//   the next puzzle in order), starting after the one played last.
// - A saved Campaign game resumes the stage it belongs to.
import {
  CAMPAIGN_STAGE_COUNT,
  PUZZLE_COUNT,
  createCampaignStageConfig,
  createPuzzleDefinition,
  peekIsolatedSession,
  solvePuzzleDefinition,
  type CampaignStageConfig,
  type PuzzleMove,
} from './GameEngine';
import {
  getCampaignLosses,
  getCampaignStage,
  getCampaignStars,
  getPuzzleFails,
  getPuzzleStage,
  isCampaignStageCompleted,
  isPuzzleStageCompleted,
} from './EconomyManager';

export const EASIER_AFTER_LOSSES = 3;
export const PUZZLE_HINT_AFTER_FAILS = 2;

const ls = (): Storage | null => (typeof localStorage !== 'undefined' ? localStorage : null);

/** The stage the game chooses next (ignores saved games; see nextCampaignStageToPlay). */
export function pickNextCampaignStage(storage: Storage | null = ls()): number {
  for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
    if (!isCampaignStageCompleted(s, storage)) return s;
  }
  // Everything cleared: the stages with the fewest stars, starting after the last one played
  let fewest = 3;
  for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) fewest = Math.min(fewest, getCampaignStars(s, storage));
  const last = getCampaignStage(storage);
  for (let k = 1; k <= CAMPAIGN_STAGE_COUNT; k++) {
    const s = ((last - 1 + k) % CAMPAIGN_STAGE_COUNT) + 1;
    if (getCampaignStars(s, storage) === fewest) return s;
  }
  return 1;
}

/** True once every stage is cleared (the game then picks by fewest stars). */
export function isCampaignAllCleared(storage: Storage | null = ls()): boolean {
  for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) if (!isCampaignStageCompleted(s, storage)) return false;
  return true;
}

/** The puzzle the game chooses next: the first unsolved one, or the next in order once all are solved. */
export function pickNextPuzzle(storage: Storage | null = ls()): number {
  for (let s = 1; s <= PUZZLE_COUNT; s++) {
    if (!isPuzzleStageCompleted(s, storage)) return s;
  }
  return (getPuzzleStage(storage) % PUZZLE_COUNT) + 1;
}

/** An uncleared stage lost 3 times in a row is played as its easier version. */
export function isEasierCampaignStage(stage: number, storage: Storage | null = ls()): boolean {
  return !isCampaignStageCompleted(stage, storage) && getCampaignLosses(stage, storage) >= EASIER_AFTER_LOSSES;
}

/** The stage's config as the game will play it now (easier version included). */
export function campaignConfigToPlay(stage: number, gridSize: number, storage: Storage | null = ls()): CampaignStageConfig {
  return createCampaignStageConfig(stage, gridSize, { easier: isEasierCampaignStage(stage, storage) });
}

/**
 * Replay from the map (polish round): a cleared stage can be played again for more stars. The map
 * leaves a one-time request; the next Campaign start plays that stage instead of the game's pick,
 * and anything after it (Next stage) goes back to the game's pick. Only cleared stages qualify.
 */
export const CAMPAIGN_REPLAY_KEY = 'nx_campaign_replay';
export function requestCampaignReplay(stage: number, storage: Storage | null = ls()): boolean {
  if (!storage || !Number.isInteger(stage) || stage < 1 || stage > CAMPAIGN_STAGE_COUNT) return false;
  if (!isCampaignStageCompleted(stage, storage)) return false;
  try { storage.setItem(CAMPAIGN_REPLAY_KEY, String(stage)); return true; } catch { return false; }
}
export function peekCampaignReplay(storage: Storage | null = ls()): number | null {
  if (!storage) return null;
  let raw: string | null = null;
  try { raw = storage.getItem(CAMPAIGN_REPLAY_KEY); } catch { return null; }
  const stage = Number(raw);
  return raw !== null && Number.isInteger(stage) && stage >= 1 && stage <= CAMPAIGN_STAGE_COUNT && isCampaignStageCompleted(stage, storage) ? stage : null;
}
export function takeCampaignReplay(storage: Storage | null = ls()): number | null {
  const stage = peekCampaignReplay(storage);
  try { storage?.removeItem(CAMPAIGN_REPLAY_KEY); } catch { /* storage blocked */ }
  return stage;
}

/**
 * What pressing Play in Campaign starts: a saved game resumes its own stage (saves from before
 * 1.3.0 carry none and keep the stored stage); otherwise the game's pick.
 */
export function nextCampaignStageToPlay(gridSize: number, storage: Storage | null = ls(), gameMode = 'level'): { stage: number; easier: boolean; resumed: boolean } {
  const replay = peekCampaignReplay(storage);
  if (replay) return { stage: replay, easier: false, resumed: false };
  const saved = storage ? peekIsolatedSession(storage, gameMode, gridSize) : null;
  if (saved) {
    const stage = saved.campaignStage ?? getCampaignStage(storage);
    return { stage, easier: saved.campaignEasier === true, resumed: true };
  }
  const stage = pickNextCampaignStage(storage);
  return { stage, easier: isEasierCampaignStage(stage, storage), resumed: false };
}

/** After 2 failed tries the hint shows where the first piece goes (from a real solution). */
export function shouldShowPuzzleHint(stage: number, storage: Storage | null = ls()): boolean {
  return !isPuzzleStageCompleted(stage, storage) && getPuzzleFails(stage, storage) >= PUZZLE_HINT_AFTER_FAILS;
}

const hintCache = new Map<string, PuzzleMove | null>();
/** The first move of a solution of a puzzle on a board size, or null if none was found. */
export function puzzleFirstMove(stage: number, gridSize: number): PuzzleMove | null {
  const key = `${stage}:${gridSize}`;
  if (!hintCache.has(key)) {
    const sol = solvePuzzleDefinition(createPuzzleDefinition(stage, gridSize));
    hintCache.set(key, sol ? sol[0] : null);
  }
  return hintCache.get(key) ?? null;
}
