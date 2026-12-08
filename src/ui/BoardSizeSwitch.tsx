import React from 'react';
import { audio } from '../AudioEngine';
import { cn } from './cn';
import { BOARD_SIZES, useBoardSize } from './boardSize';

/**
 * Compact one-line board size switch (6×6 · 8×8 · 10×10). Writes the shared board size, so it
 * agrees with the home screen picker. `dense` drops the Fast/Classic/Strategic words.
 */
export function BoardSizeSwitch({ className, dense = false }: { className?: string; dense?: boolean }) {
  const [size, setSize] = useBoardSize();
  return (
    <div role="group" aria-label="Board size" className={cn('grid grid-cols-3 gap-1.5', className)} data-board-size-switch>
      {BOARD_SIZES.map((opt) => {
        const on = size === opt.size;
        return (
          <button
            key={opt.size}
            type="button"
            aria-pressed={on}
            aria-label={`${opt.label} board (${opt.desc.toLowerCase()})`}
            onClick={() => { audio.playTap(); setSize(opt.size); }}
            className={cn(
              'min-h-[48px] px-1 py-1 rounded-btn border-[1.5px] flex flex-col items-center justify-center leading-tight transition-colors',
              on ? 'bg-accent border-ink text-ink' : 'bg-surface border-line text-ink hover:bg-accent-soft'
            )}
          >
            <span className="font-display text-[15px] font-extrabold tabular-nums">{opt.label}</span>
            {!dense && <span className={cn('text-[13px] leading-tight', on ? 'text-ink' : 'text-ink-muted')}>{opt.desc}</span>}
          </button>
        );
      })}
    </div>
  );
}
