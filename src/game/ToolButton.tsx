import React from 'react';
import { ArrowLeftRight, Lock } from 'lucide-react';
import { twMerge } from '../ui/cn';
import type { BlockShape } from '../GameEngine';
import { toolTone } from './toolTone';

/**
 * In-game tool without a box (1.3.0 clean-up): an icon with its name under it and, when it has
 * one, its count beside the icon. Only the tool being used gets the yellow disc (yellow means
 * active). A tool that can't be used now is greyed. Each tool has its own colour for its icon
 * and name (src/game/toolTone.ts); on the yellow disc the icon turns ink.
 */
export function ToolButton({
  label, icon, count, active = false, disabled = false, onClick, ariaLabel, title, tool, countTone = 'text-ink',
}: {
  label: string;
  icon: React.ReactNode;
  count?: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  ariaLabel: string;
  title?: string;
  tool: string;
  countTone?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={active || undefined}
      title={title}
      data-tool={tool}
      className={twMerge(
        'relative min-w-[52px] min-h-[52px] px-1 flex flex-col items-center justify-center gap-0.5 rounded-btn',
        toolTone(tool),
        'transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink',
        disabled && 'text-ink-muted opacity-45 cursor-not-allowed'
      )}
    >
      <span className={twMerge('relative w-9 h-9 flex items-center justify-center rounded-full', active && 'bg-accent text-ink')}>
        {icon}
        {count !== undefined && (
          <span data-tool-count className={twMerge('absolute -top-1 -right-2.5 min-w-[13px] text-[13px] font-black tabular-nums leading-none', countTone)}>
            {count}
          </span>
        )}
      </span>
      <span className="text-[13px] font-bold leading-none whitespace-nowrap">{label}</span>
    </button>
  );
}

/** Hold as a box-less tool: the held piece in place of the icon. */
export function HoldTool({
  heldBlock, allowed, usedThisTurn, canSwapNow, getBlockColor, onSwapClick,
}: {
  heldBlock: BlockShape | null;
  allowed: boolean;
  usedThisTurn: boolean;
  canSwapNow: boolean;
  getBlockColor: (colorIdx: number) => string;
  onSwapClick: () => void;
}) {
  if (!allowed) {
    return <ToolButton tool="hold" label="Hold" icon={<Lock className="w-5 h-5" aria-hidden="true" />} disabled ariaLabel="Hold is off in this mode" title="Hold is off in this mode" />;
  }
  const piece = heldBlock ? (
    <span className="grid gap-[1.5px]" style={{ gridTemplateColumns: `repeat(${heldBlock.grid[0].length}, 1fr)` }} aria-hidden="true">
      {heldBlock.grid.map((row, r) => row.map((cell, c) => cell === 0 ? null : (
        <span key={`${r}-${c}`} className={twMerge('rounded-cell nx-tile nx-tile-sm', getBlockColor(heldBlock.color))} style={{ gridColumn: c + 1, gridRow: r + 1, width: 7, height: 7 }} />
      )))}
    </span>
  ) : <ArrowLeftRight className="w-5 h-5" aria-hidden="true" />;
  return (
    <ToolButton
      tool="hold"
      label={heldBlock ? 'Swap' : 'Hold'}
      icon={piece}
      disabled={!canSwapNow}
      onClick={onSwapClick}
      ariaLabel={heldBlock
        ? `Swap held piece with tray (Press H). ${usedThisTurn ? 'Already used this turn.' : 'Ready.'}`
        : `Hold a tray piece for later (Press H). ${usedThisTurn ? 'Already used this turn.' : 'Ready.'}`}
      title={usedThisTurn ? 'Hold swap resets after your next placement' : 'Hold or swap a piece (H)'}
    />
  );
}
