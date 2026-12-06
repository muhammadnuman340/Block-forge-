import React, { useState } from 'react';
import { 
    Hammer, Maximize, Bomb, Shuffle, Undo2, Timer, Sparkles, Magnet,
    Dna, Zap, CloudRain, Skull, Copy, Flame, Shield, ArrowUpCircle,
    ChevronLeft, Gem, Plus, Coins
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
import { twMerge } from './ui/cn';
import { TabIndicator } from './ui/TabIndicator';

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
    /** Kept for saved data and tests; not shown, it has no effect in play. */
    rarity: PowerUpRarity;
    icon: any;
    color: string;
    bgGradient: string;
    inventory: number;
    usage: PowerUpUsage;
}

export type PowerUpUsage = 'Tap, then tap a square' | 'Tap to use' | 'Automatic' | 'Always on';

const pu = (id: string, title: string, description: string, category: PowerUpCategory, icon: any, usage: PowerUpUsage, rarity: PowerUpRarity = 'Common'): PowerUp =>
    ({ id, title, description, category, rarity, icon, color: 'text-ink', bgGradient: 'border-line', inventory: 0, usage });

/** Every description is checked against executePowerUpAction in GameEngine.ts. */
export const POWER_UPS: PowerUp[] = [
    pu('hammer', 'Hammer', 'Removes the one block you tap. +50 points.', 'core', Hammer, 'Tap, then tap a square'),
    pu('undo', 'Undo', 'Takes back your last move or power-up.', 'core', Undo2, 'Tap to use'),
    pu('line_blaster', 'Line blaster', 'Clears the row and the column through the square you tap.', 'core', Maximize, 'Tap, then tap a square'),
    pu('shuffle', 'Shuffle', 'Swaps your pieces for 3 new ones.', 'core', Shuffle, 'Tap to use'),
    pu('grid_bomb', 'Bomb', 'Clears every block in the 3×3 area around the square you tap.', 'core', Bomb, 'Tap, then tap a square'),
    pu('freeze', 'Freeze', 'Stops the clock and Survival pressure for 15 seconds, and lowers pressure by 20%.', 'core', Timer, 'Tap to use'),
    pu('wild', 'Single block', 'Swaps your biggest piece for a single block, or puts one in an empty slot.', 'core', Sparkles, 'Tap to use'),
    pu('magnet', 'Magnet', 'Every block falls to the bottom of the board. Any full lines then clear.', 'core', Magnet, 'Tap to use'),
    pu('dna_surge', 'Special tray', 'Replaces your pieces with a bomb, a gold and a ×2 block. +150 points and 25 coins.', 'advanced', Dna, 'Tap to use'),
    pu('combo_boost', 'Combo boost', 'Score ×2 for the next 3 moves, and your combo goes up by 2.', 'advanced', Zap, 'Tap to use'),
    pu('golden_rain', 'Gold rain', 'Removes up to 4 blocks from the top of the board, gives 120 coins and 400+ points, and adds a gold block if a slot is empty.', 'advanced', CloudRain, 'Tap to use'),
    pu('phoenix', 'Phoenix', 'When no piece fits, it clears the middle of the board for you. Used up when it saves you.', 'advanced', Flame, 'Automatic'),
    pu('clone', 'Clone', 'Copies your smallest piece over your biggest one, or into an empty slot.', 'advanced', Copy, 'Tap to use'),
    pu('reality_reset', 'Board wipe', 'Empties the whole board. +300 points.', 'advanced', Skull, 'Tap to use'),
    pu('pass_coins', 'Coin charm', 'While you own it, every game pays 5% more coins. Never used up.', 'passive', Gem, 'Always on'),
    pu('pass_revive', 'Second continue', 'Lets you continue a second time in one game. Used up when you take that second continue.', 'passive', Shield, 'Always on'),
    pu('pass_combo', 'Steady pace', 'While you own it, momentum waits 5 seconds without a move before it fades, instead of 3. Never used up.', 'passive', ArrowUpCircle, 'Always on'),
];

/** Coin price for one more. Charms that are never used up cannot be bought. */
export const POWERUP_COIN_COST: Record<string, number> = {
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
    pass_revive: 300,
};

