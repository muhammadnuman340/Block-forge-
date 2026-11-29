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

export function getRankTier(s: number): RankTierInfo {
  if (s >= 500000) return { name: 'LEGEND', color: 'text-red-500', glow: 'shadow-[0_0_15px_rgba(239,68,68,0.8)]', bg: 'bg-red-500/10' };
  if (s >= 200000) return { name: 'MASTER', color: 'text-yellow-400', glow: 'shadow-[0_0_15px_rgba(250,204,21,0.8)]', bg: 'bg-yellow-400/10' };
  if (s >= 100000) return { name: 'DIAMOND', color: 'text-cyan-400', glow: 'shadow-[0_0_15px_rgba(34,211,238,0.8)]', bg: 'bg-cyan-400/10' };
  if (s >= 60000) return { name: 'PLATINUM', color: 'text-emerald-400', glow: 'shadow-[0_0_15px_rgba(52,211,153,0.8)]', bg: 'bg-emerald-400/10' };
  if (s >= 30000) return { name: 'GOLD', color: 'text-amber-400', glow: 'shadow-[0_0_10px_rgba(251,191,36,0.6)]', bg: 'bg-amber-400/10' };
  if (s >= 10000) return { name: 'SILVER', color: 'text-slate-300', glow: 'shadow-[0_0_10px_rgba(203,213,225,0.6)]', bg: 'bg-slate-300/10' };
  return { name: 'BRONZE', color: 'text-orange-400', glow: 'shadow-none', bg: 'bg-orange-900/20' };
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
