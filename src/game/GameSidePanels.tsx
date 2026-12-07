import React from 'react';
import { Zap, Lightbulb, Lock, Keyboard, Magnet } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from '../ui/cn';
import {
  canShowGhostPreview, arePowerUpsAllowedInMode,
  type BlockShape, type BoardTelemetry, type OverdriveState, type TacticalMoveHint,
} from '../GameEngine';
import { POWER_UPS } from '../PowerUpsSystem';
import { OverdriveMeterBar, HoldSlotWidget } from './GameVfx';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MODE_NAMES: Record<string, string> = {
  classic: 'Classic', endless: 'Endless', zen: 'Zen', time_attack: 'Blitz', survival: 'Survival',
  level: 'Campaign', campaign: 'Campaign', ghost: 'Ghost rival', event: 'Token hunt', weekly: 'Tournament',
  daily: 'Daily', puzzle: 'Puzzle lab', dna: 'DNA lab', hardcore: 'Hardcore',
};

/** Desktop (lg+) left panel: power meter, this game's settings and the keyboard guide. */
export const LeftStatusPanel = React.memo(({
  dimmed, gameMode, gridSize, overdrive, overdriveBoostAllowed, turnsPlayed,
}: {
  dimmed: boolean;
  gameMode: string;
  gridSize: number;
  overdrive: OverdriveState;
  overdriveBoostAllowed: boolean;
  turnsPlayed: number;
}) => (
    <aside aria-label="Game status" className={cn("hidden lg:flex flex-col gap-3 transition-opacity duration-(--nx-ui)", dimmed && "opacity-25 pointer-events-none")}>
        {gameMode !== 'zen' && overdriveBoostAllowed && (
            <div className="rounded-card bg-surface-soft border border-line p-3.5">
                <OverdriveMeterBar overdrive={overdrive} boostAllowed={overdriveBoostAllowed} />
                <p className="text-[13px] text-ink-muted mt-2 leading-relaxed">
                    {overdriveBoostAllowed
                        ? 'Clear lines to fill the power meter. When it’s full, you score ×1.5 for 3 moves. Clearing several lines adds moves.'
                        : 'Clear lines to fill the power meter. In competitive modes it doesn’t change your score.'}
                </p>
            </div>
        )}

        <div className="rounded-card bg-surface-soft border border-line p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
                <span className="text-[13px] tabular-nums font-bold text-ink-muted">This game</span>
                <span className="text-[13px] tabular-nums font-black text-ink">{gridSize}×{gridSize}</span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
                <span className="text-ink-muted">Mode</span>
                <span className="font-bold text-ink">{MODE_NAMES[gameMode] ?? gameMode}</span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
                <span className="text-ink-muted">Snap assist</span>
                <span className={cn("tabular-nums text-[13px] font-bold flex items-center gap-1", canShowGhostPreview(gameMode) ? "text-success" : "text-danger")}>
                    <Magnet className="w-3 h-3" /> {canShowGhostPreview(gameMode) ? 'On' : 'Off'}
                </span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
                <span className="text-ink-muted">Turns played</span>
                <span className="tabular-nums font-bold text-ink tabular-nums">{turnsPlayed}</span>
            </div>
        </div>

        <div className="rounded-card bg-surface-soft border border-line p-3.5">
            <div className="flex items-center gap-1.5 text-[13px] tabular-nums font-bold text-ink-muted mb-2">
                <Keyboard className="w-3.5 h-3.5 text-ink" /> Keyboard
            </div>
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[13px] tabular-nums text-ink">
                <span><kbd className="px-1 py-0.5 rounded-nx-sm bg-surface-soft text-ink">1-3</kbd> Pick</span>
                <span><kbd className="px-1 py-0.5 rounded-nx-sm bg-surface-soft text-ink">H</kbd> Hold</span>
                <span><kbd className="px-1 py-0.5 rounded-nx-sm bg-surface-soft text-ink">←↑↓→</kbd> Aim</span>
                <span><kbd className="px-1 py-0.5 rounded-nx-sm bg-surface-soft text-ink">↵</kbd> Place</span>
            </div>
        </div>
    </aside>
));

