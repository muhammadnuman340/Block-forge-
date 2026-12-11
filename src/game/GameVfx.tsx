import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, cubicBezier } from 'motion/react';
import { ArrowLeftRight, Flame, Lock, Zap } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from '../ui/cn';
import type { BlockShape, OverdriveState } from '../GameEngine';
import type { FloatingCallout } from './GameTypes';
import { popupLineTone } from './popupTone';
import { NX_EASE } from '../designTokens';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Smooth number interpolation with RAF cleanup and reduced-motion/battery-saver compliance
/**
 * A number that counts up to its new value (ease-out cubic, like the NumanX design system's
 * `.count`), in a colour while it counts. `toneFor(gain)` picks that colour from the size of the
 * gain; the number goes back to its own colour when it lands. Reduce motion and battery saver
 * show the new value at once.
 */
export const AnimatedCounter = React.memo(({ value, toneFor, className, durationMs }: { value: number; toneFor?: (gain: number) => string; className?: string; durationMs?: number }) => {
  const [displayValue, setDisplayValue] = useState(value);
  const [tone, setTone] = useState<string | null>(null);
  const shownRef = React.useRef(value);

  useEffect(() => {
    const start = shownRef.current;
    const end = value;
    if (start === end) return;

    const isReduced =
      typeof document !== 'undefined' &&
      (document.documentElement.classList.contains('reduce-motion') ||
        document.documentElement.classList.contains('battery-saver'));
    if (isReduced || end < start) {
      shownRef.current = end;
      setDisplayValue(end);
      setTone(null);
      return;
    }

    // Longer for a bigger gain, so a big clear is seen counting: 450 ms to 1.1 s
    const duration = durationMs ?? Math.min(1100, 450 + (end - start) * 4);
    const startTime = performance.now();
    let rafId = 0;
    setTone(toneFor ? toneFor(end - start) : null);

    const animate = (currentTime: number) => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const v = Math.round(start + (end - start) * eased);
      shownRef.current = v;
      setDisplayValue(v);
      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      } else {
        shownRef.current = end;
        setDisplayValue(end);
        setTone(null);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, toneFor, durationMs]);

  return (
    <span className={cn('tabular-nums transition-colors', tone ?? className)} data-counting={tone ? 'true' : undefined}>
      {displayValue.toLocaleString()}
    </span>
  );
});

/** The number in a "+48" popup counts up from 0 while the popup is in view (0.5 s). */
const PopupNumber = ({ to }: { to: number }) => {
  const [v, setV] = useState(0);
  useEffect(() => { setV(to); }, [to]);
  return <AnimatedCounter value={v} durationMs={500} />;
};

/** A popup line: "+48" or "+12 coins" counts its number up; any other line is shown as it is. */
const PopupLine = ({ line }: { line: string }) => {
  const m = /^\+(\d[\d,]*)( .*)?$/.exec(line.trim());
  if (!m) return <>{line}</>;
  const n = Number(m[1].replace(/,/g, ''));
  return <span aria-label={line.trim()}>+<PopupNumber to={n} />{m[2] ?? ''}</span>;
};

// Compositor-only particle bursts for cleared lines
// Flat confetti in the block colours, each square outlined in ink
const CONFETTI = ['var(--color-accent)', 'var(--color-coral)', 'var(--color-sky)', 'var(--color-mint)', 'var(--color-violet)', 'var(--color-tangerine)', 'var(--color-ink)'];

export const LineClearParticles = React.memo(
  ({
    r,
    c,
    gridSize,
    colorClass = 'bg-surface',
  }: {
    r?: number;
    c?: number;
    gridSize: number;
    colorClass?: string;
    key?: string | number;
  }) => {
    const particles = React.useMemo(
      () =>
        Array.from({ length: 16 }).map((_, i) => ({
          id: i,
          pos: ((i + 0.5) / 16) * 100,
          driftX: ((i % 5) - 2) * 22,
          driftY: -50 - (i % 4) * 26,
          life: 0.36 + (i % 3) * 0.07,
          spin: ((i % 2) ? 1 : -1) * (90 + (i % 4) * 45),
          fill: CONFETTI[i % CONFETTI.length],
        })),
      []
    );

    return (
      <div
        className="absolute pointer-events-none inset-0 z-[100]"
        style={{
          top: r !== undefined ? `${(r / gridSize) * 100}%` : 0,
          left: c !== undefined ? `${(c / gridSize) * 100}%` : 0,
          width: r !== undefined ? '100%' : `${100 / gridSize}%`,
          height: c !== undefined ? '100%' : `${100 / gridSize}%`,
        }}
      >
        {particles.map(p => (
          <motion.div
            key={p.id}
            initial={{
              x: r !== undefined ? `${p.pos}%` : '50%',
              y: c !== undefined ? `${p.pos}%` : '50%',
              scale: 0,
              opacity: 1,
            }}
            animate={{
              translateY: r !== undefined ? [0, p.driftY] : 0,
              translateX: c !== undefined ? [0, p.driftX] : 0,
              scale: [0, 1.25, 0.6],
              rotate: [0, p.spin],
              opacity: [1, 1, 0],
            }}
            transition={{ duration: p.life, ease: NX_EASE }}
            // Flat NumanX confetti: yellow squares with an ink outline, and solid ink squares
            className={cn('absolute rounded-cell border border-ink', colorClass === 'bg-surface' ? '' : '')}
            style={{ width: 8, height: 8, backgroundColor: p.fill }}
          />
        ))}
      </div>
    );
  }
);