const CATEGORY_LABEL: Record<PowerUpCategory | 'all', string> = { all: 'All', core: 'Basic', advanced: 'Advanced', passive: 'Always on' };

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
        POWER_UPS.forEach(p => { state[p.id] = getPowerUpCount(p.id); });
        return state;
    });
    const [coins, setCoinsState] = useState<number>(() => getCoins());

    React.useEffect(() => {
        const sync = () => {
            const nextState: Record<string, number> = {};
            POWER_UPS.forEach(p => { nextState[p.id] = getPowerUpCount(p.id); });
            setInventoryState(nextState);
            setEquippedLoadoutState(getEquippedLoadout());
            setCoinsState(getCoins());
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
            showNotice(res.reason || 'Could not add it to your loadout.');
            return;
        }
        audio.playReward();
        setEquippedLoadoutState(res.loadout);
        const itemMeta = POWER_UPS.find(p => p.id === powerUpId);
        showNotice(`${itemMeta?.title || powerUpId} is in slot ${slotIdx + 1}.`);
    };

    const handleUnequipSlot = (slotIdx: number) => {
        audio.playTap();
        const updated = unequipPowerUpSlot(slotIdx);
        setEquippedLoadoutState(updated);
        showNotice(`Slot ${slotIdx + 1} is empty.`);
    };

    const handleBuyCharge = (item: PowerUp) => {
        const cost = POWERUP_COIN_COST[item.id];
        if (!cost) return;
        if (!spendCoins(cost)) {
            audio.playInvalid();
            showNotice(`You need ${cost} coins. You have ${getCoins().toLocaleString()}.`);
            return;
        }
        addPowerUp(item.id, 1);
        audio.playReward();
        showNotice(`Bought 1 ${item.title.toLowerCase()} for ${cost} coins.`);
    };

    const displayedItems = activeTab === 'all' ? POWER_UPS : POWER_UPS.filter(p => p.category === activeTab);

    const banner = statusBanner && (
        <p role="status" className="p-3 rounded-btn bg-accent-soft border border-line text-ink text-[14px] font-semibold text-center">
            {statusBanner}
        </p>
    );

    if (detailItem) {
        const isEquippable = isEquippablePowerUp(detailItem.id);
        const equippedSlot = equippedLoadout.indexOf(detailItem.id as CanonicalPowerUpId);
        const cost = POWERUP_COIN_COST[detailItem.id];
        const owned = getInventory(detailItem.id);
        const Icon = detailItem.icon;

        return (
            <div className="flex flex-col gap-4 p-4">
                <button
                    type="button"
                    onClick={() => { audio.playTap(); setDetailItem(null); }}
                    className="self-start min-h-[44px] px-3 -ml-1 rounded-btn flex items-center gap-1.5 text-[15px] font-semibold text-ink hover:bg-surface-soft"
                >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" /> All power-ups
                </button>

                <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-card bg-surface-soft border border-line flex items-center justify-center shrink-0">
                        <Icon className="w-7 h-7 text-ink" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                        <h3 className="font-display text-[22px] font-black text-ink leading-tight">{detailItem.title}</h3>
                        <p className="text-[15px] text-ink mt-1 leading-snug">{detailItem.description}</p>
                    </div>
                </div>

                {banner}

                <dl className="grid grid-cols-2 divide-x divide-line border-y border-line py-3 text-center">
                    <div>
                        <dt className="text-[13px] text-ink-muted">You have</dt>
                        <dd className="font-display text-2xl font-extrabold tabular-nums text-ink">{owned}</dd>
                    </div>
                    <div>
                        <dt className="text-[13px] text-ink-muted">How to use</dt>
                        <dd className="text-[14px] font-semibold text-ink mt-1 px-2">{detailItem.usage}</dd>
                    </div>
                </dl>

                <p className="text-[14px] text-ink-muted leading-snug">
                    {detailItem.category === 'passive'
                        ? 'Works by itself in every game that allows power-ups. It does not need a loadout slot.'
                        : detailItem.id === 'phoenix'
                            ? 'Works by itself in every game that allows power-ups. You can also put it in your loadout to use it any time.'
                            : 'Put it in your loadout to see it under the board.'}{' '}
                    Not in Daily, Hardcore or Puzzle lab. Free and unlimited in Zen.
                </p>

                {isEquippable && (
                    <section aria-labelledby="pu-slots" className="flex flex-col gap-2">
                        <h4 id="pu-slots" className="text-[14px] font-bold text-ink">Loadout slot</h4>
                        <div className="grid grid-cols-3 gap-2">
                            {[0, 1, 2].map(slotIdx => {
                                const isThisSlot = equippedSlot === slotIdx;
                                return (
                                    <button
                                        key={slotIdx}
                                        type="button"
                                        aria-pressed={isThisSlot}
                                        onClick={() => (isThisSlot ? handleUnequipSlot(slotIdx) : handleEquipToSlot(detailItem.id, slotIdx))}
                                        className="nx-tab justify-center min-h-[44px]"
                                    >
                                        {isThisSlot ? `In slot ${slotIdx + 1}` : `Slot ${slotIdx + 1}`}
                                    </button>
                                );
                            })}
                        </div>
                        {equippedSlot !== -1 && <p className="text-[13px] text-ink-muted">Tap the selected slot again to take it out.</p>}
                    </section>
                )}

                {cost ? (
                    <div className="flex items-center justify-between gap-3 rounded-card border border-line p-3">
                        <div>
                            <div className="text-[15px] font-bold text-ink">Buy one more</div>
                            <div className="text-[13px] text-ink-muted tabular-nums">You have {coins.toLocaleString()} coins</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => handleBuyCharge(detailItem)}
                            className="min-h-[44px] px-4 rounded-btn bg-ink text-on-ink font-display font-bold text-[15px] flex items-center gap-1.5 hover:bg-ink/85 transition-colors"
                        >
                            <Coins className="w-4 h-4 text-tangerine" aria-hidden="true" />
                            {cost} coins
                        </button>
                    </div>
                ) : (
                    <p className="text-[14px] text-ink-muted">You start with one. It cannot be bought.</p>
                )}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4 p-4">
            <p className="text-[14px] text-ink-muted">Pick up to 3 for your loadout. They sit under the board in games that allow power-ups.</p>

            {banner}

            <section aria-labelledby="pu-loadout">
                <h3 id="pu-loadout" className="text-[14px] font-bold text-ink mb-2">Your loadout</h3>
                <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map(slotIdx => {
                        const equippedId = equippedLoadout[slotIdx];
                        const itemMeta = equippedId ? POWER_UPS.find(p => p.id === equippedId) : null;
                        const count = equippedId ? getInventory(equippedId) : 0;
                        const isSelected = selectedSlotIdx === slotIdx;
                        const SlotIcon = itemMeta?.icon ?? Plus;
                        return (
                            <button
                                key={slotIdx}
                                type="button"
                                aria-pressed={isSelected}
                                aria-label={`Slot ${slotIdx + 1}: ${itemMeta ? `${itemMeta.title}, ${count} left` : 'empty'}`}
                                onClick={() => { audio.playTap(); setSelectedSlotIdx(slotIdx); }}
                                className={cn(
                                    'min-h-[72px] rounded-btn border-[1.5px] p-2 flex flex-col items-center justify-center gap-1 transition-colors',
                                    isSelected ? 'bg-accent border-ink' : 'bg-surface border-line hover:bg-accent-soft'
                                )}
                            >
                                <SlotIcon className="w-5 h-5 text-ink" aria-hidden="true" />
                                <span className="text-[13px] font-bold text-ink leading-tight text-center">{itemMeta ? itemMeta.title : `Slot ${slotIdx + 1}`}</span>
                                {itemMeta && <span className="text-[13px] text-ink tabular-nums">{count} left</span>}
                            </button>
                        );
                    })}
                </div>
                <p className="text-[13px] text-ink-muted mt-2">Pick a slot, then tap Add on a power-up below.</p>
            </section>

            <div className="nx-tabbar" role="group" aria-label="Filter power-ups">
              <TabIndicator />
                {(Object.keys(CATEGORY_LABEL) as (PowerUpCategory | 'all')[]).map(cat => (
                    <button key={cat} type="button" aria-pressed={activeTab === cat} onClick={() => { audio.playTap(); setActiveTab(cat); }} className="nx-tab">
                        {CATEGORY_LABEL[cat]}
                    </button>
                ))}
            </div>

            <ul className="flex flex-col gap-2">
                {displayedItems.map(item => {
                    const equippedSlot = equippedLoadout.indexOf(item.id as CanonicalPowerUpId);
                    const canEquip = isEquippablePowerUp(item.id);
                    const owned = getInventory(item.id);
                    const Icon = item.icon;
                    return (
                        <li key={item.id} className="rounded-card border border-line flex items-stretch">
                            <button
                                type="button"
                                onClick={() => { audio.playTap(); setDetailItem(item); }}
                                className="flex-1 min-w-0 flex items-center gap-3 p-3 text-left rounded-card hover:bg-surface-soft"
                            >
                                <div className="w-11 h-11 rounded-btn bg-surface-soft border border-line flex items-center justify-center shrink-0">
                                    <Icon className="w-5 h-5 text-ink" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-[15px] font-bold text-ink">{item.title} <span className="text-ink-muted font-semibold tabular-nums">×{owned}</span></div>
                                    <div className="text-[13px] text-ink-muted leading-snug line-clamp-2">{item.description}</div>
                                </div>
                            </button>
                            {canEquip && (
                                <button
                                    type="button"
                                    aria-pressed={equippedSlot !== -1}
                                    onClick={() => (equippedSlot !== -1 ? handleUnequipSlot(equippedSlot) : handleEquipToSlot(item.id, selectedSlotIdx))}
                                    className="nx-tab self-center mr-3 min-h-[44px] shrink-0"
                                    aria-label={equippedSlot !== -1 ? `${item.title} is in slot ${equippedSlot + 1}. Take it out` : `Add ${item.title} to slot ${selectedSlotIdx + 1}`}
                                >
                                    {equippedSlot !== -1 ? `Slot ${equippedSlot + 1}` : 'Add'}
                                </button>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
