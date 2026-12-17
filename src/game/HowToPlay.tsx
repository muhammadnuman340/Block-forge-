import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { NX_DURATION, NX_EASE } from '../designTokens';
import { ObstacleObject } from './ObstacleArt';
import { OBSTACLE_GUIDE } from './ObstacleGuide';

const SEEN_KEY = 'nx_seen_how_to_play';

export const hasSeenHowToPlay = (): boolean => {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return true; // storage blocked: don't nag on every game
  }
};

export const markHowToPlaySeen = () => {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* storage blocked: nothing to persist */
  }
};

// Flat NumanX illustrations: ink outlines, yellow fills, no gradients or shadows.
const INK = 'var(--color-ink)';
const YELLOW = 'var(--color-accent)';
const SOFT = 'var(--color-surface-soft)';
const LINE = 'var(--color-line-strong)';
const WHITE = 'var(--color-surface)';

const Cell = ({ x, y, fill = SOFT, s = 22 }: { x: number; y: number; fill?: string; s?: number }) => (
  <rect x={x} y={y} width={s} height={s} rx={4} fill={fill} stroke={fill === SOFT ? LINE : INK} strokeWidth={fill === SOFT ? 1.5 : 3} />
);

const Board = ({ filled = [] as [number, number, string?][] }) => {
  const map = new Map(filled.map(([r, c, f]) => [`${r}-${c}`, f ?? YELLOW]));
  return (
    <>
      {Array.from({ length: 5 }).map((_, r) =>
        Array.from({ length: 5 }).map((_, c) => (
          <Cell key={`${r}-${c}`} x={40 + c * 26} y={14 + r * 26} fill={map.get(`${r}-${c}`) ?? SOFT} />
        ))
      )}
    </>
  );
};

const DragArt = () => (
  <svg viewBox="0 0 210 200" className="w-full h-full" aria-hidden="true">
    <Board filled={[[4, 0, INK], [4, 1, INK], [3, 0, INK]]} />
    {/* piece in the tray, with an arrow up onto the board */}
    <Cell x={70} y={164} fill={YELLOW} s={18} />
    <Cell x={90} y={164} fill={YELLOW} s={18} />
    <Cell x={110} y={164} fill={YELLOW} s={18} />
    <path d="M168 176 C 186 150, 186 120, 160 96" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
    <path d="M160 96 l 12 2 M160 96 l 3 11" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
  </svg>
);

