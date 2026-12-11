import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { NX_DURATION, NX_EASE } from '../designTokens';
import { NEW_OBSTACLE_INTRO, ObstacleSwatch, type NewObstacle } from './ObstacleArt';

/** One-time card the first time a crate, a bomb, a vine, a balloon or steel is on a Campaign board. */
export const ObstacleIntroModal = React.memo(({ kind, onClose }: { kind: NewObstacle | null; onClose: () => void }) => {
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const titleId = React.useId();

  React.useEffect(() => {
    if (!kind) return;
    const t = window.setTimeout(() => buttonRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [kind, onClose]);

  const intro = kind ? NEW_OBSTACLE_INTRO[kind] : null;

  return (
    <AnimatePresence>
      {kind && intro && (
        <motion.div
          key={kind}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: NX_DURATION.press, ease: NX_EASE }}
          className="fixed inset-0 z-[300] bg-scrim/40 flex items-end sm:items-center justify-center p-3 sm:p-6"
          onPointerDown={e => e.stopPropagation()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            data-obstacle-intro={kind}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            transition={{ duration: NX_DURATION.ui, ease: NX_EASE }}
            className="w-full max-w-[400px] bg-surface rounded-panel border border-line p-5 sm:p-6 nx-float"
          >
            <p className="text-[13px] font-semibold text-ink-muted">New obstacle</p>
            <div className="mt-3 flex items-center gap-4">
              <ObstacleSwatch kind={kind} size="lg" timer={kind === 'bomb' ? 8 : undefined} />
              <h2 id={titleId} className="font-display text-[22px] font-extrabold text-ink leading-tight">{intro.title}</h2>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-ink">{intro.body}</p>
            <button
              ref={buttonRef}
              type="button"
              onClick={onClose}
              className="mt-5 w-full min-h-[52px] rounded-btn bg-ink text-on-ink font-display font-bold text-base hover:bg-ink/85 transition-colors"
            >
              Got it
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
