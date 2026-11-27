import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeftRight, Flame, Lock, Zap } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { BlockShape, OverdriveState } from '../GameEngine';
import type { FloatingCallout } from './GameTypes';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Smooth number interpolation with RAF cleanup and reduced-motion/battery-saver compliance
export const AnimatedCounter = React.memo(({ value }: { value: number }) => {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const start = displayValue;
    const end = value;
    if (start === end) return;

    const isReduced =
      typeof document !== 'undefined' &&
      (document.documentElement.classList.contains('reduce-motion') ||
        document.documentElement.classList.contains('battery-saver'));
    if (isReduced) {
      setDisplayValue(end);
      return;
    }

    const startTime = performance.now();
    const duration = 220;
    let rafId = 0;

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.floor(start + (end - start) * easeProgress));

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      } else {
        setDisplayValue(end);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value]);

  return <span className="tabular-nums">{displayValue.toLocaleString()}</span>;
});

// Compositor-only particle bursts for cleared lines
export const LineClearParticles = React.memo(
  ({
    r,
    c,
    gridSize,
    colorClass = 'bg-white',
  }: {
    r?: number;
    c?: number;
    gridSize: number;
    colorClass?: string;
    key?: string | number;
  }) => {
    const particles = React.useMemo(
      () =>
        Array.from({ length: 12 }).map((_, i) => ({
          id: i,
          pos: ((i + 0.5) / 12) * 100,
          driftX: ((i % 5) - 2) * 18,
          driftY: -45 - (i % 4) * 22,
          life: 0.28 + (i % 3) * 0.06,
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
              scale: [0, 1.35, 0],
              opacity: [1, 1, 0],
            }}
            transition={{ duration: p.life, ease: 'easeOut' }}
            className={cn('absolute rounded-full shadow-[0_0_8px_currentColor]', colorClass)}
            style={{ width: 6, height: 6 }}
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
        backgroundColor: ['#ffffff', '#00f0ff', '#ffffff'],
      }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="absolute z-[110] pointer-events-none"
      style={{
        top: r !== undefined ? `${(r / gridSize) * 100}%` : 0,
        left: c !== undefined ? `${(c / gridSize) * 100}%` : 0,
        width: r !== undefined ? '100%' : `${100 / gridSize}%`,
        height: c !== undefined ? '100%' : `${100 / gridSize}%`,
        boxShadow: '0 0 32px #ffffff, 0 0 64px #00f0ff',
      }}
    />
  );
});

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
          transition={{ duration: 0.9, ease: 'circOut' }}
          onAnimationComplete={() => onRemove(t.id)}
          className={cn(
            'fixed pointer-events-none z-[200] font-black italic tracking-wider drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)] text-lg sm:text-3xl text-center floating-text whitespace-pre-line',
            t.color
          )}
          style={{ translateX: '-50%', translateY: '-50%' }}
        >
          {t.text}
        </motion.div>
      ))}
    </AnimatePresence>
  )
);

// Forge Overdrive Gauge Bar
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
    return (
      <div
        className={cn(
          'w-full rounded-xl border transition-all backdrop-blur-md',
          compact ? 'px-2.5 py-1.5' : 'px-3 py-2.5',
          isActive
            ? 'bg-gradient-to-r from-amber-500/20 via-fuchsia-500/20 to-nx-cyan/20 border-amber-300/60 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
            : 'bg-black/45 border-white/10'
        )}
      >
        <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider mb-1">
          <span className={cn('flex items-center gap-1', isActive ? 'text-amber-300' : 'text-slate-300')}>
            {isActive ? <Flame className="w-3.5 h-3.5 text-amber-300" /> : <Zap className="w-3 h-3 text-nx-cyan" />}
            {isActive
              ? boostAllowed
                ? 'OVERDRIVE 1.5×'
                : 'FLOW SURGE'
              : 'FORGE OVERDRIVE'}
          </span>
          <span className={cn('tabular-nums', isActive ? 'text-white' : 'text-nx-cyan')}>
            {isActive ? `${overdrive.activeMovesLeft} MOVES` : `${Math.round(overdrive.charge)}%`}
          </span>
        </div>
        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-200',
              isActive
                ? 'bg-gradient-to-r from-amber-400 via-fuchsia-400 to-nx-cyan'
                : 'bg-gradient-to-r from-nx-cyan to-indigo-400'
            )}
            style={{ width: `${isActive ? 100 : Math.min(100, Math.max(0, overdrive.charge))}%` }}
          />
        </div>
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
            'rounded-2xl border border-white/10 bg-white/[0.03] flex items-center justify-center gap-1.5 text-slate-500',
            compact ? 'w-12 h-12 flex-col' : 'w-full py-3 px-3'
          )}
          title="Hold pocket disabled in competitive/hardcore modes"
        >
          <Lock className="w-3.5 h-3.5" />
          <span className="text-[8px] font-mono font-bold uppercase tracking-wider">LOCKED</span>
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
          'relative rounded-2xl border transition-all flex items-center justify-center group active:scale-95',
          compact ? 'w-12 h-12' : 'w-full min-h-[76px] px-3 py-2 flex-col gap-1.5',
          !canSwapNow
            ? 'bg-white/5 border-white/10 opacity-50 cursor-not-allowed'
            : heldBlock
              ? 'bg-indigo-950/70 border-nx-cyan/50 hover:border-nx-cyan shadow-[0_0_14px_rgba(0,240,255,0.2)] cursor-pointer'
              : 'bg-slate-900/80 border-white/20 hover:border-nx-cyan/60 cursor-pointer'
        )}
      >
        <div className="absolute -top-1.5 -left-1.5 bg-slate-900 border border-white/25 text-slate-200 text-[7px] font-mono font-black px-1 h-4 flex items-center justify-center rounded uppercase tracking-tighter">
          HOLD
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
                    className={cn('rounded-[2px] border border-white/40', getBlockColor(heldBlock.color))}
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
          <div className="flex flex-col items-center justify-center text-slate-300 group-hover:text-nx-cyan transition-colors">
            <ArrowLeftRight className={cn(compact ? 'w-4 h-4' : 'w-5 h-5')} />
            {!compact && (
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider mt-1">
                Press H or Tap
              </span>
            )}
          </div>
        )}
      </button>
    );
  }
);