const ClearArt = () => (
  <svg viewBox="0 0 210 200" className="w-full h-full" aria-hidden="true">
    <Board filled={[[2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [4, 0, INK], [3, 4, INK]]} />
    {/* burst lines around the full row */}
    {[[28, 78, 18, 72], [28, 92, 16, 98], [182, 78, 194, 72], [182, 92, 196, 98]].map(([x1, y1, x2, y2], i) => (
      <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={3} strokeLinecap="round" />
    ))}
    <rect x={124} y={150} width={66} height={32} rx={9} fill={YELLOW} stroke={INK} strokeWidth={3} />
    <text x={157} y={172} textAnchor="middle" fontFamily="Archivo, sans-serif" fontWeight={900} fontSize={17} fill={INK}>+13</text>
  </svg>
);

const NoFitArt = () => (
  <svg viewBox="0 0 210 200" className="w-full h-full" aria-hidden="true">
    <Board
      filled={[
        [0, 0, INK], [0, 2, INK], [0, 4, INK], [1, 1, INK], [1, 3, INK], [2, 0, INK], [2, 2, INK],
        [2, 4, INK], [3, 1, INK], [3, 3, INK], [4, 0, INK], [4, 2, INK], [4, 4, INK],
      ]}
    />
    <Cell x={74} y={164} fill={YELLOW} s={18} />
    <Cell x={94} y={164} fill={YELLOW} s={18} />
    <Cell x={94} y={144} fill={YELLOW} s={18} />
    <circle cx={150} cy={170} r={14} fill={WHITE} stroke={INK} strokeWidth={3} />
    <path d="M144 164 l12 12 M156 164 l-12 12" stroke={INK} strokeWidth={3} strokeLinecap="round" />
  </svg>
);

const BadgeArt = () => (
  <svg viewBox="0 0 210 200" className="w-full h-full" aria-hidden="true">
    {[['Bronze', '0', 30, WHITE], ['Silver', '1,000', 82, WHITE], ['Gold', '3,000', 134, YELLOW]].map(([name, pts, y, fill]) => (
      <g key={name as string}>
        <rect x={30} y={y as number} width={150} height={40} rx={20} fill={fill as string} stroke={INK} strokeWidth={3} />
        <text x={52} y={(y as number) + 26} fontFamily="Archivo, sans-serif" fontWeight={900} fontSize={17} fill={INK}>{name}</text>
        <text x={162} y={(y as number) + 26} textAnchor="end" fontFamily="Inter, sans-serif" fontWeight={600} fontSize={15} fill={INK}>{pts}</text>
      </g>
    ))}
  </svg>
);

/** The seven Campaign obstacles, in the order they come, each with the world it starts in. */
const ObstaclesArt = () => (
  <div className="w-full h-full grid grid-cols-5 grid-rows-2 place-items-center" aria-hidden="true" data-howto-obstacles>
    {OBSTACLE_GUIDE.map(o => (
      <span key={o.kind} className="flex flex-col items-center">
        <ObstacleObject kind={o.kind} timer={o.timer ?? 0} className="w-10 h-10 sm:w-12 sm:h-12" />
        <span className="flex flex-col items-center text-[13px] font-semibold text-ink-muted tabular-nums leading-tight">
          <span>World</span>
          <span>{o.world}</span>
        </span>
      </span>
    ))}
  </div>
);

/** The buttons under the board: Hold, Hint and a power-up. */
const ToolsArt = () => (
  <svg viewBox="0 0 210 200" className="w-full h-full" aria-hidden="true">
    {[['Hold', 18], ['Hint', 80], ['Power', 142]].map(([name, x]) => (
      <g key={name as string}>
        <rect x={x as number} y={70} width={52} height={52} rx={14} fill={name === 'Power' ? YELLOW : WHITE} stroke={INK} strokeWidth={3} />
        <text x={(x as number) + 26} y={150} textAnchor="middle" fontFamily="Archivo, sans-serif" fontWeight={900} fontSize={15} fill={INK}>{name}</text>
      </g>
    ))}
  </svg>
);

/** Shown after the basics in a Campaign game. */
const CAMPAIGN_STEP = {
  title: 'Obstacles in Campaign',
  body: 'Line clears break them: stone in 1 clear, ice in 2, steel in 3. A new kind comes every few worlds. Tap Obstacles on the Campaign map to see how each one breaks.',
  mark: 'Line clears break them',
  Art: ObstaclesArt,
};

/** Body text with its one key phrase on the NumanX highlighter (`.nx-mark`). */
function MarkedBody({ body, mark }: { body: string; mark?: string }) {
  const at = mark ? body.indexOf(mark) : -1;
  if (!mark || at < 0) return <>{body}</>;
  return (
    <>
      {body.slice(0, at)}
      <mark className="nx-mark bg-transparent text-ink">{mark}</mark>
      {body.slice(at + mark.length)}
    </>
  );
}

const STEPS: { title: string; body: string; mark?: string; Art: React.ComponentType }[] = [
  {
    title: 'Drag a piece onto the board',
    body: 'Pick any of the three pieces at the bottom and drop it on empty squares. Pieces can’t be rotated.',
    mark: 'drop it on empty squares',
    Art: DragArt,
  },
  {
    title: 'Fill a row or column to clear it',
    body: 'A full row or column clears and scores points. Clear several at once, or keep clearing on every move, for bigger combos.',
    mark: 'clears and scores points',
    Art: ClearArt,
  },
  {
    title: 'The game ends when nothing fits',
    body: 'When none of your pieces fit, the game is over. Keep space open and plan your next pieces.',
    mark: 'Keep space open',
    Art: NoFitArt,
  },
  {
    title: 'Points and badges',
    body: 'One line scores 10, two 25, three 40, plus 1 for each square you place. Clearing again on the next move adds 10, then 20, 40 and 80, up to 100 for each clear while the streak lasts. Clearing the whole board adds 200. Your score earns a badge: Silver at 1,000, Gold at 3,000, up to Legend at 50,000.',
    Art: BadgeArt,
  },
  {
    title: 'Bonuses and tools',
    body: 'Quick moves fill the Speed meter: clears score more as it fills, and it drains after a few idle seconds. Clearing lines fills the Power meter for ×1.5 on your next 3 moves in most modes. Hold keeps a piece for later, Hint shows a good move, and power-ups show how many you have left.',
    mark: 'Quick moves fill the Speed meter',
    Art: ToolsArt,
  },
];

export const HowToPlayModal = React.memo(({ isOpen, onClose, campaign = false }: { isOpen: boolean; onClose: () => void; campaign?: boolean }) => {
  const steps = React.useMemo(() => (campaign ? [...STEPS, CAMPAIGN_STEP] : STEPS), [campaign]);
  const [step, setStep] = React.useState(0);
  const primaryRef = React.useRef<HTMLButtonElement>(null);
  const titleId = React.useId();

  React.useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    const t = window.setTimeout(() => primaryRef.current?.focus(), 50);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);

  const last = step === steps.length - 1;
  const { title, body, mark, Art } = steps[step];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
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
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            transition={{ duration: NX_DURATION.ui, ease: NX_EASE }}
            className="w-full max-w-[400px] bg-surface rounded-panel border border-line p-5 sm:p-6 nx-float"
          >
            <div className="flex items-center justify-between mb-2">
              <p className="text-[13px] font-semibold text-ink-muted">
                How to play, {step + 1} of {steps.length}
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close how to play"
                className="w-11 h-11 -mr-2 rounded-btn flex items-center justify-center text-ink hover:bg-surface-soft transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="nx-stage rounded-panel h-[180px] sm:h-[200px] p-2 mb-4">
              <div className="w-full h-full bg-surface rounded-btn p-1">
                <Art />
              </div>
            </div>

            <h2 id={titleId} className="font-display text-[22px] font-extrabold text-ink leading-tight">{title}</h2>
            <p key={step} className="mt-2 text-[15px] leading-relaxed text-ink"><MarkedBody body={body} mark={mark} /></p>

            <div className="mt-5 flex items-center gap-2" aria-hidden="true">
              {steps.map((_, i) => (
                <span key={i} className={`h-1 rounded-cell transition-all ${i === step ? 'w-6 bg-ink' : 'w-3.5 bg-line-strong'}`} />
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => setStep(s => s - 1)}
                  className="min-h-[52px] px-5 rounded-btn border-[1.5px] border-ink bg-surface text-ink font-display font-bold text-base hover:bg-surface-soft transition-colors"
                >
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[52px] px-5 rounded-btn border-[1.5px] border-line-strong bg-surface text-ink font-display font-bold text-base hover:border-ink transition-colors"
                >
                  Skip
                </button>
              )}
              <button
                ref={primaryRef}
                type="button"
                onClick={() => (last ? onClose() : setStep(s => s + 1))}
                className="flex-1 min-h-[52px] rounded-btn bg-ink text-on-ink font-display font-bold text-base hover:bg-ink/85 transition-colors"
              >
                {last ? 'Start playing' : 'Next'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
