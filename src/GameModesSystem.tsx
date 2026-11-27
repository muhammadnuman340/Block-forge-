import { getDailySeed } from './PRNG';
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Trophy, Timer, Infinity as InfinityIcon, Zap, 
  Brain, Users, Sparkles, Heart, Shield, Skull, Ghost, Calendar, Flame,
  Lock, ArrowRight, LayoutGrid, Clock, Star, Medal, Cpu, Atom, ChevronLeft,
  Settings, CheckCircle2, AlertTriangle, TrendingUp, BarChart2, Coins, Ticket, Crosshair, ArrowDownCircle, ArrowUpCircle
} from 'lucide-react';
import { audio } from './AudioEngine';
import {
  DNA_MUTATIONS,
  DnaMutationId,
  getSelectedDnaMutation,
  setSelectedDnaMutation,
  getCampaignStage,
  setCampaignStage,
  getPuzzleStage,
  setPuzzleStage,
  getEventTokens,
  spendTickets,
} from './EconomyManager';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type ModeCategory = 'casual' | 'challenge' | 'competitive' | 'other';
type CategoryFilter = 'all' | ModeCategory;

export interface ModeCategorySection {
    id: ModeCategory;
    title: string;
    subtitle: string;
    badge: string;
    isFeaturedSection: boolean;
    accentColor: string;
    borderColor: string;
    modeIds: readonly string[];
}

export const FEATURED_MODE_IDS = [
    'classic',
    'endless',
    'zen',
    'time_attack',
    'survival',
    'level',
    'ghost',
    'event',
    'weekly',
] as const;

export const OTHER_MODE_IDS = [
    'daily',
    'puzzle',
    'dna',
    'hardcore',
] as const;

export const MODE_CATEGORY_SECTIONS: readonly ModeCategorySection[] = [
    {
        id: 'casual',
        title: 'Casual',
        subtitle: 'Pure flow, endless sessions, and relaxed play',
        badge: '3 Featured',
        isFeaturedSection: true,
        accentColor: 'text-cyan-400',
        borderColor: 'border-cyan-500/30',
        modeIds: ['classic', 'endless', 'zen'],
    },
    {
        id: 'challenge',
        title: 'Challenge',
        subtitle: 'High-pressure timers, hazards, and 50-stage progression',
        badge: '3 Featured',
        isFeaturedSection: true,
        accentColor: 'text-orange-400',
        borderColor: 'border-orange-500/30',
        modeIds: ['time_attack', 'survival', 'level'],
    },
    {
        id: 'competitive',
        title: 'Competitive & Events',
        subtitle: 'Pace rivals, seasonal targets, and ranked arenas',
        badge: '3 Featured',
        isFeaturedSection: true,
        accentColor: 'text-amber-400',
        borderColor: 'border-amber-500/30',
        modeIds: ['ghost', 'event', 'weekly'],
    },
    {
        id: 'other',
        title: 'Other Modes',
        subtitle: 'Specialized labs, daily seeds, and extreme rulesets',
        badge: '4 Modes',
        isFeaturedSection: false,
        accentColor: 'text-slate-300',
        borderColor: 'border-white/15',
        modeIds: ['daily', 'puzzle', 'dna', 'hardcore'],
    },
] as const;

export interface ModeProps {
    id: string;
    title: string;
    description: string;
    fullDescription: string;
    icon: any;
    color: string;
    bgGradient: string;
    category: ModeCategory;
    isLocked?: boolean;
    playTime?: string;
    difficulty: number; // 1-5
    tags?: string[];
    featured?: boolean;
    rewards?: { icon: any, label: string, color: string }[];
    onPlay?: () => void;
    // Deep Systems
    rules: string[];
    systems: string[];
    targetAudience?: string;
    entryCost?: { type: 'coins' | 'tickets' | 'free', amount: number };
    timeLeft?: string;
    modifiers?: {name: string, type: 'buff' | 'nerf' | 'neutral'}[];
    boostsAvailable?: { name: string, cost: number }[];
    progression: string[];
    bestScore?: string;
    rank?: string;
}

