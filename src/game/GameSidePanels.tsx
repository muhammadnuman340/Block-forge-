import React from 'react';
import { Zap, Lightbulb, Lock, Magnet, Plus } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from '../ui/cn';
import {
  canShowGhostPreview, arePowerUpsAllowedInMode,
  type BlockShape, type OverdriveState, type TacticalMoveHint,
} from '../GameEngine';
import { POWER_UPS } from '../PowerUpsSystem';
import { OverdriveMeterBar } from './GameVfx';
import { ToolButton, HoldTool } from './ToolButton';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MODE_NAMES: Record<string, string> = {
  classic: 'Classic', endless: 'Endless', zen: 'Zen', time_attack: 'Blitz', survival: 'Survival',
  level: 'Campaign', campaign: 'Campaign', ghost: 'Ghost rival', event: 'Token hunt', weekly: 'Tournament',
  daily: 'Daily', puzzle: 'Puzzle lab', dna: 'DNA lab', hardcore: 'Hardcore',
};

/** A panel section: a small heading and its content, no box (1.3.0 clean-up). */
const Section = ({ title, aside, children, first = false }: { title: string; aside?: React.ReactNode; children: React.ReactNode; first?: boolean }) => (
    <section className={cn("py-3", !first && "border-t border-line")}>
        <div className="flex items-center justify-between mb-2">
            <h2 className="text-[13px] font-bold text-ink-muted">{title}</h2>
            {aside !== undefined && <span className="text-[13px] font-bold text-ink-muted tabular-nums">{aside}</span>}
        </div>
        {children}
    </section>
);

/** Desktop (lg+) left panel: power meter, this game's settings and the keyboard guide, as plain sections. */
export const LeftStatusPanel = React.memo(({
  dimmed, gameMode, gridSize, overdrive, overdriveBoostAllowed, turnsPlayed,
}: {
  dimmed: boolean;
  gameMode: string;
  gridSize: number;
  overdrive: OverdriveState;
  overdriveBoostAllowed: boolean;
  turnsPlayed: number;
}) => {
    const showPower = gameMode !== 'zen' && overdriveBoostAllowed;
    return (
    <aside aria-label="Game status" data-side-panel="left" className={cn("hidden lg:flex flex-col transition-opacity duration-(--nx-ui)", dimmed && "opacity-25 pointer-events-none")}>
        {showPower && (
            <section className="py-3">
                <OverdriveMeterBar overdrive={overdrive} boostAllowed={overdriveBoostAllowed} />
                <p className="text-[13px] text-ink-muted mt-2 leading-relaxed">
                    Clear lines to fill the power meter. When it’s full, you score ×1.5 for 3 moves. Clearing several lines adds moves.
                </p>
            </section>
        )}

        <Section title="This game" aside={`${gridSize}×${gridSize}`} first={!showPower}>
            <dl className="space-y-1.5 text-[13px]">
                <div className="flex items-center justify-between"><dt className="text-ink-muted">Mode</dt><dd className="font-bold text-ink">{MODE_NAMES[gameMode] ?? gameMode}</dd></div>
                <div className="flex items-center justify-between">
                    <dt className="text-ink-muted">Snap assist</dt>
                    <dd className={cn("font-bold flex items-center gap-1", canShowGhostPreview(gameMode) ? "text-success" : "text-danger")}>
                        <Magnet className="w-3 h-3" aria-hidden="true" /> {canShowGhostPreview(gameMode) ? 'On' : 'Off'}
                    </dd>
                </div>
                <div className="flex items-center justify-between"><dt className="text-ink-muted">Turns played</dt><dd className="tabular-nums font-bold text-ink">{turnsPlayed}</dd></div>
            </dl>
        </Section>

        <Section title="Keyboard">
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[13px] text-ink">
                <span><kbd className="font-bold">1–3</kbd> Pick</span>
                <span><kbd className="font-bold">H</kbd> Hold</span>
                <span><kbd className="font-bold">←↑↓→</kbd> Aim</span>
                <span><kbd className="font-bold">↵</kbd> Place</span>
            </div>
        </Section>
    </aside>
    );
});

