import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
    Hammer, Maximize, Bomb, Shuffle, Undo2, Timer, Sparkles, Magnet, 
    Dna, Zap, CloudRain, Skull, Copy, Flame, Shield, ArrowUpCircle,
    ChevronLeft, Gem, Lock, Plus, Info, Crosshair, CheckCircle2, Coins
} from 'lucide-react';
import { audio } from './AudioEngine';
import {
    getPowerUpCount,
    migrateStorageOnce,
    getEquippedLoadout,
    equipPowerUpToSlot,
    unequipPowerUpSlot,
    isEquippablePowerUp,
    addPowerUp,
    spendCoins,
    getCoins,
    CanonicalPowerUpId,
} from './EconomyManager';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export type PowerUpCategory = 'core' | 'advanced' | 'passive';
export type PowerUpRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export interface PowerUp {
    id: string;
    title: string;
    description: string;
    category: PowerUpCategory;
    rarity: PowerUpRarity;
    icon: any;
    color: string;
    bgGradient: string;
    inventory: number;
    usage: 'Instant Tap Use' | 'Drag to Target' | 'Auto Trigger' | 'Pre-Match Equip' | 'Passive';
}

export const POWER_UPS: PowerUp[] = [
    // CORE
    {
        id: 'hammer',
        title: 'Hammer Breaker',
        description: 'Destroy one selected block on the board instantly.',
        category: 'core',
        rarity: 'Common',
        icon: Hammer,
        color: 'text-amber-500',
        bgGradient: 'from-amber-600/30 to-amber-900/40 border-amber-500/30',
        inventory: 15,
        usage: 'Drag to Target'
    },
    {
        id: 'undo',
        title: 'Undo Move',
        description: 'Reverse your last block placement.',
        category: 'core',
        rarity: 'Common',
        icon: Undo2,
        color: 'text-blue-400',
        bgGradient: 'from-blue-600/30 to-blue-900/40 border-blue-500/30',
        inventory: 24,
        usage: 'Instant Tap Use'
    },
    {
        id: 'line_blaster',
        title: 'Line Blaster',
        description: 'Clear one full row or column without needing a full line.',
        category: 'core',
        rarity: 'Rare',
        icon: Maximize,
        color: 'text-cyan-400',
        bgGradient: 'from-cyan-600/30 to-cyan-900/40 border-cyan-500/30',
        inventory: 8,
        usage: 'Drag to Target'
    },
    {
        id: 'shuffle',
        title: 'Shuffle Forge',
        description: 'Rearranges your current tray blocks for better options.',
        category: 'core',
        rarity: 'Rare',
        icon: Shuffle,
        color: 'text-indigo-400',
        bgGradient: 'from-indigo-600/30 to-indigo-900/40 border-indigo-500/30',
        inventory: 5,
        usage: 'Instant Tap Use'
    },
    {
        id: 'grid_bomb',
        title: 'Grid Bomb',
        description: 'Explodes a 3x3 area, destroying all blocks caught in the blast.',
        category: 'core',
        rarity: 'Epic',
        icon: Bomb,
        color: 'text-red-500',
        bgGradient: 'from-red-600/30 to-red-900/40 border-red-500/30',
        inventory: 3,
        usage: 'Drag to Target'
    },
    {
        id: 'freeze',
        title: 'Freeze Time',
        description: 'Pause pressure and timers briefly. Great for Time Attack.',
        category: 'core',
        rarity: 'Epic',
        icon: Timer,
        color: 'text-sky-300',
        bgGradient: 'from-sky-600/30 to-sky-900/40 border-sky-500/30',
        inventory: 2,
        usage: 'Instant Tap Use'
    },
    {
        id: 'wild',
        title: 'Wild Block',
        description: 'Provides a 1x1 block that acts as any shape to complete a line.',
        category: 'core',
        rarity: 'Epic',
        icon: Sparkles,
        color: 'text-fuchsia-400',
        bgGradient: 'from-fuchsia-600/30 to-fuchsia-900/40 border-fuchsia-500/30',
        inventory: 4,
        usage: 'Instant Tap Use'
    },
    {
        id: 'magnet',
        title: 'Magnet Pull',
        description: 'Pull nearby loose blocks into alignment automatically.',
        category: 'core',
        rarity: 'Legendary',
        icon: Magnet,
        color: 'text-rose-400',
        bgGradient: 'from-rose-600/30 to-rose-900/40 border-rose-500/30',
        inventory: 1,
        usage: 'Instant Tap Use'
    },

    // ADVANCED
    {
        id: 'dna_surge',
        title: 'DNA Surge',
        description: 'Transforms one normal block into a rare evolved block.',
        category: 'advanced',
        rarity: 'Epic',
        icon: Dna,
        color: 'text-lime-400',
        bgGradient: 'from-lime-600/30 to-lime-900/40 border-lime-500/30',
        inventory: 2,
        usage: 'Instant Tap Use'
    },
    {
        id: 'combo_boost',
        title: 'Combo Booster',
        description: 'Your next line clear awards x2 combo multiplier.',
        category: 'advanced',
        rarity: 'Rare',
        icon: Zap,
        color: 'text-yellow-400',
        bgGradient: 'from-yellow-600/30 to-yellow-900/40 border-yellow-500/30',
        inventory: 12,
        usage: 'Instant Tap Use'
    },
    {
        id: 'golden_rain',
        title: 'Golden Rain',
        description: 'Spawns reward blocks for a limited time.',
        category: 'advanced',
        rarity: 'Legendary',
        icon: CloudRain,
        color: 'text-yellow-300',
        bgGradient: 'from-yellow-600/30 to-yellow-900/40 border-yellow-500/30',
        inventory: 0,
        usage: 'Instant Tap Use'
    },
    {
        id: 'phoenix',
        title: 'Phoenix Save',
        description: 'Automatically prevents your next game over and clears space to survive.',
        category: 'advanced',
        rarity: 'Legendary',
        icon: Flame,
        color: 'text-orange-500',
        bgGradient: 'from-orange-600/30 to-orange-900/40 border-orange-500/30',
        inventory: 1,
        usage: 'Auto Trigger'
    },
    {
        id: 'clone',
        title: 'Clone Piece',
        description: 'Duplicates a chosen tray block so you can play it twice.',
        category: 'advanced',
        rarity: 'Epic',
        icon: Copy,
        color: 'text-teal-400',
        bgGradient: 'from-teal-600/30 to-teal-900/40 border-teal-500/30',
        inventory: 5,
        usage: 'Instant Tap Use'
    },
    {
        id: 'reality_reset',
        title: 'Reality Reset',
        description: 'Wipes the entire board clean. The ultimate rescue.',
        category: 'advanced',
        rarity: 'Mythic',
        icon: Skull,
        color: 'text-purple-500',
        bgGradient: 'from-purple-600/30 to-purple-900/40 border-purple-500/30',
        inventory: 0,
        usage: 'Instant Tap Use'
    },

    // PASSIVE
    {
        id: 'pass_coins',
        title: 'Wealth Charm',
        description: '+5% total coin gain during the match.',
        category: 'passive',
        rarity: 'Rare',
        icon: Gem,
        color: 'text-emerald-400',
        bgGradient: 'from-emerald-600/30 to-emerald-900/40 border-emerald-500/30',
        inventory: 50,
        usage: 'Pre-Match Equip'
    },
    {
        id: 'pass_revive',
        title: 'Second Wind',
        description: 'Provides one free revive chance per run.',
        category: 'passive',
        rarity: 'Legendary',
        icon: Shield,
        color: 'text-blue-500',
        bgGradient: 'from-blue-600/30 to-blue-900/40 border-blue-500/30',
        inventory: 3,
        usage: 'Pre-Match Equip'
    },
    {
        id: 'pass_combo',
        title: 'Combo Extending Aura',
        description: 'Increases the time allowed between clears to maintain a combo.',
        category: 'passive',
        rarity: 'Epic',
        icon: ArrowUpCircle,
        color: 'text-orange-400',
        bgGradient: 'from-orange-600/30 to-orange-900/40 border-orange-500/30',
        inventory: 15,
        usage: 'Pre-Match Equip'
    }
];