// Fast line sweep flash
export const ClearShine = React.memo(({ r, c, gridSize }: { r?: number; c?: number; gridSize: number }) => {
  return (
    <motion.div
      initial={{ opacity: 0, scaleX: 0, scaleY: 0 }}
      animate={{
        opacity: [0, 1, 0],
        scaleX: r !== undefined ? [0, 1.15, 1] : 1,
        scaleY: c !== undefined ? [0, 1.15, 1] : 1,
      }}
      transition={{ duration: 0.24, ease: NX_EASE }}
      className="absolute z-[110] pointer-events-none bg-accent"
      style={{
        top: r !== undefined ? `${(r / gridSize) * 100}%` : 0,
        left: c !== undefined ? `${(c / gridSize) * 100}%` : 0,
        width: r !== undefined ? '100%' : `${100 / gridSize}%`,
        height: c !== undefined ? '100%' : `${100 / gridSize}%`,
      }}
    />
  );
});

// Poster callouts: one easing per keyframe segment (in, hold, out) so the times below hold the chip on screen
const POSTER_EASE = cubicBezier(...NX_EASE);
/** How long a normal popup stays (seconds). GameBoard removes it a little after this. */
export const POPUP_SECONDS = 1;

// Floating callouts overlay layer
export const FloatingCalloutsLayer = React.memo(
  ({
    items,
    onRemove,
  }: {
    items: FloatingCallout[];
    onRemove: (id: number) => void;
  }) => (
    <AnimatePresence>
      {items.map(t => (
        <motion.div
          key={t.id}
          initial={{ opacity: 0, y: t.y, x: t.x, scale: 0.45 }}
          animate={{
            opacity: [0, 1, 1, 0],
            y: t.y - 95,
            x: t.x,
            scale: [0.45, 1.25, 1.05, 0.85],
          }}
          exit={{ opacity: 0, scale: 0 }}
          transition={
            t.poster
              ? // Poster: in fast, hold so the big line can be read, then out
                { duration: 1.3, times: [0, 0.15, 0.8, 1], ease: [POSTER_EASE, 'linear', POSTER_EASE] }
              : // Popup: in fast, fully visible for most of its second, then out (was a slow fade that the
                // board removed before it was ever fully visible)
                { duration: POPUP_SECONDS, times: [0, 0.15, 0.75, 1], ease: [POSTER_EASE, 'linear', POSTER_EASE] }
          }
          onAnimationComplete={() => onRemove(t.id)}
          className={cn(
            // Callout text: Archivo 900 with no box around it, outlined in the page colour so it reads
            // over any block. Colours per line come from popupLineTone (errors in red)
            'fixed pointer-events-none z-[200] font-display font-black text-lg sm:text-2xl text-center floating-text nx-callout',
            'leading-tight',
            t.poster && 'max-w-[calc(100vw-24px)]',
            t.color,
            /text-danger/.test(t.color || '') ? '' : 'text-ink'
          )}
          style={{ translateX: '-50%', translateY: '-50%' }}
        >
          {/* Each line in the colour of what it says (src/game/popupTone.ts) */}
          {t.text.split('\n').map((line, i) => (
            <span
              key={i}
              className={cn(
                'block',
                popupLineTone(line, t.color),
                t.poster && i === 0 && 'text-[min(var(--text-poster),11vw)] leading-[0.95] tracking-[-0.035em]',
                t.poster && i === 1 && 'mt-1'
              )}
            >
              <PopupLine line={line} />
            </span>
          ))}
        </motion.div>
      ))}
    </AnimatePresence>
  )
);

