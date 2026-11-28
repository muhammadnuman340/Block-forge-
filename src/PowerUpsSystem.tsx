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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-danger',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-danger',
        bgGradient: 'border-line',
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
        color: 'text-success',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-success',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
        color: 'text-ink',
        bgGradient: 'border-line',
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
            case 'Common': return 'text-ink-muted bg-surface-soft border-line-strong';
            case 'Rare': return 'text-ink bg-surface-soft border-line';
            case 'Epic': return 'text-ink bg-surface-soft border-line';
            case 'Legendary': return 'text-ink bg-accent-soft border-line';
            case 'Mythic': return 'text-danger bg-danger/10 border-line';
            default: return 'text-ink-muted bg-surface-soft border-line';
        }
    };

    if (detailItem) {
        const isEquippable = isEquippablePowerUp(detailItem.id);
        const equippedSlot = equippedLoadout.indexOf(detailItem.id as CanonicalPowerUpId);
        const cost = POWERUP_COIN_COST[detailItem.id] ?? 150;

        return (
            <div className="flex flex-col h-full w-full bg-surface">
                {/* Detail Header */}
                <div className={cn("px-6 py-8 sm:py-12 relative border-b border-line shrink-0 transition-colors", detailItem.bgGradient)}>
                    <div className="absolute inset-0 bg-surface-soft" />
                    
                    <div className="relative z-10 flex flex-col items-center text-center max-w-sm mx-auto gap-3">
                        <button 
                            onClick={() => { audio.playTap(); setDetailItem(null); }}
                            className="absolute -top-2 sm:top-0 left-0 flex items-center gap-2 text-ink hover:text-ink text-[13px] font-bold px-3 py-1.5 rounded-lg bg-surface-soft border border-line"
                        >
                            <ChevronLeft className="w-4 h-4" /> Back
                        </button>

                        <div className={cn("px-3 py-1 rounded border text-[13px] font-black self-center", getRarityColor(detailItem.rarity))}>
                            {detailItem.rarity} Power-Up
                        </div>

                        <div className={cn("w-20 h-20 sm:w-28 sm:h-28 rounded-3xl flex items-center justify-center border bg-surface relative", getInventory(detailItem.id) > 0 ? "border-line-strong" : "border-line")}>
                             {getInventory(detailItem.id) === 0 && <Lock className="absolute top-2 right-2 w-4 h-4 text-danger" />}
                             <detailItem.icon className={cn("w-10 h-10 sm:w-14 sm:h-14", detailItem.color, "")} />
                        </div>
                        
                        <div>
                            <h2 className="text-2xl sm:text-3xl font-black text-ink mb-2">
                                {detailItem.title}
                            </h2>
                            <p className="text-ink text-xs sm:text-sm font-medium leading-relaxed bg-surface-soft p-3.5 rounded-xl border border-line">
                                {detailItem.description}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="p-6 flex-1 overflow-y-auto w-full max-w-lg mx-auto space-y-5">
                    {statusBanner && (
                        <div className="p-3 rounded-xl bg-surface-soft border border-line text-ink text-xs font-bold text-center">
                            {statusBanner}
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-surface p-4 rounded-2xl border border-line flex flex-col gap-1 items-center justify-center text-center">
                            <span className="text-[13px] font-black text-ink-muted">Total Owned</span>
                            <span className={cn("text-3xl font-black", getInventory(detailItem.id) > 0 ? "text-success" : "text-danger")}>
                                {getInventory(detailItem.id)}
                            </span>
                        </div>
                        <div className="bg-surface p-4 rounded-2xl border border-line flex flex-col gap-1 items-center justify-center text-center">
                            <span className="text-[13px] font-black text-ink-muted">Usage Type</span>
                            <div className="flex items-center gap-1.5 mt-1">
                                {detailItem.usage === 'Drag to Target' && <Crosshair className="w-4 h-4 text-ink" />}
                                {detailItem.usage === 'Instant Tap Use' && <Zap className="w-4 h-4 text-ink" />}
                                {detailItem.usage === 'Auto Trigger' && <Sparkles className="w-4 h-4 text-ink" />}
                                <span className={cn("text-[13px] sm:text-xs font-bold tracking-wide", detailItem.color)}>
                                    {detailItem.usage}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Equip to 3-Slot Loadout */}
                    {isEquippable && (
                        <div className="bg-surface p-4 rounded-2xl border border-line space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-[13px] font-black text-ink-muted">
                                    Equip to Match Loadout
                                </span>
                                {equippedSlot !== -1 && (
                                    <span className="text-[13px] font-black text-success flex items-center gap-1">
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
                                                "py-2.5 px-3 rounded-xl border text-xs font-black transition-all",
                                                isThisSlot
                                                    ? "bg-success/10 border-success text-success"
                                                    : "bg-surface-soft border-line text-ink hover:bg-surface-soft hover:text-ink"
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
                        <div className="bg-surface p-4 rounded-2xl border border-line flex items-center justify-between gap-4">
                            <div>
                                <div className="text-xs font-black text-success flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4" />
                                    {getInventory(detailItem.id) > 0 ? 'Passive Perk Active' : 'Passive Perk Inactive'}
                                </div>
                                <div className="text-[13px] text-ink-muted mt-0.5">
                                    Applies automatically during matches while owned without using a 3-slot tactical slot.
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Restock with Coins */}
                    {detailItem.category !== 'passive' && (
                        <div className="bg-surface p-4 rounded-2xl border border-line flex items-center justify-between gap-4">
                            <div>
                                <div className="text-xs font-black text-ink">Forge +1 Charge</div>
                                <div className="text-[13px] text-ink-muted">Instant Armory synthesis</div>
                            </div>
                            <button
                                onClick={() => handleBuyCharge(detailItem)}
                                className="px-4 py-2.5 rounded-xl text-ink font-black text-xs flex items-center gap-1.5 active:scale-95 transition-all bg-accent"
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
        <div className="flex flex-col h-full w-full bg-surface pb-8 sm:pb-0">
             {/* Header */}
             <div className="px-6 py-4 border-b border-line shrink-0 bg-surface">
                <div className="flex justify-between items-center z-10">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2 text-ink">
                            <Zap className="w-6 h-6 sm:w-8 sm:h-8 text-ink" />
                            Armory & Loadout
                        </h1>
                        <p className="text-[13px] sm:text-xs text-ink-muted mt-0.5 font-bold">
                            Equip up to 3 active power-ups for in-match tactical deployment
                        </p>
                    </div>
                </div>

                {statusBanner && (
                    <div className="mt-3 px-3 py-2 rounded-xl bg-surface-soft border border-line text-ink text-xs font-bold text-center">
                        {statusBanner}
                    </div>
                )}

                {/* 3-Slot Equipped Loadout Bar (Step 3) */}
                <div className="mt-4 bg-surface border border-line rounded-2xl p-3 sm:p-4">
                    <div className="flex items-center justify-between mb-2.5">
                        <span className="text-[13px] font-black text-ink flex items-center gap-1.5">
                            <Crosshair className="w-3.5 h-3.5" /> Active 3-Slot Match Loadout
                        </span>
                        <span className="text-[13px] text-ink-muted font-bold">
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
                                            ? "bg-surface-soft border-ink"
                                            : "bg-surface-soft border-line hover:border-line-strong"
                                    )}
                                >
                                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-surface border border-line flex items-center justify-center shrink-0">
                                        {itemMeta ? (
                                            <itemMeta.icon className={cn("w-5 h-5", itemMeta.color)} />
                                        ) : (
                                            <Plus className="w-4 h-4 text-ink-muted" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[13px] font-black text-ink-muted">
                                            Slot {slotIdx + 1}
                                        </div>
                                        <div className="text-xs font-bold text-ink truncate">
                                            {itemMeta ? itemMeta.title : 'Empty Slot'}
                                        </div>
                                        {itemMeta && (
                                            <div className="text-[13px] font-bold text-success">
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
                                            className="text-[13px] font-black px-1.5 py-1 rounded bg-surface-soft hover:bg-danger/10 text-ink-muted hover:text-danger border border-line"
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
            <div className="px-4 py-3 border-b border-line overflow-x-auto no-scrollbar flex shrink-0">
                <div className="flex gap-2">
                    {categories.map((cat) => (
                        <button
                            key={cat.id}
                            onClick={() => { audio.playMenuHover(); setActiveTab(cat.id); }}
                            className={cn(
                                "px-4 py-1.5 rounded-lg text-[13px] sm:text-xs font-bold transition-all whitespace-nowrap",
                                activeTab === cat.id 
                                    ? "bg-ink text-white border border-ink" 
                                    : "bg-surface-soft text-ink-muted hover:bg-surface-soft hover:text-ink border border-line"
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
                                            ? "bg-surface border-success"
                                            : "bg-surface border-line hover:bg-surface hover:border-line-strong",
                                        owned === 0 && "opacity-60 grayscale-[50%]"
                                    )}
                                >
                                    {/* Rarity Tag */}
                                    <div className={cn("absolute top-2 left-2 px-1.5 py-0.5 rounded text-[13px] font-black border", getRarityColor(item.rarity))}>
                                        {item.rarity}
                                    </div>

                                    {/* Count Badge */}
                                    <div className={cn(
                                        "absolute top-2 right-2 px-2 py-0.5 rounded text-[13px] font-black",
                                        owned > 0 ? "bg-surface-soft text-ink" : "bg-danger/10 text-danger border border-line"
                                    )}>
                                        x{owned}
                                    </div>

                                    {/* Icon Display */}
                                    <div className={cn("w-14 h-14 sm:w-16 sm:h-16 mx-auto mt-6 rounded-2xl flex items-center justify-center border transition-transform duration-500 group-hover:scale-110", item.bgGradient)}>
                                         <div className="absolute inset-0 bg-surface-soft rounded-2xl" />
                                         <item.icon className={cn("relative z-10 w-7 h-7 sm:w-8 sm:h-8", item.color, "")} />
                                    </div>

                                    {/* Details */}
                                    <div className="text-center mt-auto">
                                        <h3 className="font-bold text-ink text-xs sm:text-sm tracking-wide truncate mb-1">{item.title}</h3>
                                        <p className="text-[13px] text-ink-muted truncate mb-2">{item.usage}</p>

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
                                                    "w-full py-1.5 rounded-lg text-[13px] font-black border transition-all",
                                                    equippedSlot !== -1
                                                        ? "bg-success/10 border-success text-success"
                                                        : owned > 0
                                                        ? "bg-surface-soft border-line text-ink hover:bg-surface-soft"
                                                        : "bg-surface-soft border-line text-ink-muted"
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