export const ALL_MODES: ModeProps[] = [
    // Category 1 — Casual (3 Featured Modes: Classic, Endless, Zen)
    {
        id: 'classic',
        title: 'Classic',
        description: 'Endless. Pure. Survive the falling blocks.',
        fullDescription: 'The evergreen puzzle. Drop blocks, clear lines, and chase that high score. No timers, just pure flow state.',
        icon: LayoutGrid,
        color: 'text-blue-400',
        bgGradient: 'from-blue-600/30 to-blue-900/40 border-blue-500/50',
        category: 'casual',
        playTime: '5-15m',
        difficulty: 3,
        tags: ['Endless', 'Base Game'],
        featured: true,
        rules: ['Clear lines', 'Survive grid lock', 'Endless speed ramp'],
        systems: ['Dynamic combo meter', 'Hold piece unlocked', 'T-Spin tracking'],
        progression: ['Bronze / Silver / Gold / Diamond tiers', 'Personal best tracking', 'Lifetime score missions'],
        bestScore: '124,500',
        targetAudience: 'Casual & Mastery',
        entryCost: { type: 'free', amount: 0 },
        boostsAvailable: [ { name: 'Score Multiplier (1.5x)', cost: 50 }, { name: 'Slow Start', cost: 25 } ]
    },
    {
        id: 'endless',
        title: 'Endless',
        description: 'Pure standard blocks. Zero mutations. Infinite flow.',
        fullDescription: 'Uninterrupted classic block placement using standard geometric pieces only—no special bombs or mutators. Pure spatial strategy.',
        icon: InfinityIcon,
        color: 'text-cyan-400',
        bgGradient: 'from-cyan-600/30 to-teal-900/40 border-cyan-500/50',
        category: 'casual',
        playTime: 'Infinite',
        difficulty: 3,
        tags: ['Pure Grid', 'Standard Pieces'],
        featured: true,
        rules: ['Standard pieces only', 'No special mutators', 'Auto-saved session'],
        systems: ['Momentum bonus', 'Combo chains', 'Isolated grid saves'],
        progression: ['Personal best per grid size', 'Lifetime line clear stats'],
        bestScore: '98,400',
        targetAudience: 'Purists & Strategists',
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'zen',
        title: 'Zen',
        description: 'Breathe. No timers, no fail. Just flow.',
        fullDescription: 'Relax and unwind. Infinite undos, soothing palettes, and ambient soundscapes.',
        icon: Sparkles,
        color: 'text-emerald-400',
        bgGradient: 'from-emerald-600/30 to-emerald-900/40 border-emerald-500/50',
        category: 'casual',
        playTime: 'Infinite',
        difficulty: 1,
        tags: ['Relax', 'Undo'],
        featured: true,
        rules: ['No fail state', 'Infinite undo', 'No timers'],
        systems: ['Ambient pulse', 'Soft eye comfort'],
        progression: ['Cosmetic tracking', 'Wellness streaks'],
        entryCost: { type: 'free', amount: 0 }
    },

    // Category 2 — Challenge (3 Featured Modes: Blitz, Survival, Campaign)
    {
        id: 'time_attack',
        title: 'Blitz',
        description: 'Pure adrenaline. 3 minutes. Max score.',
        fullDescription: 'Think fast, drop faster in Blitz 3:00. How high can you score before zero?',
        icon: Timer,
        color: 'text-orange-400',
        bgGradient: 'from-orange-600/30 to-orange-900/40 border-orange-500/50',
        category: 'challenge',
        playTime: '3m',
        difficulty: 4,
        tags: ['Fast Paced', '3:00 Blitz'],
        featured: true,
        rules: ['3 Min Timer', 'Combos pause clock', 'Penalties for gaps'],
        systems: ['Chain clears', 'Fast drop bonuses'],
        progression: ['Daily leaderboard', 'Friends ranking'],
        bestScore: '48,200 (60s)',
        targetAudience: 'Competitive Thrill-Seekers',
        entryCost: { type: 'free', amount: 0 },
        boostsAvailable: [ { name: 'Time Extender (+15s)', cost: 100 } ]
    },
    {
        id: 'survival',
        title: 'Survival',
        description: 'Grid shrinks. Speed rising. Don\'t choke.',
        fullDescription: 'Only for the brave. The board fills with virus hazards and rising pressure. Clear lines fast to vent the gauge.',
        icon: Shield,
        color: 'text-red-400',
        bgGradient: 'from-red-600/30 to-red-900/40 border-red-500/50',
        category: 'challenge',
        playTime: 'Var',
        difficulty: 5,
        tags: ['Pressure', 'Hazards'],
        featured: true,
        rules: ['Trash lines rise', 'Speed skyrockets', 'No hold piece'],
        systems: ['Sudden blackout events', 'Panic meter'],
        progression: ['Survival badges', 'High XP scaling'],
        bestScore: '08:42 Survive Time',
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'level',
        title: 'Campaign',
        description: 'Conquer handcrafted puzzles. Evolve.',
        fullDescription: 'Structured progression. Face unique objectives, clear specific tiles, and battle boss-tiles every 10 stages.',
        icon: Brain,
        color: 'text-fuchsia-400',
        bgGradient: 'from-fuchsia-600/30 to-fuchsia-900/40 border-fuchsia-500/50',
        category: 'challenge',
        playTime: '2m/lvl',
        difficulty: 4,
        tags: ['Progression', '50 Stages'],
        featured: true,
        rules: ['Target scores', 'Break ice tiles', 'Beat the clock'],
        systems: ['Boss levels', 'Unlockable mechanics'],
        progression: ['50 levels per chapter', '1 to 3 Star clears'],
        rank: 'World 4, Stage 12',
        targetAudience: 'Architects & Explorers',
        entryCost: { type: 'free', amount: 0 }
    },

    // Category 3 — Competitive & Events (3 Featured Modes: Ghost Rival, Neon Clash, Tournaments)
    {
        id: 'ghost',
        title: 'Ghost Rival',
        description: 'Race a simulated pace rival. Beat the target score.',
        fullDescription: 'Local Simulated Ghost Rival. Race head-to-head against a deterministic pace bot that scales with elapsed time and turns.',
        icon: Ghost,
        color: 'text-indigo-400',
        bgGradient: 'from-indigo-600/30 to-indigo-900/40 border-indigo-500/50',
        category: 'competitive',
        playTime: '3m',
        difficulty: 4,
        tags: ['Simulated Rival', 'Pace Race'],
        featured: true,
        rules: ['Beat simulated pace bot', 'Zero wait times', 'Live lead/deficit HUD'],
        systems: ['Deterministic pace scaling', 'Turn & time telemetry'],
        progression: ['2.0x XP multiplier', 'Rank tier milestones'],
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'event',
        title: 'Neon Clash',
        description: 'Seasonal event! Explode glowing tiles.',
        fullDescription: 'Limited time modifiers! Neon blocks double your score and award event tokens when cleared.',
        icon: Flame,
        color: 'text-nx-cyan',
        bgGradient: 'from-nx-cyan/30 to-blue-900/40 border-nx-cyan/50',
        category: 'competitive',
        playTime: '5m',
        difficulty: 4,
        tags: ['Limited Time', 'Event'],
        featured: true,
        rules: ['Hit neon targets', 'Avoid dead zones'],
        systems: ['Event pass XP', 'Shiny variants'],
        progression: ['Exclusive cosmetics', 'Event tokens', 'Seasonal titles'],
        targetAudience: 'Collectors & Explorers',
        entryCost: { type: 'free', amount: 0 },
        timeLeft: '12d 04h',
        modifiers: [ { name: 'Neon Blocks', type: 'neutral' }, { name: 'Explosive Clears', type: 'buff' } ]
    },
    {
        id: 'weekly',
        title: 'Tournaments',
        description: 'High stakes arena. Rank up to Elite.',
        fullDescription: 'Spend a ticket to enter the weekly gauntlet. Hunt for rare prestige cosmetics.',
        icon: Trophy,
        color: 'text-amber-500',
        bgGradient: 'from-amber-600/30 to-amber-900/40 border-amber-500/50',
        category: 'competitive',
        playTime: '10m',
        difficulty: 5,
        entryCost: { type: 'tickets', amount: 1 },
        tags: ['Elite', 'Premium'],
        featured: true,
        rules: ['Ticket entry', 'Best score counts', 'Division Cutoffs'],
        systems: ['Bronze to Elite ranks', 'Live leaderboards'],
        progression: ['Premium currency', 'Rare titles'],
        rank: 'Gold Division II',
        targetAudience: 'Hardcore Competitive',
        timeLeft: '3d 10h'
    },

    // Category 4 — Other Modes (4 Modes: Daily Seed, Puzzle Lab, DNA Lab, Hardcore)
    {
        id: 'daily',
        title: 'Daily Seed',
        description: 'One shot. One global puzzle. Show them.',
        fullDescription: 'Everyone plays the exact same RNG seed today. You only get one attempt.',
        icon: Calendar,
        color: 'text-yellow-400',
        bgGradient: 'from-yellow-600/30 to-yellow-900/40 border-yellow-500/50',
        category: 'other',
        playTime: '5m',
        difficulty: 4,
        tags: ['Ranked', 'Daily'],
        featured: false,
        rules: ['Same seed for all', 'One attempt', 'Global ranking'],
        systems: ['Daily modifiers'],
        progression: ['Daily chest', 'Streak rewards', 'Exclusive badges'],
        rank: 'Top 15% Today',
        targetAudience: 'Daily Competitors',
        entryCost: { type: 'free', amount: 0 },
        timeLeft: '14h 22m',
        modifiers: [ { name: 'Mirrored Controls', type: 'nerf' }, { name: 'Double Combo Points', type: 'buff' } ]
    },
    {
        id: 'puzzle',
        title: 'Puzzle Lab',
        description: '3 moves to clear the trap. Pure logic.',
        fullDescription: 'You are given a broken board and 3 specific pieces. Fix it.',
        icon: Brain,
        color: 'text-teal-400',
        bgGradient: 'from-teal-600/30 to-teal-900/40 border-teal-500/50',
        category: 'other',
        playTime: 'Var',
        difficulty: 4,
        tags: ['Strategy', '3 Moves'],
        featured: false,
        rules: ['Exact piece count', 'Clear target rows', 'Zero margin of error'],
        systems: ['Hint systems', 'Replay viewer'],
        progression: ['Smart player badges', 'IQ rating estimation'],
        bestScore: '142 Solved',
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'dna',
        title: 'DNA Lab',
        description: 'Draft rare block mutations. Chaos.',
        fullDescription: 'Draft roguelike upgrades. Heavy blocks, bombs, and massive 6-tile beasts.',
        icon: Atom,
        color: 'text-lime-400',
        bgGradient: 'from-lime-600/30 to-lime-900/40 border-lime-500/50',
        category: 'other',
        playTime: 'Infinite',
        difficulty: 4,
        tags: ['Roguelike', 'Mutations'],
        featured: false,
        rules: ['Draft blocks', 'Stack mutations', 'Survive chaos'],
        systems: ['Magnet logic', 'Bomb impacts'],
        progression: ['Encyclopedia', 'Rare skins', 'Research points'],
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'hardcore',
        title: 'Hardcore',
        description: 'No undo. No hold. Just you and the block.',
        fullDescription: 'The ultimate skill bracket. If you hesitate, you die.',
        icon: Skull,
        color: 'text-rose-500',
        bgGradient: 'from-rose-600/30 to-rose-900/40 border-rose-500/50',
        category: 'other',
        playTime: '2-10m',
        difficulty: 5,
        isLocked: false,
        tags: ['Extreme'],
        featured: false,
        rules: ['No undo', 'No previews', 'Harsh drops'],
        systems: ['Strict RNG', 'Permanent leaderboard'],
        progression: ['Hardcore badges', 'Elite borders', 'Ranked respect'],
        entryCost: { type: 'free', amount: 0 }
    }
];