/** Desktop (lg+) right panel: Hold, power-ups, hint and board space. */
export const RightToolsPanel = ({
  dimmed, gameMode, holdAllowed, holdUsedThisTurn, heldBlock, canSwapHoldNow, getBlockColor, handleHoldSwap,
  equippedLoadout, powerUpCounts, activeTargetPowerUp, hasUndoHistory, handleActivatePowerUpSlot,
  handleTacticalHintOrPurge, tacticalHint, boardTelemetry,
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
  boardTelemetry: BoardTelemetry;
}) => (
    <aside aria-label="Hold and Power-Ups" className={cn("hidden lg:flex flex-col gap-3 transition-opacity duration-(--nx-ui)", dimmed && "opacity-25 pointer-events-none")}>
        <div className="rounded-card bg-surface-soft border border-line p-3.5">
            <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] tabular-nums font-bold text-ink-muted">Hold</span>
                <span className="text-[13px] tabular-nums font-bold text-ink">
                    {!holdAllowed ? 'Locked' : holdUsedThisTurn ? 'Used' : 'Ready'}
                </span>
            </div>
            <HoldSlotWidget
                heldBlock={heldBlock}
                allowed={holdAllowed}
                usedThisTurn={holdUsedThisTurn}
                canSwapNow={canSwapHoldNow}
                getBlockColor={getBlockColor}
                onSwapClick={handleHoldSwap}
            />
        </div>

        <div className="rounded-card bg-surface-soft border border-line p-3.5">
            <div className="flex items-center justify-between mb-2.5">
                <span className="text-[13px] tabular-nums font-bold text-ink-muted">Power-ups</span>
                <span className="text-[13px] tabular-nums font-bold text-ink-muted">
                    {arePowerUpsAllowedInMode(gameMode) ? '3 slots' : 'Locked'}
                </span>
            </div>
            {arePowerUpsAllowedInMode(gameMode) ? (
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        {equippedLoadout.map((slotId, slotIdx) => {
                            if (!slotId) {
                                return (
                                    <div
                                        key={`desk-empty-${slotIdx}`}
                                        className="w-12 h-12 rounded-btn border border-dashed border-line bg-surface-soft flex items-center justify-center text-[13px] font-bold text-ink-muted"
                                    >
                                        S{slotIdx + 1}
                                    </div>
                                );
                            }
                            const pMeta = POWER_UPS.find(p => p.id === slotId);
                            const IconComp = pMeta?.icon || Zap;
                            const count = powerUpCounts[slotId] ?? 0;
                            const isTargeting = activeTargetPowerUp === slotId;
                            const isUndoDisabled = slotId === 'undo' && !hasUndoHistory;
                            const isAvailable = (gameMode === 'zen' || count > 0) && !isUndoDisabled;
                            return (
                                <button
                                    key={`desk-slot-${slotIdx}-${slotId}`}
                                    onClick={() => handleActivatePowerUpSlot(slotId)}
                                    aria-label={`${pMeta?.title || slotId} power-up (${gameMode === 'zen' ? 'unlimited' : `${count} remaining`})`}
                                    aria-pressed={isTargeting}
                                    title={`${pMeta?.title || slotId}: ${pMeta?.description || ''}`}
                                    className={cn(
                                        "relative flex-1 h-12 rounded-btn transition-all flex items-center justify-center group active:scale-95",
                                        isTargeting
                                            ? "bg-accent border-2 border-ink text-ink"
                                            : isAvailable
                                                ? "bg-accent-soft border-[1.5px] border-ink hover:bg-accent text-ink"
                                                : "bg-surface-soft border border-line text-ink-muted opacity-50 cursor-not-allowed grayscale"
                                    )}
                                >
                                    <div className="absolute -top-1.5 -right-1.5 text-on-ink text-[13px] font-black px-1.5 h-4 flex items-center justify-center rounded-full z-10 shadow bg-ink">
                                        {gameMode === 'zen' ? '∞' : count}
                                    </div>
                                    <IconComp className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                </button>
                            );
                        })}
                    </div>
                    {gameMode !== 'zen' && (
                        <button
                            type="button"
                            onClick={handleTacticalHintOrPurge}
                            className={cn(
                                "w-full min-h-[44px] px-3 py-2 rounded-btn border text-[13px] tabular-nums font-bold flex items-center justify-center gap-2 transition-all active:scale-95",
                                gameMode === 'survival'
                                    ? "bg-danger/10 border-line text-danger hover:bg-danger/10"
                                    : tacticalHint
                                        ? "bg-accent border-ink text-ink"
                                        : "bg-accent-soft border-ink text-ink hover:bg-accent"
                            )}
                        >
                            {gameMode === 'survival' ? (
                                <>
                                    <Zap className="w-4 h-4 text-danger" />
                                    Clear pressure (−1k)
                                </>
                            ) : (
                                <>
                                    <Lightbulb className="w-4 h-4 text-ink" />
                                    Hint
                                </>
                            )}
                        </button>
                    )}
                </div>
            ) : (
                <div className="text-[13px] text-ink-muted flex items-center gap-2 py-2">
                    <Lock className="w-4 h-4 text-danger shrink-0" />
                    <span>{gameMode === 'hardcore' ? 'Off in Hardcore' : 'Off in the daily challenge'}</span>
                </div>
            )}
        </div>

        <div className="rounded-card bg-surface-soft border border-line p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[13px] tabular-nums font-bold">
                <span className="text-ink-muted">Board space</span>
                <span className={cn("tabular-nums", boardTelemetry.occupancyPct >= 85 ? "text-danger" : boardTelemetry.occupancyPct >= 68 ? "text-ink" : "text-ink")}>
                    {boardTelemetry.occupancyPct}%
                </span>
            </div>
            <div className="w-full h-1.5 bg-surface-soft rounded-full overflow-hidden">
                <div
                    className={cn("h-full rounded-full transition-all", boardTelemetry.occupancyPct >= 85 ? "bg-danger" : boardTelemetry.occupancyPct >= 68 ? "bg-accent" : "bg-ink")}
                    style={{ width: `${boardTelemetry.occupancyPct}%` }}
                />
            </div>
            <div className="flex justify-between text-[13px] tabular-nums text-ink-muted tabular-nums pt-0.5">
                <span>{boardTelemetry.emptyCells} open cells</span>
                <span>{boardTelemetry.playableCount}/3 fit</span>
            </div>
        </div>
    </aside>
);