const POWERUP_COIN_COST: Record<string, number> = {
    hammer: 100,
    undo: 80,
    shuffle: 90,
    line_blaster: 200,
    grid_bomb: 220,
    freeze: 180,
    wild: 180,
    magnet: 200,
    combo_boost: 160,
    golden_rain: 350,
    clone: 200,
    reality_reset: 450,
    dna_surge: 300,
    phoenix: 400,
};

export default function PowerUpsSystem() {
    const [activeTab, setActiveTab] = useState<PowerUpCategory | 'all'>('all');
    const [detailItem, setDetailItem] = useState<PowerUp | null>(null);
    const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
    const [statusBanner, setStatusBanner] = useState<string | null>(null);
    const [equippedLoadout, setEquippedLoadoutState] = useState<(CanonicalPowerUpId | null)[]>(() => {
        migrateStorageOnce();
        return getEquippedLoadout();
    });
    const [inventoryState, setInventoryState] = useState<Record<string, number>>(() => {
        migrateStorageOnce();
        const state: Record<string, number> = {};
        POWER_UPS.forEach(p => {
            state[p.id] = getPowerUpCount(p.id);
        });
        return state;
    });

    React.useEffect(() => {
        const sync = () => {
            const nextState: Record<string, number> = {};
            POWER_UPS.forEach(p => {
                nextState[p.id] = getPowerUpCount(p.id);
            });
            setInventoryState(nextState);
            setEquippedLoadoutState(getEquippedLoadout());
        };
        window.addEventListener('nx_economy_updated', sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener('nx_economy_updated', sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    const showNotice = (msg: string) => {
        setStatusBanner(msg);
        setTimeout(() => setStatusBanner(prev => (prev === msg ? null : prev)), 2500);
    };

    const getInventory = (id: string) => inventoryState[id] ?? getPowerUpCount(id);

    const handleEquipToSlot = (powerUpId: string, slotIdx: number) => {
        const res = equipPowerUpToSlot(powerUpId, slotIdx);
        if (!res.success) {
            audio.playInvalid();
            showNotice(res.reason || 'Cannot equip power-up');
            return;
        }
        audio.playReward();
        setEquippedLoadoutState(res.loadout);
        const itemMeta = POWER_UPS.find(p => p.id === powerUpId);
        showNotice(`Equipped ${itemMeta?.title || powerUpId} to Slot ${slotIdx + 1}`);
    };

    const handleUnequipSlot = (slotIdx: number) => {
        audio.playTap();
        const updated = unequipPowerUpSlot(slotIdx);
        setEquippedLoadoutState(updated);
        showNotice(`Cleared Loadout Slot ${slotIdx + 1}`);
    };

    const handleBuyCharge = (item: PowerUp) => {
        const cost = POWERUP_COIN_COST[item.id] ?? 150;
        if (!spendCoins(cost)) {
            audio.playInvalid();
            showNotice(`Need ${cost} Coins (Balance: ${getCoins().toLocaleString()})`);
            return;
        }
        addPowerUp(item.id, 1);
        audio.playReward();
        showNotice(`Purchased +1 ${item.title} (-${cost} Coins)`);
    };

    const categories: { id: PowerUpCategory | 'all', label: string }[] = [
        { id: 'all', label: 'All Items' },
        { id: 'core', label: 'Core Tools' },
        { id: 'advanced', label: 'Advanced' },
        { id: 'passive', label: 'Passives' },
    ];

    const displayedItems = activeTab === 'all' 
        ? POWER_UPS 
        : POWER_UPS.filter(p => p.category === activeTab);

    const getRarityColor = (rarity: string) => {
        switch(rarity) {
            case 'Common': return 'text-slate-400 bg-slate-400/10 border-slate-400/20';
            case 'Rare': return 'text-blue-400 bg-blue-400/10 border-blue-400/20';
            case 'Epic': return 'text-purple-400 bg-purple-400/10 border-purple-400/20';
            case 'Legendary': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
            case 'Mythic': return 'text-rose-400 bg-rose-400/10 border-rose-400/20';
            default: return 'text-white/50 bg-white/5 border-white/10';
        }
    };

    if (detailItem) {
        const isEquippable = isEquippablePowerUp(detailItem.id);
        const equippedSlot = equippedLoadout.indexOf(detailItem.id as CanonicalPowerUpId);
        const cost = POWERUP_COIN_COST[detailItem.id] ?? 150;

        return (
            <div className="flex flex-col h-full w-full bg-[#0a0a0f]">
                {/* Detail Header */}
                <div className={cn("px-6 py-8 sm:py-12 relative border-b border-white/5 shrink-0 bg-gradient-to-br transition-colors", detailItem.bgGradient)}>
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
                    
                    <div className="relative z-10 flex flex-col items-center text-center max-w-sm mx-auto gap-3">
                        <button 
                            onClick={() => { audio.playTap(); setDetailItem(null); }}
                            className="absolute -top-2 sm:top-0 left-0 flex items-center gap-2 text-white/70 hover:text-white uppercase tracking-widest text-[10px] font-bold px-3 py-1.5 rounded-lg bg-black/40 border border-white/10"
                        >
                            <ChevronLeft className="w-4 h-4" /> Back
                        </button>

                        <div className={cn("px-3 py-1 rounded border text-[10px] uppercase font-black tracking-widest self-center", getRarityColor(detailItem.rarity))}>
                            {detailItem.rarity} Power-Up
                        </div>

                        <div className={cn("w-20 h-20 sm:w-28 sm:h-28 rounded-3xl flex items-center justify-center border shadow-[0_0_40px_rgba(0,0,0,0.5)] bg-black/60 backdrop-blur-md relative", getInventory(detailItem.id) > 0 ? "border-white/20" : "border-red-500/30")}>
                             {getInventory(detailItem.id) === 0 && <Lock className="absolute top-2 right-2 w-4 h-4 text-red-500" />}
                             <detailItem.icon className={cn("w-10 h-10 sm:w-14 sm:h-14", detailItem.color, "drop-shadow-[0_0_15px_currentColor]")} />
                        </div>
                        
                        <div>
                            <h2 className="text-2xl sm:text-3xl font-black italic tracking-widest uppercase drop-shadow-md text-white mb-2">
                                {detailItem.title}
                            </h2>
                            <p className="text-white/70 text-xs sm:text-sm font-medium leading-relaxed bg-black/40 p-3.5 rounded-xl border border-white/5">
                                {detailItem.description}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="p-6 flex-1 overflow-y-auto w-full max-w-lg mx-auto space-y-5">
                    {statusBanner && (
                        <div className="p-3 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/40 text-fuchsia-200 text-xs font-bold text-center">
                            {statusBanner}
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-[#12121a] p-4 rounded-2xl border border-white/5 flex flex-col gap-1 items-center justify-center text-center">
                            <span className="text-[10px] font-black uppercase tracking-widest text-white/30">Total Owned</span>
                            <span className={cn("text-3xl font-black", getInventory(detailItem.id) > 0 ? "text-emerald-400" : "text-red-400")}>
                                {getInventory(detailItem.id)}
                            </span>
                        </div>
                        <div className="bg-[#12121a] p-4 rounded-2xl border border-white/5 flex flex-col gap-1 items-center justify-center text-center">
                            <span className="text-[10px] font-black uppercase tracking-widest text-white/30">Usage Type</span>
                            <div className="flex items-center gap-1.5 mt-1">
                                {detailItem.usage === 'Drag to Target' && <Crosshair className="w-4 h-4 text-cyan-400" />}
                                {detailItem.usage === 'Instant Tap Use' && <Zap className="w-4 h-4 text-yellow-400" />}
                                {detailItem.usage === 'Auto Trigger' && <Sparkles className="w-4 h-4 text-fuchsia-400" />}
                                <span className={cn("text-[10px] sm:text-xs font-bold uppercase tracking-wide", detailItem.color)}>
                                    {detailItem.usage}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Equip to 3-Slot Loadout */}
                    {isEquippable && (
                        <div className="bg-[#12121a] p-4 rounded-2xl border border-white/10 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-widest text-white/50">
                                    Equip to Match Loadout
                                </span>
                                {equippedSlot !== -1 && (
                                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1">
                                        <CheckCircle2 className="w-3.5 h-3.5" /> Active in Slot {equippedSlot + 1}
                                    </span>
                                )}
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                {[0, 1, 2].map(slotIdx => {
                                    const isThisSlot = equippedSlot === slotIdx;
                                    return (
                                        <button
                                            key={slotIdx}
                                            onClick={() =>
                                                isThisSlot
                                                    ? handleUnequipSlot(slotIdx)
                                                    : handleEquipToSlot(detailItem.id, slotIdx)
                                            }
                                            className={cn(
                                                "py-2.5 px-3 rounded-xl border text-xs font-black uppercase tracking-wider transition-all",
                                                isThisSlot
                                                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                                                    : "bg-black/50 border-white/10 text-white/70 hover:bg-white/10 hover:text-white"
                                            )}
                                        >
                                            {isThisSlot ? `Unequip #${slotIdx + 1}` : `Equip Slot ${slotIdx + 1}`}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Passive Perk Status */}
                    {detailItem.category === 'passive' && (
                        <div className="bg-[#12121a] p-4 rounded-2xl border border-emerald-500/20 flex items-center justify-between gap-4">
                            <div>
                                <div className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4" />
                                    {getInventory(detailItem.id) > 0 ? 'Passive Perk Active' : 'Passive Perk Inactive'}
                                </div>
                                <div className="text-[10px] text-white/50 mt-0.5">
                                    Applies automatically during matches while owned without using a 3-slot tactical slot.
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Restock with Coins */}
                    {detailItem.category !== 'passive' && (
                        <div className="bg-[#12121a] p-4 rounded-2xl border border-white/10 flex items-center justify-between gap-4">
                            <div>
                                <div className="text-xs font-black uppercase tracking-wider text-white">Forge +1 Charge</div>
                                <div className="text-[10px] text-white/40">Instant Armory synthesis</div>
                            </div>
                            <button
                                onClick={() => handleBuyCharge(detailItem)}
                                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs uppercase tracking-widest flex items-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.3)] active:scale-95 transition-all"
                            >
                                <Coins className="w-4 h-4" />
                                {cost} Coins
                            </button>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full w-full bg-[#0a0a0f] pb-8 sm:pb-0">
             {/* Header */}
             <div className="px-6 py-4 bg-gradient-to-b from-[#1a1a24] to-[#0a0a0f] border-b border-white/5 shrink-0">
                <div className="flex justify-between items-center z-10">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-black italic tracking-widest uppercase flex items-center gap-2 drop-shadow-md text-white">
                            <Zap className="w-6 h-6 sm:w-8 sm:h-8 text-fuchsia-500" />
                            Armory & Loadout
                        </h1>
                        <p className="text-[10px] sm:text-xs text-white/40 mt-0.5 uppercase tracking-widest font-bold">
                            Equip up to 3 active power-ups for in-match tactical deployment
                        </p>
                    </div>
                </div>

                {statusBanner && (
                    <div className="mt-3 px-3 py-2 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/40 text-fuchsia-200 text-xs font-bold text-center">
                        {statusBanner}
                    </div>
                )}

                {/* 3-Slot Equipped Loadout Bar (Step 3) */}
                <div className="mt-4 bg-[#12121a] border border-white/10 rounded-2xl p-3 sm:p-4">
                    <div className="flex items-center justify-between mb-2.5">
                        <span className="text-[10px] font-black uppercase tracking-widest text-fuchsia-400 flex items-center gap-1.5">
                            <Crosshair className="w-3.5 h-3.5" /> Active 3-Slot Match Loadout
                        </span>
                        <span className="text-[10px] text-white/40 font-bold uppercase tracking-wider">
                            Target Slot: #{selectedSlotIdx + 1}
                        </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                        {[0, 1, 2].map(slotIdx => {
                            const equippedId = equippedLoadout[slotIdx];
                            const itemMeta = equippedId ? POWER_UPS.find(p => p.id === equippedId) : null;
                            const count = equippedId ? getInventory(equippedId) : 0;
                            const isSelected = selectedSlotIdx === slotIdx;

                            return (
                                <div
                                    key={slotIdx}
                                    onClick={() => {
                                        audio.playTap();
                                        setSelectedSlotIdx(slotIdx);
                                    }}
                                    className={cn(
                                        "relative rounded-xl border p-2.5 sm:p-3 flex items-center gap-2.5 cursor-pointer transition-all",
                                        isSelected
                                            ? "bg-fuchsia-500/15 border-fuchsia-400 shadow-[0_0_15px_rgba(217,70,239,0.25)]"
                                            : "bg-black/50 border-white/10 hover:border-white/25"
                                    )}
                                >
                                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-black/60 border border-white/10 flex items-center justify-center shrink-0">
                                        {itemMeta ? (
                                            <itemMeta.icon className={cn("w-5 h-5", itemMeta.color)} />
                                        ) : (
                                            <Plus className="w-4 h-4 text-white/30" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[9px] font-black uppercase tracking-widest text-white/40">
                                            Slot {slotIdx + 1}
                                        </div>
                                        <div className="text-xs font-bold text-white truncate">
                                            {itemMeta ? itemMeta.title : 'Empty Slot'}
                                        </div>
                                        {itemMeta && (
                                            <div className="text-[9px] font-bold text-emerald-400">
                                                x{count} Owned
                                            </div>
                                        )}
                                    </div>
                                    {itemMeta && (
                                        <button
                                            onClick={e => {
                                                e.stopPropagation();
                                                handleUnequipSlot(slotIdx);
                                            }}
                                            title="Unequip slot"
                                            className="text-[9px] font-black uppercase tracking-wider px-1.5 py-1 rounded bg-white/5 hover:bg-red-500/20 text-white/50 hover:text-red-300 border border-white/10"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Category Tabs */}
            <div className="px-4 py-3 border-b border-white/5 overflow-x-auto no-scrollbar flex shrink-0">
                <div className="flex gap-2">
                    {categories.map((cat) => (
                        <button
                            key={cat.id}
                            onClick={() => { audio.playMenuHover(); setActiveTab(cat.id); }}
                            className={cn(
                                "px-4 py-1.5 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap",
                                activeTab === cat.id 
                                    ? "bg-fuchsia-500 text-white shadow-[0_0_15px_rgba(217,70,239,0.4)] border border-fuchsia-400" 
                                    : "bg-black/40 text-white/50 hover:bg-white/10 hover:text-white border border-white/5"
                            )}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Grid */}
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    <AnimatePresence mode="popLayout">
                        {displayedItems.map((item, idx) => {
                            const equippedSlot = equippedLoadout.indexOf(item.id as CanonicalPowerUpId);
                            const canEquip = isEquippablePowerUp(item.id);
                            const owned = getInventory(item.id);

                            return (
                                <motion.div
                                    key={item.id}
                                    layout
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    transition={{ delay: idx * 0.03 }}
                                    onClick={() => { audio.playTap(); setDetailItem(item); }}
                                    className={cn(
                                        "relative overflow-hidden rounded-2xl border p-4 flex flex-col gap-3 cursor-pointer group transition-all duration-300",
                                        equippedSlot !== -1
                                            ? "bg-[#161426] border-emerald-400/50 shadow-[0_0_20px_rgba(16,185,129,0.15)]"
                                            : "bg-[#12121a] border-white/5 hover:bg-[#1a1a24] hover:border-white/20",
                                        owned === 0 && "opacity-60 grayscale-[50%]"
                                    )}
                                >
                                    {/* Rarity Tag */}
                                    <div className={cn("absolute top-2 left-2 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border", getRarityColor(item.rarity))}>
                                        {item.rarity}
                                    </div>

                                    {/* Count Badge */}
                                    <div className={cn(
                                        "absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-black",
                                        owned > 0 ? "bg-white/10 text-white" : "bg-red-500/20 text-red-500 border border-red-500/30"
                                    )}>
                                        x{owned}
                                    </div>

                                    {/* Icon Display */}
                                    <div className={cn("w-14 h-14 sm:w-16 sm:h-16 mx-auto mt-6 rounded-2xl flex items-center justify-center border shadow-lg transition-transform duration-500 group-hover:scale-110", item.bgGradient)}>
                                         <div className="absolute inset-0 bg-black/20 rounded-2xl" />
                                         <item.icon className={cn("relative z-10 w-7 h-7 sm:w-8 sm:h-8", item.color, "drop-shadow-lg")} />
                                    </div>

                                    {/* Details */}
                                    <div className="text-center mt-auto">
                                        <h3 className="font-bold text-white text-xs sm:text-sm uppercase tracking-wide truncate mb-1">{item.title}</h3>
                                        <p className="text-[9px] text-white/40 uppercase tracking-widest truncate mb-2">{item.usage}</p>

                                        {canEquip && (
                                            <button
                                                onClick={e => {
                                                    e.stopPropagation();
                                                    if (equippedSlot !== -1) {
                                                        handleUnequipSlot(equippedSlot);
                                                    } else {
                                                        handleEquipToSlot(item.id, selectedSlotIdx);
                                                    }
                                                }}
                                                className={cn(
                                                    "w-full py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all",
                                                    equippedSlot !== -1
                                                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                                                        : owned > 0
                                                        ? "bg-fuchsia-500/20 border-fuchsia-400/40 text-fuchsia-300 hover:bg-fuchsia-500/30"
                                                        : "bg-white/5 border-white/10 text-white/30"
                                                )}
                                            >
                                                {equippedSlot !== -1
                                                    ? `Equipped (Slot ${equippedSlot + 1})`
                                                    : `Equip -> Slot ${selectedSlotIdx + 1}`}
                                            </button>
                                        )}
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
