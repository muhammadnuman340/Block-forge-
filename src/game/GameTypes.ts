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
  holdDelay: number;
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
  inputResponsive: 'High',
  dragSens: 50,
  holdDelay: 50,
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
    inputResponsive: localStorage.getItem('nx_opt_inputResponsive') || 'High',
    dragSens: parseInt(localStorage.getItem('nx_opt_dragSens') || '50', 10),
    holdDelay: parseInt(localStorage.getItem('nx_opt_holdDelay') || '50', 10),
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

export function getTacticalCoachFeedback(stats: MatchStats, overdriveActivations: number): string {
  const efficiency = stats.blocksPlaced > 0 ? Math.round((stats.linesCleared / stats.blocksPlaced) * 100) : 0;
  if (stats.megaClears >= 2) {
    return `Outstanding spatial setup — ${stats.megaClears} Mega Clears! Keep chaining cross-clears during Forge Overdrive for massive multipliers.`;
  }
  if (stats.maxCombo >= 4) {
    return `Strong ${stats.maxCombo}x combo streak! Use the Hold pocket (H) to stash awkward 3×3 or L-pieces until a line is ready.`;
  }
  if (overdriveActivations >= 1) {
    return `You triggered Forge Overdrive ${overdriveActivations}×! Save multi-line clears while Overdrive is active to extend the 1.5× surge.`;
  }
  if (efficiency >= 35) {
    return `Sharp ${efficiency}% clear efficiency. Keep the center 4×4 clear so rare shapes always have landing room.`;
  }
  return 'Keep the center open and align pieces flush along edges to set up back-to-back combo clears and charge Forge Overdrive.';
}