// Power meter Gauge Bar
export const OverdriveMeterBar = React.memo(
  ({
    overdrive,
    boostAllowed,
    compact = false,
  }: {
    overdrive: OverdriveState;
    boostAllowed: boolean;
    compact?: boolean;
  }) => {
    const isActive = overdrive.activeMovesLeft > 0;
    const pct = isActive ? 100 : Math.min(100, Math.max(0, overdrive.charge));
    const label = isActive ? (boostAllowed ? 'Power ×1.5' : 'Power meter full') : compact ? 'Power' : 'Power meter';
    const value = isActive ? `${overdrive.activeMovesLeft} ${overdrive.activeMovesLeft === 1 ? 'move' : 'moves'} left` : `${Math.round(overdrive.charge)}%`;
    const icon = isActive ? <Flame className="w-3.5 h-3.5 text-ink shrink-0" aria-hidden="true" /> : <Zap className="w-3.5 h-3.5 text-ink shrink-0" aria-hidden="true" />;
    // Plain text and a thin bar: no box around the numbers (top bar rule)
    const bar = (
      <div
        className={cn('h-1.5 bg-line rounded-full overflow-hidden', compact ? 'flex-1 min-w-[36px]' : 'w-full')}
        role="progressbar"
        aria-label="Power meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div
          className={cn('h-full rounded-full transition-all bg-accent', isActive && 'bg-ink')}
          style={{ width: `${pct}%` }}
        />
      </div>
    );
    if (compact) {
      return (
        <div data-power-meter className="w-full flex items-center gap-2 text-[13px] tabular-nums font-bold text-ink">
          <span className="flex items-center gap-1 whitespace-nowrap">{icon}{label}</span>
          {bar}
          <span className="whitespace-nowrap">{value}</span>
        </div>
      );
    }
    return (
      <div data-power-meter className="w-full">
        <div className="flex items-center justify-between text-[13px] tabular-nums font-bold mb-1 text-ink">
          <span className="flex items-center gap-1">{icon}{isActive && boostAllowed ? 'Power ×1.5 active' : label}</span>
          <span className="tabular-nums">{value}</span>
        </div>
        {bar}
      </div>
    );
  }
);

// Tactical Hold / Swap Pocket Widget
export const HoldSlotWidget = React.memo(
  ({
    heldBlock,
    allowed,
    usedThisTurn,
    canSwapNow,
    getBlockColor,
    onSwapClick,
    compact = false,
  }: {
    heldBlock: BlockShape | null;
    allowed: boolean;
    usedThisTurn: boolean;
    canSwapNow: boolean;
    getBlockColor: (colorIdx: number) => string;
    onSwapClick: () => void;
    compact?: boolean;
  }) => {
    if (!allowed) {
      return (
        <div
          className={cn(
            'rounded-card border border-line bg-surface-soft flex items-center justify-center gap-1.5 text-ink-muted',
            compact ? 'w-12 h-12 flex-col' : 'w-full py-3 px-3'
          )}
          title="Hold is off in this mode"
        >
          <Lock className="w-3.5 h-3.5" />
          <span className="text-[13px] tabular-nums font-bold">Off</span>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={onSwapClick}
        disabled={!canSwapNow}
        aria-label={
          heldBlock
            ? `Swap held piece with tray (Press H). ${usedThisTurn ? 'Already used this turn.' : 'Ready.'}`
            : `Hold a tray piece for later (Press H). ${usedThisTurn ? 'Already used this turn.' : 'Ready.'}`
        }
        title={usedThisTurn ? 'Hold swap resets after your next placement' : 'Hold / Swap Piece (Shortcut: H)'}
        className={cn(
          'relative rounded-card border transition-all flex items-center justify-center group active:scale-95',
          compact ? 'w-12 h-12' : 'w-full min-h-[76px] px-3 py-2 flex-col gap-1.5',
          !canSwapNow
            ? 'bg-surface-soft border-line opacity-50 cursor-not-allowed'
            : heldBlock
              ? 'bg-ink border-ink hover:border-ink cursor-pointer'
              : 'bg-accent-soft border-[1.5px] border-ink hover:bg-accent text-ink cursor-pointer'
        )}
      >
        <div className="absolute -top-1.5 -left-1.5 bg-surface border border-line-strong text-ink text-[13px] tabular-nums font-black px-1 h-4 flex items-center justify-center rounded-nx-sm tracking-tighter">
          Hold
        </div>
        {heldBlock ? (
          <div
            className="grid gap-[1.5px]"
            style={{ gridTemplateColumns: `repeat(${heldBlock.grid[0].length}, 1fr)` }}
          >
            {heldBlock.grid.map((row, r) =>
              row.map((cell, c) =>
                cell === 0 ? null : (
                  <div
                    key={`${r}-${c}`}
                    className={cn('rounded-cell nx-tile nx-tile-sm', getBlockColor(heldBlock.color))}
                    style={{
                      gridColumn: c + 1,
                      gridRow: r + 1,
                      width: compact ? 7 : 12,
                      height: compact ? 7 : 12,
                    }}
                  />
                )
              )
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-ink group-hover:text-ink transition-colors">
            <ArrowLeftRight className={cn(compact ? 'w-4 h-4' : 'w-5 h-5')} />
            {!compact && (
              <span className="text-[13px] tabular-nums font-bold mt-1">
                Press H or Tap
              </span>
            )}
          </div>
        )}
      </button>
    );
  }
);
