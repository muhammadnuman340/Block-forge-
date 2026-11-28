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

// Shown first on the modes screen: the simplest way in, a daily habit, and progression.
export const START_HERE_MODE_IDS = ['classic', 'daily', 'level'] as const;

export const MODE_CATEGORY_SECTIONS: readonly ModeCategorySection[] = [
    {
        id: 'casual',
        title: 'Casual',
        subtitle: 'Pure flow, endless sessions, and relaxed play',
        badge: '3 Featured',
        isFeaturedSection: true,
        accentColor: 'text-ink',
        borderColor: 'border-line',
        modeIds: ['classic', 'endless', 'zen'],
    },
    {
        id: 'challenge',
        title: 'Challenge',
        subtitle: 'High-pressure timers, hazards, and 50-stage progression',
        badge: '3 Featured',
        isFeaturedSection: true,
        accentColor: 'text-ink',
        borderColor: 'border-line',
        modeIds: ['time_attack', 'survival', 'level'],
    },
    {
        id: 'competitive',
        title: 'Competitive & Events',
        subtitle: 'Pace rivals, seasonal targets, and ranked arenas',
        badge: '3 Featured',
        isFeaturedSection: true,
        accentColor: 'text-ink',
        borderColor: 'border-line',
        modeIds: ['ghost', 'event', 'weekly'],
    },
    {
        id: 'other',
        title: 'Other Modes',
        subtitle: 'Specialized labs, daily seeds, and extreme rulesets',
        badge: '4 Modes',
        isFeaturedSection: false,
        accentColor: 'text-ink',
        borderColor: 'border-line',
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
        description: 'Place pieces, clear lines, beat your best score. No timer.',
        fullDescription: 'The evergreen puzzle. Drop blocks, clear lines, and chase that high score. No timers, just pure flow state.',
        icon: LayoutGrid,
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        description: 'Classic rules that keep going as long as pieces fit.',
        fullDescription: 'Uninterrupted classic block placement using standard geometric pieces only—no special bombs or mutators. Pure spatial strategy.',
        icon: InfinityIcon,
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        description: 'No timer and no game over. Play at your own pace.',
        fullDescription: 'Relax and unwind. Infinite undos, soothing palettes, and ambient soundscapes.',
        icon: Sparkles,
        color: 'text-success',
        bgGradient: 'border-success',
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
        description: 'Score as much as you can in 3 minutes.',
        fullDescription: 'Think fast, drop faster in Blitz 3:00. How high can you score before zero?',
        icon: Timer,
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        description: 'Pressure builds each turn. Clear lines to hold it back.',
        fullDescription: 'Only for the brave. The board fills with virus hazards and rising pressure. Clear lines fast to vent the gauge.',
        icon: Shield,
        color: 'text-danger',
        bgGradient: 'border-danger',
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
        description: 'Stages with targets and obstacles. Clear one to unlock the next.',
        fullDescription: 'Structured progression. Face unique objectives, clear specific tiles, and battle boss-tiles every 10 stages.',
        icon: Brain,
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        description: 'Seasonal event: clear the marked tiles for bonus tokens.',
        fullDescription: 'Limited time modifiers! Neon blocks double your score and award event tokens when cleared.',
        icon: Flame,
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        description: 'A weekly score challenge. Entry uses tournament tickets.',
        fullDescription: 'Spend a ticket to enter the weekly gauntlet. Hunt for rare prestige cosmetics.',
        icon: Trophy,
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        description: 'Everyone gets the same pieces today. One try per day.',
        fullDescription: 'Everyone plays the exact same RNG seed today. You only get one attempt.',
        icon: Calendar,
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        description: 'Clear the board in 3 moves. A logic puzzle.',
        fullDescription: 'You are given a broken board and 3 specific pieces. Fix it.',
        icon: Brain,
        color: 'text-ink',
        bgGradient: 'border-ink',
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
        description: 'Pick a rule change, like bigger combos or double coins, and play with it.',
        fullDescription: 'Draft roguelike upgrades. Heavy blocks, bombs, and massive 6-tile beasts.',
        icon: Atom,
        color: 'text-success',
        bgGradient: 'border-success',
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
        description: 'No undo, no hold, no power-ups. Double score.',
        fullDescription: 'The ultimate skill bracket. If you hesitate, you die.',
        icon: Skull,
        color: 'text-danger',
        bgGradient: 'border-danger',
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
    // Phone-first: three modes up front, the other ten behind 'More modes'
    const [showMoreModes, setShowMoreModes] = useState<boolean>(false);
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
            <div className="flex flex-col h-full w-full bg-surface text-ink overflow-y-auto">
                {/* Detail Header */}
                <div className={cn("px-4 sm:px-8 py-8 sm:py-12 border-b border-line shrink-0 flex flex-col relative overflow-hidden", detailMode.bgGradient)}>
                    <div className="absolute inset-0 bg-surface-soft" />
                    <div className="absolute right-[-10%] top-1/2 -translate-y-1/2 opacity-20 pointer-events-none">
                        <detailMode.icon className="w-64 h-64 sm:w-96 sm:h-96" />
                    </div>
                    
                    <div className="relative z-10">
                        <button 
                            onClick={() => { audio.playTap(); setDetailMode(null); }}
                            className="flex items-center gap-2 text-ink-muted hover:text-ink mb-6 text-[13px] font-bold transition-colors w-fit px-3 py-1.5 rounded-lg bg-surface-soft border border-line"
                        >
                            <ChevronLeft className="w-4 h-4" /> Back to Modes
                        </button>

                        <div className="flex items-center gap-4 sm:gap-6 mb-4">
                            <div className={cn(
                                "w-16 h-16 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center shrink-0 border border-line-strong bg-surface"
                            )}>
                                <detailMode.icon className={cn("w-8 h-8 sm:w-12 sm:h-12", detailMode.color, "")} />
                            </div>
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <h1 className="text-3xl sm:text-4xl font-black text-ink">
                                        {detailMode.title}
                                    </h1>
                                </div>
                                <div className="flex flex-wrap gap-2 mt-2">
                                    <span className="text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded-md border border-line">
                                        {getCategoryTitle(detailMode.category)}
                                    </span>
                                    {detailMode.targetAudience && (
                                        <span className="text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded-md border border-line flex items-center gap-1.5">
                                            <Crosshair className="w-3 h-3" /> {detailMode.targetAudience}
                                        </span>
                                    )}
                                    {detailMode.timeLeft && (
                                        <span className="text-[13px] font-bold text-ink bg-accent-soft px-2.5 py-1 rounded-md border border-line flex items-center gap-1.5">
                                            <Timer className="w-3 h-3" /> Ends in {detailMode.timeLeft}
                                        </span>
                                    )}
                                    {detailMode.playTime && (
                                        <span className="text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded-md border border-line flex items-center gap-1.5">
                                            <Clock className="w-3 h-3" /> {detailMode.playTime}
                                        </span>
                                    )}
                                    <div className="flex items-center gap-1 text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded border border-line">
                                        <span className="mr-1">Diff</span>
                                        <div className="flex gap-0.5">
                                            {[1,2,3,4,5].map(d => (
                                                <div key={d} className={cn("w-1.5 h-2.5 rounded-sm", d <= detailMode.difficulty ? detailMode.color.replace('text-', 'bg-') : "bg-surface-soft")} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <p className="text-ink text-sm sm:text-base max-w-2xl leading-relaxed mt-4 font-medium p-4 bg-surface-soft rounded-xl border border-line">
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
                                <div className="bg-surface rounded-2xl border border-line p-5 flex items-center gap-4">
                                     <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center bg-surface border border-line", detailMode.color)}>
                                         <Trophy className="w-6 h-6" />
                                     </div>
                                     <div>
                                         <div className="text-[13px] font-bold text-ink-muted mb-1">
                                             {detailMode.bestScore ? `Personal Best (${selectedGridSize}x${selectedGridSize})` : 'Current Rank'}
                                         </div>
                                         <div className="text-xl font-black text-ink">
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
                            <div className="bg-surface rounded-2xl border border-line p-5 flex items-center gap-4">
                                 <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-surface border border-line text-success">
                                     <TrendingUp className="w-6 h-6" />
                                 </div>
                                 <div className="flex-1">
                                     <div className="text-[13px] font-bold text-ink-muted mb-1 flex justify-between">
                                         <span>Recent Win Rate</span>
                                         <span className="text-success">68%</span>
                                     </div>
                                     <div className="w-full h-1.5 bg-surface rounded-full overflow-hidden">
                                         <div className="h-full bg-success w-[68%]" />
                                     </div>
                                 </div>
                            </div>
                        </div>

                        {/* Rules & Mechanics */}
                        <div className="space-y-4">
                            <h3 className="text-xs font-black text-ink-muted flex items-center gap-2">
                                <Settings className="w-4 h-4" /> Core Rules
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 cursor-pointer">
                                {detailMode.rules.map((rule, i) => (
                                    <div key={i} className="group flex items-start gap-3 bg-surface hover:bg-surface-soft p-3 sm:p-4 rounded-xl border border-line hover:border-line-strong transition-all duration-300 hover:scale-[1.02]">
                                        <CheckCircle2 className={cn("w-4 h-4 shrink-0 mt-0.5 transition-transform group-hover:scale-110", detailMode.color)} />
                                        <span className="text-xs sm:text-sm text-ink font-medium group-hover:text-ink transition-colors">{rule}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Modifiers (If any) */}
                        {detailMode.modifiers && detailMode.modifiers.length > 0 && (
                            <div className="space-y-4">
                                <h3 className="text-xs font-black text-ink-muted flex items-center gap-2">
                                    <Sparkles className="w-4 h-4" /> Active Modifiers
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {detailMode.modifiers.map((mod, i) => (
                                        <div key={i} className="flex items-start gap-3 bg-surface p-3 sm:p-4 rounded-xl border border-line">
                                            {mod.type === 'buff' ? <ArrowUpCircle className="w-4 h-4 text-success mt-0.5" /> : 
                                             mod.type === 'nerf' ? <ArrowDownCircle className="w-4 h-4 text-danger mt-0.5" /> :
                                             <AlertTriangle className="w-4 h-4 text-ink mt-0.5" />}
                                            <span className={cn("text-xs sm:text-sm font-medium", mod.type === 'buff' ? 'text-success' : mod.type === 'nerf' ? 'text-danger' : 'text-ink')}>{mod.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Systems */}
                        <div className="space-y-4">
                            <h3 className="text-xs font-black text-ink-muted flex items-center gap-2">
                                <Cpu className="w-4 h-4" /> Depth & Mechanics
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 cursor-pointer">
                                {detailMode.systems.map((sys, i) => (
                                    <div key={i} className="group flex items-start gap-3 bg-surface hover:bg-surface-soft p-3 sm:p-4 rounded-xl border border-line hover:border-line-strong transition-all duration-300 hover:scale-[1.02]">
                                        <AlertTriangle className={cn("w-4 h-4 shrink-0 mt-0.5 transition-transform group-hover:scale-110", detailMode.color)} fill="currentColor" fillOpacity={0.2} />
                                        <span className="text-xs sm:text-sm text-ink font-medium group-hover:text-ink transition-colors">{sys}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        
                        {/* Progression */}
                        <div className="space-y-4">
                            <h3 className="text-xs font-black text-ink-muted flex items-center gap-2">
                                <Medal className="w-4 h-4" /> Progression & Rewards
                            </h3>
                            <div className="flex flex-wrap gap-2 cursor-pointer">
                                {detailMode.progression.map((prog, i) => (
                                    <span key={i} className="bg-surface hover:bg-surface-soft border border-line hover:border-line-strong px-4 py-2 rounded-lg text-xs font-bold text-ink hover:text-ink transition-all duration-300 hover:-translate-y-1">
                                        {prog}
                                    </span>
                                ))}
                            </div>
                        </div>

                    </div>

                    {/* Right Column: Pre-game Setup & Start */}
                    <div className="w-full sm:w-[340px] shrink-0 flex flex-col gap-6">
                        
                        <div className="bg-surface border border-line rounded-2xl p-6 flex flex-col gap-6 sticky top-8">
                            
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-[13px] font-black text-ink-muted">Grid Dimensions</h3>
                                    <span className="text-[13px] font-bold text-ink">{selectedGridSize}x{selectedGridSize}</span>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                    {GRID_OPTIONS.map((opt) => (
                                        <button 
                                            key={opt.size}
                                            onClick={() => { audio.playTap(); setSelectedGridSize(opt.size); }}
                                            className={cn(
                                                "flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border transition-all duration-300",
                                                selectedGridSize === opt.size 
                                                    ? "bg-surface-soft border-ink text-ink" 
                                                    : "bg-surface border-line text-ink-muted hover:bg-surface-soft"
                                            )}
                                        >
                                            <span className="text-xs font-black">{opt.label}</span>
                                            <span className="text-[13px] opacity-70 mt-0.5">{opt.desc}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Mode-Specific Pre-Match Setup (Phase 2) */}
                            {detailMode.id === 'dna' && (
                                <div className="space-y-2.5 bg-surface-soft p-3.5 rounded-xl border border-line">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-[13px] font-black text-success">Select DNA Mutation</h3>
                                        <span className="text-[13px] font-bold text-ink-muted">Active Rule</span>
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
                                                            ? "bg-success/10 border-success text-ink"
                                                            : "bg-surface-soft border-line text-ink-muted hover:bg-surface-soft"
                                                    )}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-black text-success">{mut.name}</span>
                                                        <span className="text-[13px] font-bold text-success">{mut.scoreMultiplier}x PTS</span>
                                                    </div>
                                                    <p className="text-[13px] text-ink mt-0.5 leading-snug">{mut.tagline}</p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {detailMode.id === 'level' && (
                                <div className="space-y-2 bg-surface-soft p-3.5 rounded-xl border border-line">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[13px] font-black text-success">Campaign Stage</span>
                                        <span className="text-xs font-black text-ink">Stage {campaignStage} / 50</span>
                                    </div>
                                    <p className="text-[13px] text-ink-muted">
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
                                                    "flex-1 py-1.5 rounded-lg text-[13px] font-black border transition-all",
                                                    campaignStage === st
                                                        ? "bg-success/10 border-success text-success"
                                                        : "bg-surface-soft border-line text-ink-muted hover:text-ink"
                                                )}
                                            >
                                                S{st}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {detailMode.id === 'puzzle' && (
                                <div className="space-y-2 bg-surface-soft p-3.5 rounded-xl border border-line">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[13px] font-black text-ink">Puzzle Lab Stage</span>
                                        <span className="text-xs font-black text-ink">Puzzle #{puzzleStage}</span>
                                    </div>
                                    <p className="text-[13px] text-ink-muted">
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
                                                    "flex-1 py-1.5 rounded-lg text-[13px] font-black border transition-all",
                                                    puzzleStage === st
                                                        ? "bg-surface-soft border-ink text-ink"
                                                        : "bg-surface-soft border-line text-ink-muted hover:text-ink"
                                                )}
                                            >
                                                #{st}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {detailMode.id === 'ghost' && (
                                <div className="p-3.5 rounded-xl bg-surface-soft border border-line space-y-1">
                                    <div className="text-[13px] font-black text-ink flex items-center gap-1.5">
                                        <Ghost className="w-3.5 h-3.5" /> Local Simulated Ghost Rival
                                    </div>
                                    <p className="text-[13px] text-ink leading-snug">
                                        Compete against a deterministic local simulated pace bot. Live lead/deficit HUD updates after every turn and second.
                                    </p>
                                </div>
                            )}

                            {detailMode.id === 'event' && (
                                <div className="p-3.5 rounded-xl bg-surface-soft border border-line flex items-center justify-between">
                                    <div>
                                        <div className="text-[13px] font-black text-ink">Neon Clash Tokens</div>
                                        <div className="text-[13px] text-ink-muted">Clear glowing 2x2 board zones for +5 Tokens</div>
                                    </div>
                                    <div className="text-lg font-black text-ink">{eventTokens}</div>
                                </div>
                            )}

                            {detailMode.id === 'hardcore' && (
                                <div className="p-3.5 rounded-xl bg-danger/10 border border-line space-y-1">
                                    <div className="text-[13px] font-black text-danger flex items-center gap-1.5">
                                        <Skull className="w-3.5 h-3.5" /> Hardcore Restrictions Active
                                    </div>
                                    <p className="text-[13px] text-ink leading-snug">
                                        • Ghost Placement Preview Disabled • All Power-Ups Locked • Fatal Draining Momentum Bar • 2x Score Multiplier
                                    </p>
                                </div>
                            )}

                            {/* Entry Cost */}
                            <div className="flex items-center justify-between p-3 rounded-lg bg-surface border border-line">
                                <span className="text-[13px] font-black text-ink-muted">Entry Cost</span>
                                {!detailMode.entryCost || detailMode.entryCost.type === 'free' ? (
                                    <span className="text-xs font-bold text-success">Free</span>
                                ) : (
                                    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-soft border border-line">
                                        <span className="text-xs font-bold text-ink">{detailMode.entryCost.amount}</span>
                                        {detailMode.entryCost.type === 'coins' ? <Coins className="w-3.5 h-3.5 text-ink" /> : <Ticket className="w-3.5 h-3.5 text-ink" />}
                                    </div>
                                )}
                            </div>

                            {/* Recommended Loadout / Hint */}
                            <div className="p-4 bg-surface-soft rounded-xl border border-line text-center">
                                <h4 className="text-[13px] font-bold text-ink-muted mb-2">Director's Tip</h4>
                                <p className="text-xs text-ink-muted ">
                                    {detailMode.category === 'casual' ? 'Take your time. Focus on building dense clusters before clearing.' : 
                                     detailMode.category === 'challenge' ? 'Keep the center open and chain line clears to manage rising pressure and timers.' :
                                     detailMode.category === 'competitive' ? (detailMode.id === 'weekly' ? 'Score high within 3 minutes.' : 'Speed is everything. Memorize the next queue.') : 
                                     detailMode.id === 'hardcore' ? 'One mistake ends the run. Play defensive.' : 'Plan each placement carefully and master the active ruleset!'}
                                </p>
                            </div>

                            {ticketError && (
                                <div className="p-3 rounded-xl bg-danger/10 border border-line text-danger text-xs font-bold text-center">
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
                                    "w-full min-h-[48px] py-4 rounded-xl flex items-center justify-center gap-3 transition-all duration-300 transform active:scale-95 text-ink border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-strong",
                                    "bg-ink border-ink hover:bg-ink hover:text-ink hover:text-white",
                                    detailMode.color === 'text-ink' && "bg-accent border-ink hover:bg-accent",
                                    detailMode.color === 'text-danger' && "bg-danger border-danger hover:bg-danger text-white hover:text-ink hover:text-white",
                                    detailMode.color === 'text-ink' && "bg-ink border-ink hover:bg-ink hover:text-ink hover:text-white",
                                    detailMode.color === 'text-danger' && "bg-danger border-danger hover:bg-danger text-white hover:text-ink hover:text-white",
                                    detailMode.color === 'text-ink' && "bg-accent border-ink hover:bg-accent"
                                )}
                            >
                                <Play className="w-6 h-6 fill-current" />
                                {detailMode.id === 'daily' && !!localStorage.getItem('nx_daily_played_' + getDailySeed()) ? (
                                     <span className="text-sm font-black">Completed today</span>
                                ) : detailMode.id === 'weekly' ? (
                                     <span className="text-sm font-black">Enter tournament (1 ticket)</span>
                                ) : (
                                     <span className="text-sm font-black">Start Session ({selectedGridSize}x{selectedGridSize})</span>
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
                "relative overflow-hidden rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row gap-4 transition-all duration-300 group cursor-pointer min-h-[88px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink",
                mode.isLocked ? "bg-surface border-line opacity-70 cursor-not-allowed" : "bg-surface border-line hover:border-ink",
                !mode.isLocked && ""
            )}
        >

            {/* Icon Box */}
            <div className={cn(
                "w-14 h-14 sm:w-18 sm:h-18 rounded-xl flex items-center justify-center shrink-0 border relative z-10",
                mode.isLocked ? "bg-surface border-line" : "bg-surface-soft border-line-strong"
            )}>
                {mode.isLocked ? (
                    <Lock className="w-7 h-7 text-ink-muted" />
                ) : (
                    <mode.icon className="w-7 h-7 sm:w-8 sm:h-8 text-ink" />
                )}
            </div>

            {/* Info */}
            <div className="flex-1 flex flex-col justify-center relative z-10 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                    <h3 className={cn(
                        "font-display text-lg sm:text-xl font-extrabold truncate",
                        mode.isLocked ? "text-ink-muted" : "text-ink"
                    )}>
                        {mode.title}
                    </h3>
                    {mode.isLocked && (
                        <span className="bg-danger/10 text-danger text-[13px] px-1.5 py-0.5 rounded border border-line font-bold whitespace-nowrap">Level 20 Req</span>
                    )}
                </div>

                <p className={cn("text-xs sm:text-sm font-medium leading-relaxed max-w-lg mb-3", mode.isLocked ? "text-ink-muted" : "text-ink")}>
                    {mode.description}
                </p>

                {/* Tags & Difficulty */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mt-auto">
                    {mode.playTime && (
                        <div className="flex items-center gap-1 text-[13px] font-bold text-ink-muted bg-surface-soft px-2 py-1 rounded border border-line">
                            <Clock className="w-3.5 h-3.5" />
                            {mode.playTime}
                        </div>
                    )}
                    
                    {!mode.isLocked && (
                        <div className="flex items-center gap-1 text-[13px] font-bold text-ink-muted bg-surface-soft px-2 py-1 rounded border border-line" title={`Difficulty: ${mode.difficulty}/5`}>
                            <span className="sr-only">Difficulty</span>
                            <div className="flex gap-0.5">
                                {[1, 2, 3, 4, 5].map(d => (
                                    <div key={d} className={cn("w-1.5 h-2.5 rounded-sm", d <= mode.difficulty ? "bg-ink" : "bg-line")} />
                                ))}
                            </div>
                        </div>
                    )}

                    {mode.entryCost && mode.entryCost.type !== 'free' && (
                        <div className="flex items-center gap-1 text-[13px] font-bold text-ink bg-accent-soft px-2 py-1 rounded border border-line">
                            {mode.entryCost.type === 'coins' ? <Coins className="w-3.5 h-3.5" /> : <Ticket className="w-3.5 h-3.5" />}
                            {mode.entryCost.amount}
                        </div>
                    )}
                    {mode.tags?.map(tag => (
                        <span key={tag} className="text-[13px] sm:text-[11px] font-bold text-ink-muted border border-line bg-surface-soft px-2 py-1 rounded">
                            {tag}
                        </span>
                    ))}

                    {!mode.isLocked && (
                        <div className="flex items-center gap-1.5 ml-auto border border-line bg-surface-soft px-2.5 py-1 rounded-lg">
                            <span className="text-[13px] sm:text-[11px] text-ink-muted font-black">Rewards</span>
                            {mode.category === 'casual' && <><Star className="w-3.5 h-3.5 text-ink" /><span className="text-[13px] font-bold text-ink">XP</span></>}
                            {mode.category === 'challenge' && <><Zap className="w-3.5 h-3.5 text-ink" /><span className="text-[13px] font-bold text-ink">Coins + XP</span></>}
                            {mode.category === 'competitive' && <><Trophy className="w-3.5 h-3.5 text-ink" /><span className="text-[13px] font-bold text-ink">Rank + Tokens</span></>}
                            {mode.category === 'other' && <><Sparkles className="w-3.5 h-3.5 text-ink" /><span className="text-[13px] font-bold text-ink">Mastery</span></>}
                        </div>
                    )}
                </div>
            </div>

            {/* Info Button Arrow (Desktop) */}
            {!mode.isLocked && (
                <div className="hidden sm:flex items-center justify-center pl-4 relative z-10 w-16">
                    <div className={cn(
                        "w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all duration-300",
                        "group-hover:bg-surface group-hover:border-line-strong group-hover:scale-110 flex-col",
                        "border-line"
                    )}>
                        <ArrowRight className="w-5 h-5 text-ink" />
                    </div>
                </div>
            )}
        </motion.div>
    );

    return (
        <div className="flex flex-col h-full w-full bg-surface text-ink overflow-hidden pb-12 sm:pb-0">
            {/* Header */}
            <div className="px-4 py-4 sm:py-5 border-b border-line shrink-0 flex flex-col gap-2 relative overflow-hidden bg-surface">
                <div className="absolute top-0 right-0 w-64 h-64 bg-surface-soft hidden rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2" />
                
                <div className="flex flex-wrap justify-between items-center gap-2 z-10">
                    <p className="text-[15px] text-ink-muted">Start with one of these. More modes are below.</p>
                </div>
            </div>

            {/* Category Filter Navigation (inside More modes) */}

            {showMoreModes && (

            <div

                role="navigation"
                aria-label="Mode Categories"
                className="px-3 lg:px-4 py-2 sm:py-2.5 bg-surface border-b border-line shrink-0 overflow-x-auto no-scrollbar flex gap-2"
            >
                {categories.map(cat => (
                    <button
                        key={cat.id}
                        type="button"
                        aria-pressed={activeTab === cat.id}
                        aria-label={`Filter by ${cat.label} (${cat.count} modes)`}
                        onClick={() => { audio.playMenuHover(); setActiveTab(cat.id); }}
                        className={cn(
                            "min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink",
                            activeTab === cat.id 
                                ? "bg-ink border-ink text-white" 
                                : "bg-surface-soft border-line text-ink-muted hover:text-ink hover:bg-surface-soft relative"
                        )}
                    >
                        <span>{cat.label}</span>
                        <span className={cn(
                            "text-[13px] tabular-nums px-1.5 py-0.5 rounded-full",
                            activeTab === cat.id ? "bg-surface-soft text-ink" : "bg-surface-soft text-ink-muted"
                        )}>
                            {cat.count}
                        </span>
                    </button>
                ))}
            </div>
            )}

            {/* Structured 4-Category Modes List */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-7 relative z-0">
                {!showMoreModes && (
                    <section aria-labelledby="mode-start-here" className="flex flex-col gap-3">
                        <h2 id="mode-start-here" className="font-display text-[17px] font-bold text-ink px-1">Start here</h2>
                        <div className="flex flex-col gap-3">
                            {START_HERE_MODE_IDS.map(id => ALL_MODES.find(m => m.id === id)).filter((m): m is ModeProps => Boolean(m)).map((mode, idx) => renderModeCard(mode, idx, false))}
                        </div>
                    </section>
                )}

                <button
                    type="button"
                    aria-expanded={showMoreModes}
                    onClick={() => { audio.playMenuHover(); setShowMoreModes(v => !v); setActiveTab('all'); }}
                    className="w-full min-h-[52px] rounded-xl border-[1.5px] border-ink bg-surface text-ink font-display font-bold text-base flex items-center justify-center gap-2 hover:bg-surface-soft transition-colors duration-150"
                >
                    {showMoreModes ? 'Back to the top 3' : `More modes (${ALL_MODES.length - START_HERE_MODE_IDS.length})`}
                </button>

                {showMoreModes && (<>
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
                            <div className="flex flex-wrap items-center justify-between gap-2 px-1 border-b border-line pb-2">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2
                                            id={`mode-category-heading-${section.id}`}
                                            className={cn("text-sm sm:text-base font-black", section.accentColor)}
                                        >
                                            {section.title}
                                        </h2>
                                        <span className={cn(
                                            "text-[13px] tabular-nums font-black px-2 py-0.5 rounded-full bg-surface-soft border",
                                            section.borderColor,
                                            section.accentColor
                                        )}>
                                            {section.badge}
                                        </span>
                                    </div>
                                    <p className="text-[13px] text-ink-muted font-medium mt-0.5">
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
                        className="flex flex-col gap-3 pt-4 border-t-2 border-line bg-surface-soft rounded-2xl p-3 sm:p-4"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1 border-b border-line pb-2.5">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2
                                        id="mode-category-heading-other"
                                        className="text-sm sm:text-base font-black text-ink"
                                    >
                                        {otherSection.title}
                                    </h2>
                                    <span className="text-[13px] tabular-nums font-black px-2 py-0.5 rounded-full bg-surface-soft border border-line text-ink">
                                        {otherSection.badge}
                                    </span>
                                </div>
                                <p className="text-[13px] text-ink-muted font-medium mt-0.5">
                                    {otherSection.subtitle}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3.5">
                            {getModesByCategory('other').map((mode, idx) => renderModeCard(mode, idx, false))}
                        </div>
                    </section>
                )}
                </>)}
            </div>
        </div>
    );
}