/** Desktop (lg+) right panel: Hold, power-ups and Hint or Purge, as the same box-less tools as on phones. */
export const RightToolsPanel = ({
  dimmed, gameMode, holdAllowed, holdUsedThisTurn, heldBlock, canSwapHoldNow, getBlockColor, handleHoldSwap,
  equippedLoadout, powerUpCounts, activeTargetPowerUp, hasUndoHistory, handleActivatePowerUpSlot,
  handleTacticalHintOrPurge, tacticalHint,
}: {
  dimmed: boolean;
  gameMode: string;
  holdAllowed: boolean;
  holdUsedThisTurn: boolean;
  heldBlock: BlockShape | null;
  canSwapHoldNow: boolean;
  getBlockColor: (colorIndex: number) => string;
  handleHoldSwap: () => void;
  equippedLoadout: (string | null)[];
  powerUpCounts: Record<string, number>;
  activeTargetPowerUp: string | null;
  hasUndoHistory: boolean;
  handleActivatePowerUpSlot: (slotId: string) => void;
  handleTacticalHintOrPurge: () => void;
  tacticalHint: TacticalMoveHint | null;
}) => (
    <aside aria-label="Hold and power-ups" data-side-panel="right" className={cn("hidden lg:flex flex-col transition-opacity duration-(--nx-ui)", dimmed && "opacity-25 pointer-events-none")}>
        <Section title="Hold" aside={!holdAllowed ? 'Off' : holdUsedThisTurn ? 'Used' : 'Ready'} first>
            <HoldTool
                heldBlock={heldBlock}
                allowed={holdAllowed}
                usedThisTurn={holdUsedThisTurn}
                canSwapNow={canSwapHoldNow}
                getBlockColor={getBlockColor}
                onSwapClick={handleHoldSwap}
            />
        </Section>

        <Section title="Power-ups">
            {arePowerUpsAllowedInMode(gameMode) ? (
                <div className="flex items-center justify-between gap-1">
                    {equippedLoadout.map((slotId, slotIdx) => {
                        if (!slotId) {
                            return (
                                <ToolButton
                                    key={`desk-empty-${slotIdx}`}
                                    tool="empty"
                                    label="Empty"
                                    icon={<Plus className="w-5 h-5" aria-hidden="true" />}
                                    disabled
                                    ariaLabel={`Empty slot ${slotIdx + 1}. Choose power-ups in the Power-ups screen.`}
                                />
                            );
                        }
                        const pMeta = POWER_UPS.find(p => p.id === slotId);
                        const IconComp = pMeta?.icon || Zap;
                        const count = powerUpCounts[slotId] ?? 0;
                        const isTargeting = activeTargetPowerUp === slotId;
                        const isUndoDisabled = slotId === 'undo' && !hasUndoHistory;
                        const isAvailable = (gameMode === 'zen' || count > 0) && !isUndoDisabled;
                        return (
                            <ToolButton
                                key={`desk-slot-${slotIdx}-${slotId}`}
                                tool={slotId}
                                label={pMeta?.title.split(' ')[0] || slotId}
                                icon={<IconComp className="w-5 h-5" aria-hidden="true" />}
                                count={gameMode === 'zen' ? '∞' : count}
                                active={isTargeting}
                                disabled={!isAvailable && !isTargeting}
                                onClick={() => handleActivatePowerUpSlot(slotId)}
                                ariaLabel={`${pMeta?.title || slotId} power-up (${gameMode === 'zen' ? 'unlimited' : `${count} remaining`})`}
                                title={`${pMeta?.title || slotId}: ${pMeta?.description || ''}`}
                            />
                        );
                    })}
                    {gameMode !== 'zen' && (
                        <ToolButton
                            tool={gameMode === 'survival' ? 'purge' : 'hint'}
                            label={gameMode === 'survival' ? 'Purge' : 'Hint'}
                            icon={gameMode === 'survival'
                                ? <Zap className="w-5 h-5 text-danger" aria-hidden="true" />
                                : <Lightbulb className="w-5 h-5" aria-hidden="true" />}
                            active={!!tacticalHint && gameMode !== 'survival'}
                            onClick={handleTacticalHintOrPurge}
                            ariaLabel={gameMode === 'survival' ? 'Purge: pressure −50% for 100 points' : 'Hint: show a good move'}
                            title={gameMode === 'survival' ? 'Purge: pressure −50% for 100 points' : 'Hint: show a good move'}
                        />
                    )}
                </div>
            ) : (
                <p className="text-[13px] text-ink-muted flex items-center gap-2">
                    <Lock className="w-4 h-4 text-danger shrink-0" aria-hidden="true" />
                    {gameMode === 'hardcore' ? 'Off in Hardcore' : gameMode === 'puzzle' ? 'Off in Puzzle lab' : 'Off in the daily challenge'}
                </p>
            )}
        </Section>
    </aside>
);