export function getModesByCategory(category: ModeCategory): ModeProps[] {
    const section = MODE_CATEGORY_SECTIONS.find(s => s.id === category);
    if (!section) return [];
    return section.modeIds
        .map(id => ALL_MODES.find(m => m.id === id))
        .filter((m): m is ModeProps => Boolean(m));
}

export function getCategoryTitle(category: ModeCategory): string {
    return MODE_CATEGORY_SECTIONS.find(s => s.id === category)?.title || category;
}

export default function GameModesSystem({ onPlayGame }: { onPlayGame?: (size: number, mode?: string) => void }) {
    const [activeTab, setActiveTab] = useState<CategoryFilter>('all');
    const [selectedGridSize, setSelectedGridSize] = useState<number>(8);
    const [detailMode, setDetailMode] = useState<ModeProps | null>(null);
    const [selectedDna, setSelectedDna] = useState<DnaMutationId>(() => getSelectedDnaMutation());
    const [campaignStage, setCampaignStageState] = useState<number>(() => getCampaignStage());
    const [puzzleStage, setPuzzleStageState] = useState<number>(() => getPuzzleStage());
    const [eventTokens, setEventTokensState] = useState<number>(() => getEventTokens());
    const [reduceMotion, setReduceMotion] = useState<boolean>(() => {
        if (typeof localStorage === 'undefined') return false;
        return (
            localStorage.getItem('nx_opt_reduceMotion') === 'true' ||
            localStorage.getItem('nx_opt_batterySaver') === 'true' ||
            (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion'))
        );
    });

    React.useEffect(() => {
        const sync = () => {
            setSelectedDna(getSelectedDnaMutation());
            setCampaignStageState(getCampaignStage());
            setPuzzleStageState(getPuzzleStage());
            setEventTokensState(getEventTokens());
            if (typeof localStorage !== 'undefined') {
                setReduceMotion(
                    localStorage.getItem('nx_opt_reduceMotion') === 'true' ||
                    localStorage.getItem('nx_opt_batterySaver') === 'true' ||
                    (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion'))
                );
            }
        };
        window.addEventListener('nx_economy_updated', sync);
        window.addEventListener('nx_settings_updated', sync);
        return () => {
            window.removeEventListener('nx_economy_updated', sync);
            window.removeEventListener('nx_settings_updated', sync);
        };
    }, []);

    const visibleSections = activeTab === 'all'
        ? MODE_CATEGORY_SECTIONS
        : MODE_CATEGORY_SECTIONS.filter(section => section.id === activeTab);

    const featuredSections = visibleSections.filter(section => section.isFeaturedSection);
    const otherSection = visibleSections.find(section => !section.isFeaturedSection) || null;

    const categories: { id: CategoryFilter; label: string; count: number }[] = [
        { id: 'all', label: 'All Categories', count: ALL_MODES.length },
        { id: 'casual', label: 'Casual', count: 3 },
        { id: 'challenge', label: 'Challenge', count: 3 },
        { id: 'competitive', label: 'Competitive & Events', count: 3 },
        { id: 'other', label: 'Other Modes', count: 4 },
    ];

    const GRID_OPTIONS = [
        { size: 6, label: "6x6", desc: "Fast" },
        { size: 8, label: "8x8", desc: "Classic" },
        { size: 10, label: "10x10", desc: "Strategic" },
    ];

    const [ticketError, setTicketError] = useState<string | null>(null);

    const handleModeClick = (mode: ModeProps) => {
        if (mode.isLocked) {
            audio.playInvalid();
            return;
        }
        audio.playTap();
        setTicketError(null);
        setDetailMode(mode);
    };

    if (detailMode) {
        return (
            <div className="flex flex-col h-full w-full bg-[#0a0a0f] text-white overflow-y-auto">
                {/* Detail Header */}
                <div className={cn("px-4 sm:px-8 py-8 sm:py-12 border-b border-white/10 shrink-0 flex flex-col relative overflow-hidden bg-gradient-to-br", detailMode.bgGradient)}>
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
                    <div className="absolute right-[-10%] top-1/2 -translate-y-1/2 opacity-20 pointer-events-none">
                        <detailMode.icon className="w-64 h-64 sm:w-96 sm:h-96" />
                    </div>
                    
                    <div className="relative z-10">
                        <button 
                            onClick={() => { audio.playTap(); setDetailMode(null); }}
                            className="flex items-center gap-2 text-white/50 hover:text-white mb-6 uppercase tracking-widest text-[10px] font-bold transition-colors w-fit px-3 py-1.5 rounded-lg bg-black/40 border border-white/10"
                        >
                            <ChevronLeft className="w-4 h-4" /> Back to Modes
                        </button>

                        <div className="flex items-center gap-4 sm:gap-6 mb-4">
                            <div className={cn(
                                "w-16 h-16 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center shrink-0 shadow-[0_0_30px_rgba(0,0,0,0.5)] border border-white/20 bg-black/60 backdrop-blur-md"
                            )}>
                                <detailMode.icon className={cn("w-8 h-8 sm:w-12 sm:h-12", detailMode.color, "drop-shadow-[0_0_15px_currentColor]")} />
                            </div>
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <h1 className="text-3xl sm:text-4xl font-black italic tracking-widest uppercase drop-shadow-lg text-white">
                                        {detailMode.title}
                                    </h1>
                                </div>
                                <div className="flex flex-wrap gap-2 mt-2">
                                    <span className="text-[10px] uppercase tracking-widest font-bold text-white/70 bg-black/50 px-2.5 py-1 rounded-md border border-white/10">
                                        {getCategoryTitle(detailMode.category)}
                                    </span>
                                    {detailMode.targetAudience && (
                                        <span className="text-[10px] uppercase tracking-widest font-bold text-white/70 bg-black/50 px-2.5 py-1 rounded-md border border-white/10 flex items-center gap-1.5">
                                            <Crosshair className="w-3 h-3" /> {detailMode.targetAudience}
                                        </span>
                                    )}
                                    {detailMode.timeLeft && (
                                        <span className="text-[10px] uppercase tracking-widest font-bold text-orange-400 bg-orange-500/10 px-2.5 py-1 rounded-md border border-orange-500/30 flex items-center gap-1.5">
                                            <Timer className="w-3 h-3" /> Ends in {detailMode.timeLeft}
                                        </span>
                                    )}
                                    {detailMode.playTime && (
                                        <span className="text-[10px] uppercase tracking-widest font-bold text-white/70 bg-black/50 px-2.5 py-1 rounded-md border border-white/10 flex items-center gap-1.5">
                                            <Clock className="w-3 h-3" /> {detailMode.playTime}
                                        </span>
                                    )}
                                    <div className="flex items-center gap-1 text-[10px] font-bold text-white/70 bg-black/50 px-2.5 py-1 rounded border border-white/10">
                                        <span className="uppercase tracking-widest mr-1">Diff</span>
                                        <div className="flex gap-0.5">
                                            {[1,2,3,4,5].map(d => (
                                                <div key={d} className={cn("w-1.5 h-2.5 rounded-sm", d <= detailMode.difficulty ? detailMode.color.replace('text-', 'bg-') : "bg-white/20")} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <p className="text-white/80 text-sm sm:text-base max-w-2xl leading-relaxed mt-4 font-medium backdrop-blur-md p-4 bg-black/20 rounded-xl border border-white/5">
                            {detailMode.fullDescription}
                        </p>
                    </div>
                </div>

                {/* Grid Size & Mode Details */}
                <div className="p-4 sm:p-8 flex flex-col sm:flex-row gap-8">
                    
                    {/* Left Column: Systems */}
                    <div className="flex-1 space-y-8 cursor-default">
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* Personal Best / Rank Badge */}
                            {(detailMode.bestScore || detailMode.rank) && (
                                <div className="bg-[#12121a] rounded-2xl border border-white/10 p-5 flex items-center gap-4">
                                     <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center bg-black border border-white/5", detailMode.color)}>
                                         <Trophy className="w-6 h-6" />
                                     </div>
                                     <div>
                                         <div className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-1">
                                             {detailMode.bestScore ? `Personal Best (${selectedGridSize}x${selectedGridSize})` : 'Current Rank'}
                                         </div>
                                         <div className="text-xl font-black text-white">
                                             {detailMode.bestScore
                                               ? (parseInt(localStorage.getItem(`bestScore_${selectedGridSize}`) || '0', 10) > 0
                                                   ? parseInt(localStorage.getItem(`bestScore_${selectedGridSize}`) || '0', 10).toLocaleString()
                                                   : detailMode.bestScore)
                                               : detailMode.rank}
                                         </div>
                                     </div>
                                </div>
                            )}

                            {/* Analytics Data */}
                            <div className="bg-[#12121a] rounded-2xl border border-white/10 p-5 flex items-center gap-4">
                                 <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-black border border-white/5 text-emerald-400">
                                     <TrendingUp className="w-6 h-6" />
                                 </div>
                                 <div className="flex-1">
                                     <div className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-1 flex justify-between">
                                         <span>Recent Win Rate</span>
                                         <span className="text-emerald-400">68%</span>
                                     </div>
                                     <div className="w-full h-1.5 bg-black rounded-full overflow-hidden">
                                         <div className="h-full bg-emerald-400 w-[68%]" />
                                     </div>
                                 </div>
                            </div>
                        </div>

                        {/* Rules & Mechanics */}
                        <div className="space-y-4">
                            <h3 className="text-xs font-black uppercase tracking-widest text-white/40 flex items-center gap-2">
                                <Settings className="w-4 h-4" /> Core Rules
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 cursor-pointer">
                                {detailMode.rules.map((rule, i) => (
                                    <div key={i} className="group flex items-start gap-3 bg-[#12121a] hover:bg-white/5 p-3 sm:p-4 rounded-xl border border-white/5 hover:border-white/20 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg">
                                        <CheckCircle2 className={cn("w-4 h-4 shrink-0 mt-0.5 transition-transform group-hover:scale-110", detailMode.color)} />
                                        <span className="text-xs sm:text-sm text-white/80 font-medium group-hover:text-white transition-colors">{rule}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Modifiers (If any) */}
                        {detailMode.modifiers && detailMode.modifiers.length > 0 && (
                            <div className="space-y-4">
                                <h3 className="text-xs font-black uppercase tracking-widest text-white/40 flex items-center gap-2">
                                    <Sparkles className="w-4 h-4" /> Active Modifiers
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {detailMode.modifiers.map((mod, i) => (
                                        <div key={i} className="flex items-start gap-3 bg-[#12121a] p-3 sm:p-4 rounded-xl border border-white/5">
                                            {mod.type === 'buff' ? <ArrowUpCircle className="w-4 h-4 text-emerald-400 mt-0.5" /> : 
                                             mod.type === 'nerf' ? <ArrowDownCircle className="w-4 h-4 text-red-400 mt-0.5" /> :
                                             <AlertTriangle className="w-4 h-4 text-nx-cyan mt-0.5" />}
                                            <span className={cn("text-xs sm:text-sm font-medium", mod.type === 'buff' ? 'text-emerald-400' : mod.type === 'nerf' ? 'text-red-400' : 'text-nx-cyan')}>{mod.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Systems */}
                        <div className="space-y-4">
                            <h3 className="text-xs font-black uppercase tracking-widest text-white/40 flex items-center gap-2">
                                <Cpu className="w-4 h-4" /> Depth & Mechanics
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 cursor-pointer">
                                {detailMode.systems.map((sys, i) => (
                                    <div key={i} className="group flex items-start gap-3 bg-[#12121a] hover:bg-white/5 p-3 sm:p-4 rounded-xl border border-white/5 hover:border-white/20 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg">
                                        <AlertTriangle className={cn("w-4 h-4 shrink-0 mt-0.5 transition-transform group-hover:scale-110", detailMode.color)} fill="currentColor" fillOpacity={0.2} />
                                        <span className="text-xs sm:text-sm text-white/80 font-medium group-hover:text-white transition-colors">{sys}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        
                        {/* Progression */}
                        <div className="space-y-4">
                            <h3 className="text-xs font-black uppercase tracking-widest text-white/40 flex items-center gap-2">
                                <Medal className="w-4 h-4" /> Progression & Rewards
                            </h3>
                            <div className="flex flex-wrap gap-2 cursor-pointer">
                                {detailMode.progression.map((prog, i) => (
                                    <span key={i} className="bg-[#12121a] hover:bg-white/10 border border-white/10 hover:border-white/30 px-4 py-2 rounded-lg text-xs font-bold text-white/70 hover:text-white transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
                                        {prog}
                                    </span>
                                ))}
                            </div>
                        </div>

                    </div>

                    {/* Right Column: Pre-game Setup & Start */}
                    <div className="w-full sm:w-[340px] shrink-0 flex flex-col gap-6">
                        
                        <div className="bg-[#12121a] border border-white/10 rounded-2xl p-6 flex flex-col gap-6 sticky top-8">
                            
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-[10px] font-black uppercase tracking-widest text-white/50">Grid Dimensions</h3>
                                    <span className="text-[10px] font-bold text-nx-cyan">{selectedGridSize}x{selectedGridSize}</span>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                    {GRID_OPTIONS.map((opt) => (
                                        <button 
                                            key={opt.size}
                                            onClick={() => { audio.playTap(); setSelectedGridSize(opt.size); }}
                                            className={cn(
                                                "flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border transition-all duration-300",
                                                selectedGridSize === opt.size 
                                                    ? "bg-nx-cyan/20 border-nx-cyan shadow-[0_0_10px_rgba(0,240,255,0.2)] text-nx-cyan" 
                                                    : "bg-black/60 border-white/10 text-white/50 hover:bg-white/5"
                                            )}
                                        >
                                            <span className="text-xs font-black tracking-widest">{opt.label}</span>
                                            <span className="text-[9px] uppercase tracking-wider opacity-70 mt-0.5">{opt.desc}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Mode-Specific Pre-Match Setup (Phase 2) */}
                            {detailMode.id === 'dna' && (
                                <div className="space-y-2.5 bg-black/50 p-3.5 rounded-xl border border-lime-500/30">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-[10px] font-black uppercase tracking-widest text-lime-400">Select DNA Mutation</h3>
                                        <span className="text-[9px] font-bold text-white/50">Active Rule</span>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        {(Object.keys(DNA_MUTATIONS) as DnaMutationId[]).map(mutId => {
                                            const mut = DNA_MUTATIONS[mutId];
                                            const active = selectedDna === mutId;
                                            return (
                                                <button
                                                    key={mutId}
                                                    type="button"
                                                    onClick={() => {
                                                        audio.playTap();
                                                        setSelectedDnaMutation(mutId);
                                                        setSelectedDna(mutId);
                                                    }}
                                                    className={cn(
                                                        "text-left p-2.5 rounded-xl border transition-all",
                                                        active
                                                            ? "bg-lime-500/20 border-lime-400 text-white shadow-[0_0_12px_rgba(163,230,53,0.25)]"
                                                            : "bg-black/40 border-white/10 text-white/60 hover:bg-white/5"
                                                    )}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-black uppercase tracking-wider text-lime-300">{mut.name}</span>
                                                        <span className="text-[9px] font-bold text-lime-400">{mut.scoreMultiplier}x PTS</span>
                                                    </div>
                                                    <p className="text-[10px] text-white/70 mt-0.5 leading-snug">{mut.tagline}</p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {detailMode.id === 'level' && (
                                <div className="space-y-2 bg-black/50 p-3.5 rounded-xl border border-emerald-500/30">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Campaign Stage</span>
                                        <span className="text-xs font-black text-white">Stage {campaignStage} / 50</span>
                                    </div>
                                    <p className="text-[10px] text-white/60">
                                        Target Score: {(800 + (campaignStage - 1) * 450).toLocaleString()} PTS • Ice & Stone Obstacles Active
                                    </p>
                                    <div className="flex gap-1.5 pt-1">
                                        {[1, 2, 3, 4, 5].map(st => (
                                            <button
                                                key={st}
                                                type="button"
                                                onClick={() => {
                                                    audio.playTap();
                                                    setCampaignStage(st);
                                                    setCampaignStageState(st);
                                                }}
                                                className={cn(
                                                    "flex-1 py-1.5 rounded-lg text-[10px] font-black border transition-all",
                                                    campaignStage === st
                                                        ? "bg-emerald-500/25 border-emerald-400 text-emerald-300"
                                                        : "bg-white/5 border-white/10 text-white/50 hover:text-white"
                                                )}
                                            >
                                                S{st}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {detailMode.id === 'puzzle' && (
                                <div className="space-y-2 bg-black/50 p-3.5 rounded-xl border border-indigo-500/30">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Puzzle Lab Stage</span>
                                        <span className="text-xs font-black text-white">Puzzle #{puzzleStage}</span>
                                    </div>
                                    <p className="text-[10px] text-white/60">
                                        Strict 3-Move Budget • Clear all target lines before running out of pieces
                                    </p>
                                    <div className="flex gap-1.5 pt-1">
                                        {[1, 2, 3, 4, 5].map(st => (
                                            <button
                                                key={st}
                                                type="button"
                                                onClick={() => {
                                                    audio.playTap();
                                                    setPuzzleStage(st);
                                                    setPuzzleStageState(st);
                                                }}
                                                className={cn(
                                                    "flex-1 py-1.5 rounded-lg text-[10px] font-black border transition-all",
                                                    puzzleStage === st
                                                        ? "bg-indigo-500/25 border-indigo-400 text-indigo-300"
                                                        : "bg-white/5 border-white/10 text-white/50 hover:text-white"
                                                )}
                                            >
                                                #{st}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {detailMode.id === 'ghost' && (
                                <div className="p-3.5 rounded-xl bg-teal-500/10 border border-teal-500/30 space-y-1">
                                    <div className="text-[10px] font-black uppercase tracking-widest text-teal-300 flex items-center gap-1.5">
                                        <Ghost className="w-3.5 h-3.5" /> Local Simulated Ghost Rival
                                    </div>
                                    <p className="text-[10px] text-white/70 leading-snug">
                                        Compete against a deterministic local simulated pace bot. Live lead/deficit HUD updates after every turn and second.
                                    </p>
                                </div>
                            )}

                            {detailMode.id === 'event' && (
                                <div className="p-3.5 rounded-xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-between">
                                    <div>
                                        <div className="text-[10px] font-black uppercase tracking-widest text-pink-400">Neon Clash Tokens</div>
                                        <div className="text-[10px] text-white/60">Clear glowing 2x2 board zones for +5 Tokens</div>
                                    </div>
                                    <div className="text-lg font-black text-pink-300">{eventTokens}</div>
                                </div>
                            )}

                            {detailMode.id === 'hardcore' && (
                                <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 space-y-1">
                                    <div className="text-[10px] font-black uppercase tracking-widest text-rose-400 flex items-center gap-1.5">
                                        <Skull className="w-3.5 h-3.5" /> Hardcore Restrictions Active
                                    </div>
                                    <p className="text-[10px] text-white/80 leading-snug">
                                        • Ghost Placement Preview Disabled • All Power-Ups Locked • Fatal Draining Momentum Bar • 2x Score Multiplier
                                    </p>
                                </div>
                            )}

                            {/* Entry Cost */}
                            <div className="flex items-center justify-between p-3 rounded-lg bg-black/60 border border-white/5">
                                <span className="text-[10px] font-black uppercase tracking-widest text-white/50">Entry Cost</span>
                                {!detailMode.entryCost || detailMode.entryCost.type === 'free' ? (
                                    <span className="text-xs font-bold text-emerald-400">FREE</span>
                                ) : (
                                    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/5 border border-white/10">
                                        <span className="text-xs font-bold text-white">{detailMode.entryCost.amount}</span>
                                        {detailMode.entryCost.type === 'coins' ? <Coins className="w-3.5 h-3.5 text-yellow-400" /> : <Ticket className="w-3.5 h-3.5 text-amber-500" />}
                                    </div>
                                )}
                            </div>

                            {/* Recommended Loadout / Hint */}
                            <div className="p-4 bg-black/40 rounded-xl border border-white/5 text-center">
                                <h4 className="text-[10px] uppercase font-bold tracking-widest text-white/40 mb-2">Director's Tip</h4>
                                <p className="text-xs text-white/60 italic">
                                    {detailMode.category === 'casual' ? 'Take your time. Focus on building dense clusters before clearing.' : 
                                     detailMode.category === 'challenge' ? 'Keep the center open and chain line clears to manage rising pressure and timers.' :
                                     detailMode.category === 'competitive' ? (detailMode.id === 'weekly' ? 'Score high within 3 minutes.' : 'Speed is everything. Memorize the next queue.') : 
                                     detailMode.id === 'hardcore' ? 'One mistake ends the run. Play defensive.' : 'Plan each placement carefully and master the active ruleset!'}
                                </p>
                            </div>

                            {ticketError && (
                                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-bold text-center">
                                    {ticketError}
                                </div>
                            )}

                            <button 
                                disabled={detailMode.id === 'daily' && !!localStorage.getItem('nx_daily_played_' + getDailySeed())}
                                onClick={() => {
                                    if (detailMode.id === 'daily' && !!localStorage.getItem('nx_daily_played_' + getDailySeed())) return;
                                    
                                    if (detailMode.id === 'weekly') {
                                         if (!spendTickets(1)) {
                                              audio.playInvalid();
                                              setTicketError('Not enough tournament tickets! Purchase or win tickets to enter.');
                                              return;
                                         }
                                    }
                                    
                                    audio.playTap();
                                    if (onPlayGame) onPlayGame(selectedGridSize, detailMode.id);
                                }}
                                className={cn(
                                    "w-full min-h-[48px] py-4 rounded-xl flex items-center justify-center gap-3 transition-all duration-300 transform active:scale-95 text-black border shadow-[0_0_30px_rgba(0,240,255,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                                    "bg-nx-cyan border-nx-cyan hover:bg-[#00e0ff]",
                                    detailMode.color === 'text-orange-400' && "bg-orange-400 border-orange-400 hover:bg-orange-300 shadow-[0_0_30px_rgba(251,146,60,0.3)]",
                                    detailMode.color === 'text-red-400' && "bg-red-500 border-red-500 hover:bg-red-400 shadow-[0_0_30px_rgba(239,68,68,0.3)] text-white",
                                    detailMode.color === 'text-fuchsia-400' && "bg-fuchsia-400 border-fuchsia-400 hover:bg-fuchsia-300 shadow-[0_0_30px_rgba(232,121,249,0.3)]",
                                    detailMode.color === 'text-rose-500' && "bg-rose-600 border-rose-600 hover:bg-rose-500 shadow-[0_0_30px_rgba(225,29,72,0.3)] text-white",
                                    detailMode.color === 'text-amber-500' && "bg-amber-400 border-amber-400 hover:bg-amber-300 shadow-[0_0_30px_rgba(251,191,36,0.3)]"
                                )}
                            >
                                <Play className="w-6 h-6 fill-current" />
                                {detailMode.id === 'daily' && !!localStorage.getItem('nx_daily_played_' + getDailySeed()) ? (
                                     <span className="text-sm font-black uppercase tracking-widest">COMPLETED TODAY</span>
                                ) : detailMode.id === 'weekly' ? (
                                     <span className="text-sm font-black uppercase tracking-widest">ENTER TOURNAMENT (1 TICKET)</span>
                                ) : (
                                     <span className="text-sm font-black uppercase tracking-widest">Start Session ({selectedGridSize}x{selectedGridSize})</span>
                                )}
                            </button>

                        </div>

                    </div>
                </div>
            </div>
        );
    }

    const renderModeCard = (mode: ModeProps, idx: number, isFeaturedSectionCard: boolean) => (
        <motion.div
            key={mode.id}
            data-mode-id={mode.id}
            data-mode-category={mode.category}
            role="button"
            tabIndex={mode.isLocked ? -1 : 0}
            aria-disabled={Boolean(mode.isLocked)}
            aria-label={`${mode.title} (${getCategoryTitle(mode.category)}) — ${mode.description}`}
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
            transition={
                reduceMotion
                    ? { duration: 0 }
                    : {
                          delay: idx * 0.04,
                          type: 'spring',
                          stiffness: 220,
                          damping: 22,
                      }
            }
            whileHover={
                reduceMotion || mode.isLocked
                    ? undefined
                    : {
                          scale: 1.01,
                          x: 4,
                          transition: { duration: 0.18 },
                      }
            }
            whileTap={reduceMotion || mode.isLocked ? undefined : { scale: 0.98 }}
            onClick={() => handleModeClick(mode)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleModeClick(mode);
                }
            }}
            className={cn(
                "relative overflow-hidden rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row gap-4 transition-all duration-300 group cursor-pointer min-h-[88px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nx-cyan",
                mode.isLocked ? "bg-black/80 border-white/5 opacity-70 cursor-not-allowed" : mode.bgGradient,
                !mode.isLocked && "hover:shadow-[0_0_20px_rgba(255,255,255,0.06)]"
            )}
        >
            {/* Featured Ribbon for the 9 Featured Modes across the first 3 categories */}
            {isFeaturedSectionCard && mode.featured && !mode.isLocked && (
                <div className="absolute top-0 right-0 bg-nx-cyan text-black text-[9px] font-black uppercase tracking-widest px-8 py-1 rotate-45 translate-x-6 translate-y-3 shadow-lg z-20">
                    Featured
                </div>
            )}

            {/* Background Pattern */}
            <div className="absolute right-[-10%] top-1/2 -translate-y-1/2 opacity-10 group-hover:scale-110 transition-transform duration-700 pointer-events-none">
                <mode.icon className="w-40 h-40 sm:w-48 sm:h-48" />
            </div>

            {/* Icon Box */}
            <div className={cn(
                "w-14 h-14 sm:w-18 sm:h-18 rounded-xl flex items-center justify-center shrink-0 shadow-lg border relative z-10",
                mode.isLocked ? "bg-black border-white/10" : "bg-black/50 border-white/20 backdrop-blur-sm"
            )}>
                {mode.isLocked ? (
                    <Lock className="w-7 h-7 text-white/30" />
                ) : (
                    <mode.icon className={cn("w-7 h-7 sm:w-9 sm:h-9", mode.color, "drop-shadow-[0_0_8px_currentColor]")} />
                )}
            </div>

            {/* Info */}
            <div className="flex-1 flex flex-col justify-center relative z-10 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                    <h3 className={cn(
                        "text-lg sm:text-xl font-black italic tracking-widest drop-shadow-md truncate",
                        mode.isLocked ? "text-white/40" : "text-white"
                    )}>
                        {mode.title}
                    </h3>
                    {mode.isLocked && (
                        <span className="bg-red-500/20 text-red-400 text-[9px] px-1.5 py-0.5 rounded border border-red-500/30 uppercase font-bold tracking-widest whitespace-nowrap">Level 20 Req</span>
                    )}
                </div>

                <p className={cn("text-xs sm:text-sm font-medium leading-relaxed max-w-lg mb-3", mode.isLocked ? "text-white/30" : "text-white/75")}>
                    {mode.description}
                </p>

                {/* Tags & Difficulty */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mt-auto">
                    {mode.playTime && (
                        <div className="flex items-center gap-1 text-[10px] sm:text-xs font-bold text-white/60 bg-black/40 px-2 py-1 rounded border border-white/5">
                            <Clock className="w-3.5 h-3.5" />
                            {mode.playTime}
                        </div>
                    )}
                    
                    {!mode.isLocked && (
                        <div className="flex items-center gap-1 text-[10px] sm:text-xs font-bold text-white/60 bg-black/40 px-2 py-1 rounded border border-white/5" title={`Difficulty: ${mode.difficulty}/5`}>
                            <span className="uppercase tracking-widest mr-0.5 hidden xxs:inline">Diff</span>
                            <div className="flex gap-0.5">
                                {[1, 2, 3, 4, 5].map(d => (
                                    <div key={d} className={cn("w-1.5 h-2.5 rounded-sm", d <= mode.difficulty ? mode.color.replace('text-', 'bg-') : "bg-white/10")} />
                                ))}
                            </div>
                        </div>
                    )}

                    {mode.entryCost && mode.entryCost.type !== 'free' && (
                        <div className="flex items-center gap-1 text-[10px] sm:text-xs font-bold text-amber-400 bg-amber-500/10 px-2 py-1 rounded border border-amber-500/20">
                            {mode.entryCost.type === 'coins' ? <Coins className="w-3.5 h-3.5" /> : <Ticket className="w-3.5 h-3.5" />}
                            {mode.entryCost.amount}
                        </div>
                    )}
                    {mode.tags?.map(tag => (
                        <span key={tag} className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-white/50 border border-white/10 bg-white/5 px-2 py-1 rounded">
                            {tag}
                        </span>
                    ))}

                    {!mode.isLocked && (
                        <div className="flex items-center gap-1.5 ml-auto border border-white/5 bg-black/40 px-2.5 py-1 rounded-lg">
                            <span className="text-[8px] sm:text-[9px] text-white/35 uppercase font-black tracking-widest">Rewards</span>
                            {mode.category === 'casual' && <><Star className="w-3.5 h-3.5 text-yellow-500" /><span className="text-[10px] font-bold text-yellow-500">XP</span></>}
                            {mode.category === 'challenge' && <><Zap className="w-3.5 h-3.5 text-orange-400" /><span className="text-[10px] font-bold text-orange-400">Coins + XP</span></>}
                            {mode.category === 'competitive' && <><Trophy className="w-3.5 h-3.5 text-amber-500" /><span className="text-[10px] font-bold text-amber-500">Rank + Tokens</span></>}
                            {mode.category === 'other' && <><Sparkles className="w-3.5 h-3.5 text-fuchsia-400" /><span className="text-[10px] font-bold text-fuchsia-400">Mastery</span></>}
                        </div>
                    )}
                </div>
            </div>

            {/* Info Button Arrow (Desktop) */}
            {!mode.isLocked && (
                <div className="hidden sm:flex items-center justify-center pl-4 relative z-10 w-16">
                    <div className={cn(
                        "w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all duration-300",
                        "group-hover:bg-white group-hover:border-white group-hover:scale-110 flex-col",
                        mode.color.replace('text-', 'border-')
                    )}>
                        <ArrowRight className={cn("w-5 h-5 transition-colors duration-300", mode.color, "group-hover:text-black")} />
                        <span className={cn("text-[6px] uppercase font-black tracking-widest transition-colors duration-300", mode.color, "group-hover:text-black")}>View</span>
                    </div>
                </div>
            )}
        </motion.div>
    );

    return (
        <div className="flex flex-col h-full w-full bg-[#0a0a0f] text-white overflow-hidden pb-12 sm:pb-0">
            {/* Header */}
            <div className="px-4 py-4 sm:py-5 bg-gradient-to-b from-[#1a1a24] to-[#0a0a0f] border-b border-white/5 shrink-0 flex flex-col gap-2 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-nx-cyan/10 blur-[60px] rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2" />
                
                <div className="flex flex-wrap justify-between items-center gap-2 z-10">
                    <h1 className="text-2xl sm:text-3xl font-black italic tracking-widest uppercase flex items-center gap-2 drop-shadow-md">
                        <LayoutGrid className="w-6 h-6 sm:w-8 sm:h-8 text-nx-cyan" />
                        Play Modes
                    </h1>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-white/60 bg-white/5 border border-white/10 px-2.5 py-1 rounded-full">
                        <span className="text-nx-cyan">13 Modes</span>
                        <span>•</span>
                        <span>9 Featured</span>
                        <span>•</span>
                        <span>4 Other</span>
                    </div>
                </div>
            </div>

            {/* Category Filter Navigation */}
            <div
                role="navigation"
                aria-label="Mode Categories"
                className="px-3 lg:px-4 py-2 sm:py-2.5 bg-[#0a0a0f] border-b border-white/5 shrink-0 overflow-x-auto no-scrollbar flex gap-2"
            >
                {categories.map(cat => (
                    <button
                        key={cat.id}
                        type="button"
                        aria-pressed={activeTab === cat.id}
                        aria-label={`Filter by ${cat.label} (${cat.count} modes)`}
                        onClick={() => { audio.playMenuHover(); setActiveTab(cat.id); }}
                        className={cn(
                            "min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-all border shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nx-cyan",
                            activeTab === cat.id 
                                ? "bg-nx-cyan border-nx-cyan text-black shadow-[0_0_10px_rgba(0,240,255,0.3)]" 
                                : "bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10 relative"
                        )}
                    >
                        <span>{cat.label}</span>
                        <span className={cn(
                            "text-[10px] font-mono px-1.5 py-0.5 rounded-full",
                            activeTab === cat.id ? "bg-black/20 text-black" : "bg-black/40 text-white/50"
                        )}>
                            {cat.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* Structured 4-Category Modes List */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-7 relative z-0">
                {/* Featured Categories (1. Casual, 2. Challenge, 3. Competitive & Events — 3 Featured Modes Each) */}
                {featuredSections.map((section) => {
                    const sectionModes = getModesByCategory(section.id);
                    return (
                        <section
                            key={section.id}
                            data-category-section={section.id}
                            aria-labelledby={`mode-category-heading-${section.id}`}
                            className="flex flex-col gap-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2 px-1 border-b border-white/10 pb-2">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2
                                            id={`mode-category-heading-${section.id}`}
                                            className={cn("text-sm sm:text-base font-black uppercase tracking-[0.18em]", section.accentColor)}
                                        >
                                            {section.title}
                                        </h2>
                                        <span className={cn(
                                            "text-[9px] font-mono font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-white/5 border",
                                            section.borderColor,
                                            section.accentColor
                                        )}>
                                            {section.badge}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-white/50 font-medium mt-0.5">
                                        {section.subtitle}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-3.5">
                                {sectionModes.map((mode, idx) => renderModeCard(mode, idx, true))}
                            </div>
                        </section>
                    );
                })}

                {/* Separate 4th Category Section — Other Modes (Daily Seed, Puzzle Lab, DNA Lab, Hardcore) */}
                {otherSection && (
                    <section
                        key={otherSection.id}
                        data-category-section={otherSection.id}
                        aria-labelledby="mode-category-heading-other"
                        className="flex flex-col gap-3 pt-4 border-t-2 border-white/10 bg-white/[0.02] rounded-2xl p-3 sm:p-4"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1 border-b border-white/10 pb-2.5">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2
                                        id="mode-category-heading-other"
                                        className="text-sm sm:text-base font-black uppercase tracking-[0.18em] text-slate-200"
                                    >
                                        {otherSection.title}
                                    </h2>
                                    <span className="text-[9px] font-mono font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-white/5 border border-white/15 text-slate-300">
                                        {otherSection.badge}
                                    </span>
                                </div>
                                <p className="text-[11px] text-white/50 font-medium mt-0.5">
                                    {otherSection.subtitle}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3.5">
                            {getModesByCategory('other').map((mode, idx) => renderModeCard(mode, idx, false))}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}

