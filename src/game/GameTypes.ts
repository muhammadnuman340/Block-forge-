export interface GameSettings {
  leftHanded: boolean;
  oneHandMode: boolean;
  batterySaver: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  simpleUI: boolean;
  gridContrast: boolean;
  confirmRestart: boolean;
  comboPopups: boolean;
  reducedFlashing: boolean;
  inputResponsive: string;
  dragSens: number;
  idleHint: boolean;
  continueOnLaunch: boolean;
}

export interface MatchStats {
  linesCleared: number;
  blocksPlaced: number;
  maxCombo: number;
  megaClears: number;
  isNewBest: boolean;
}

export interface FloatingCallout {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  /** Signboard moment: first line at poster size, centred on screen (board clear, new rank). */
  poster?: boolean;
}

export interface RankTierInfo {
  name: string;
  color: string;
  glow: string;
  bg: string;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  leftHanded: false,
  oneHandMode: false,
  batterySaver: false,
  reduceMotion: false,
  highContrast: false,
  simpleUI: false,
  gridContrast: false,
  confirmRestart: true,
  comboPopups: true,
  reducedFlashing: false,
  inputResponsive: 'Fast',
  dragSens: 50,
  idleHint: false,
  continueOnLaunch: false,
};

export function loadGameSettings(): GameSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_GAME_SETTINGS };
  return {
    leftHanded: localStorage.getItem('nx_opt_leftHanded') === 'true',
    oneHandMode: localStorage.getItem('nx_opt_oneHandMode') === 'true',
    batterySaver: localStorage.getItem('nx_opt_batterySaver') === 'true',
    reduceMotion:
      localStorage.getItem('nx_opt_reduceMotion') === 'true' ||
      (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion')),
    highContrast: localStorage.getItem('nx_opt_highContrast') === 'true',
    simpleUI: localStorage.getItem('nx_opt_simpleUI') === 'true',
    gridContrast: localStorage.getItem('nx_opt_gridContrast') === 'true',
    confirmRestart: localStorage.getItem('nx_opt_confirmRestart') !== 'false',
    comboPopups: localStorage.getItem('nx_opt_comboPopups') !== 'false',
    reducedFlashing: localStorage.getItem('nx_opt_reducedFlashing') === 'true',
    // Older saves used Standard / High / Ultra
    inputResponsive: ({ Standard: 'Smooth', Relaxed: 'Smooth', High: 'Fast', Ultra: 'Instant' } as Record<string, string>)[localStorage.getItem('nx_opt_inputResponsive') || 'Fast'] ?? (localStorage.getItem('nx_opt_inputResponsive') || 'Fast'),
    dragSens: parseInt(localStorage.getItem('nx_opt_dragSens') || '50', 10),
    idleHint: localStorage.getItem('nx_opt_idleHint') === 'true',
    continueOnLaunch: localStorage.getItem('nx_opt_autoContinue') === 'true',
  };
}

/** Score badges for a single game. Shown in the HUD and on game over, explained in How to play. */
export const RANK_TIERS: { name: string; minScore: number }[] = [
  { name: 'Legend', minScore: 500000 },
  { name: 'Master', minScore: 200000 },
  { name: 'Diamond', minScore: 100000 },
  { name: 'Platinum', minScore: 60000 },
  { name: 'Gold', minScore: 30000 },
  { name: 'Silver', minScore: 10000 },
  { name: 'Bronze', minScore: 0 },
];

/** Badge for a best score and how far the next one is. Same tiers as the in-game badge. */
export function getRankProgress(score: number): { tier: string; nextLabel: string } {
  const idx = RANK_TIERS.findIndex(t => score >= t.minScore);
  const tier = RANK_TIERS[idx] ?? RANK_TIERS[RANK_TIERS.length - 1];
  const next = idx > 0 ? RANK_TIERS[idx - 1] : null;
  return { tier: tier.name, nextLabel: next ? `${(next.minScore - score).toLocaleString()} points to ${next.name}` : 'Top badge' };
}

export function getRankTier(s: number): RankTierInfo {
  const tier = RANK_TIERS.find(t => s >= t.minScore) ?? RANK_TIERS[RANK_TIERS.length - 1];
  return { name: tier.name, color: 'text-ink', glow: '', bg: '' };
}

/** One short, true tip for the game-over screen. Only suggests tools the mode allows. */
export function getTacticalCoachFeedback(stats: MatchStats, overdriveActivations: number, gameMode: string = 'classic'): string {
  const holdAllowed = !['hardcore', 'daily', 'weekly', 'puzzle'].includes(gameMode);
  const efficiency = stats.blocksPlaced > 0 ? Math.round((stats.linesCleared / stats.blocksPlaced) * 100) : 0;
  if (stats.megaClears >= 2) {
    return `${stats.megaClears} big multi-line clears. Lining up gaps across rows and columns sets up more of them.`;
  }
  if (stats.maxCombo >= 4) {
    return holdAllowed
      ? `A ×${stats.maxCombo} combo. Use Hold to keep an awkward piece back until a line is ready.`
      : `A ×${stats.maxCombo} combo. Keep a row or column nearly full so the next piece can finish it.`;
  }
  if (overdriveActivations >= 1 && gameMode !== 'hardcore') {
    return `You filled the power meter ${overdriveActivations}×. Its ×1.5 score lasts 3 moves, so clear lines straight after.`;
  }
  if (efficiency >= 35) {
    return `${efficiency}% of your pieces cleared a line. Keeping the middle open leaves room for big pieces.`;
  }
  return 'Keep the middle of the board open and fill along the edges first, so big pieces always have room.';
}
