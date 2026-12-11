import React from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Lock, Crown, Star, Play, X, BookOpen } from 'lucide-react';
import { isCampaignStageCompleted, getCampaignStars } from '../EconomyManager';
import {
  createCampaignStageConfig,
  describeCampaignGoal,
  CAMPAIGN_STAGE_COUNT,
  CAMPAIGN_WORLD_SIZE,
  CAMPAIGN_WORLDS,
  CAMPAIGN_TWISTS,
  peekIsolatedSession,
  type CampaignStageConfig,
  type CampaignTwist,
} from '../GameEngine';
import { requestCampaignReplay } from '../levelPicker';
import { MapScenery, MapLandmark, MapGroundPatches, MapClouds, landTintIndex, landPictures } from './MapScenery';
import { preloadImages } from '../ui/preload';
import { prefersLessMotion } from '../ui/motionPrefs';
import { ObstacleObject, obstacleLookOf, type ObstacleLook } from './ObstacleArt';
import { WorldChestStop, ChestCard, CHEST_PICTURES, GOLD_CHEST_PICTURES } from './WorldChest';
import { ObstacleGuideSheet } from './ObstacleGuide';

export const WORLD_COUNT = CAMPAIGN_STAGE_COUNT / CAMPAIGN_WORLD_SIZE;
/** 8 world colours (--color-world-1..8, with night versions) that repeat over the 40 worlds. */
export const WORLD_TINTS = 8;
/** Ground colour of a world: from its land (grass, water, rock, snow, sand, fire, sky). */
export const worldTint = (world: number) => `var(--color-world-${landTintIndex(world)})`;
const GOAL_TAG: Record<string, string> = { score: 'Score', lines: 'Lines', obstacles: 'Break', combo: 'Streak' };
type Twist = Exclude<CampaignTwist, 'plain'>;
/** The obstacle picture that shows a stage's twist. */
export const TWIST_OBJECT: Partial<Record<CampaignTwist, ObstacleLook>> = {
  frozen: 'ice', crates: 'crate', fortress: 'stone', bombs: 'bomb', overgrown: 'vine', balloons: 'balloon', steel: 'steel',
  dynamite: 'dynamite', locked: 'lock',
};

/** The highest world the map has shown as open: a new one plays the move on to it once. */
export const MAP_SEEN_KEY = 'nx_map_world_seen';
function readMapSeen(): number | null {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(MAP_SEEN_KEY) : null;
    const n = v === null ? NaN : parseInt(v, 10);
    return Number.isFinite(n) && n >= 1 ? n : null;
  } catch { return null; }
}
function writeMapSeen(world: number) {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(MAP_SEEN_KEY, String(world)); } catch { /* storage full or off: the move just plays again */ }
}

/** Tiny picture of a stage's starting board, with the obstacles drawn as on the board. */
const StagePreview = ({ grid }: { grid: number[][] }) => (
  <div
    className="grid gap-[2px] p-1 rounded-nx-sm bg-surface-soft border border-line shrink-0"
    style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))`, width: 76, height: 76 }}
    aria-hidden="true"
  >
    {grid.flatMap((row, r) =>
      row.map((v, c) =>
        obstacleLookOf(v) ? (
          // The same objects as on the board, tiny
          <span key={`${r}-${c}`} className="rounded-cell bg-line relative">
            <ObstacleObject kind={obstacleLookOf(v)!} className="absolute -inset-px w-[calc(100%+2px)] h-[calc(100%+2px)]" />
          </span>
        ) : (
          <span key={`${r}-${c}`} className={v >= 1 && v <= 9 ? 'rounded-cell bg-ink-muted' /* a plain block (Cluttered stages) */ : 'rounded-cell bg-line'} />
        )
      )
    )}
  </div>
);

const Stars = ({ n, className = 'w-3 h-3' }: { n: number; className?: string }) => (
  <span className="inline-flex gap-[1px]" aria-hidden="true">
    {[1, 2, 3].map(i => (
      <Star key={i} className={`${className} ${i <= n ? 'fill-accent text-ink' : 'text-line-strong'}`} strokeWidth={2} />
    ))}
  </span>
);

/** Where the 10 stops of a world sit on the winding path (x as a share of the width, y in px). */
export function pathPoints(count = CAMPAIGN_WORLD_SIZE, step = 92, top = 92): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, i) => ({ x: 0.5 + 0.3 * Math.sin(i * 1.05), y: top + i * step }));
}

/** A smooth line through the stops, in a 100-wide box (the SVG stretches it to the width). */
function pathD(pts: { x: number; y: number }[]): string {
  return pts.reduce((d, p, i) => {
    if (i === 0) return `M${p.x * 100} ${p.y}`;
    const prev = pts[i - 1];
    const midY = (prev.y + p.y) / 2;
    return `${d} C${prev.x * 100} ${midY} ${p.x * 100} ${midY} ${p.x * 100} ${p.y}`;
  }, '');
}

/** The card for one stage: what it asks, the stars, and Play or Play again. */
const StageCard = ({ cfg, done, stars, isNext, savedStage, onPlay, onReplay, onClose }: {
  cfg: CampaignStageConfig;
  done: boolean;
  stars: number;
  isNext: boolean;
  /** The stage of a Campaign game saved mid-way, if any (a replay ends it). */
  savedStage: number | null;
  onPlay: () => void;
  onReplay: () => void;
  onClose: () => void;
}) => {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center" data-stage-card={cfg.stage}>
      <div className="absolute inset-0 bg-scrim/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage-card-title"
        className="relative w-full max-w-lg bg-surface border border-line rounded-t-panel p-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] focus:outline-none"
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <p className="text-[13px] text-ink-muted">World {cfg.world} · {cfg.worldName}</p>
            <h2 id="stage-card-title" className="font-display text-[22px] font-black text-ink leading-tight flex flex-wrap items-center gap-1.5">
              Stage {cfg.stage}
              {cfg.isBoss && <span className="px-1.5 rounded-pill bg-coral-soft text-coral-ink text-[13px] font-bold inline-flex items-center gap-0.5"><Crown className="w-3 h-3" aria-hidden="true" />Boss</span>}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn hover:bg-surface-soft text-ink">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex gap-3 items-start">
          <StagePreview grid={cfg.initialGrid} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] text-ink font-semibold leading-snug" data-stage-card-goal>{describeCampaignGoal(cfg)}.</p>
            {cfg.twist !== 'plain' && !cfg.isBoss && <p className="text-[13px] text-ink-muted leading-snug mt-1">{CAMPAIGN_TWISTS[cfg.twist as Twist].label}: {CAMPAIGN_TWISTS[cfg.twist as Twist].text}</p>}
            <p className="text-[13px] text-ink-muted leading-snug mt-1">3★ in {cfg.starMoves[0]} moves, 2★ in {cfg.starMoves[1]}.</p>
            <p className="text-[13px] text-ink leading-snug mt-1 flex items-center gap-1.5">
              {done
                ? <>Your best <Stars n={stars} className="w-3.5 h-3.5" /><span className="sr-only">{stars} of 3 stars</span></>
                : <>First clear: <span className="font-semibold tabular-nums">{cfg.rewardCoins}</span> coins</>}
            </p>
          </div>
        </div>
        {done && savedStage !== null && (
          <p className="text-[13px] text-ink-muted mt-3" data-replay-ends-save>Your saved game of stage {savedStage} ends if you play this one.</p>
        )}
        {(done || isNext) && (
          <button
            type="button"
            onClick={done ? onReplay : onPlay}
            data-replay-stage={done ? cfg.stage : undefined}
            className="mt-4 w-full min-h-[48px] rounded-btn bg-ink text-on-ink font-display font-bold text-[16px] inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            {done ? `Play again${stars < 3 ? ' for more stars' : ''}` : `Play stage ${cfg.stage}`}
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * The Campaign map, a screen of its own (polish round): a winding path through the 10 stages of
 * a world on that world's colour, the header with the stars and the world's progress and twists,
 * arrows or a swipe between worlds, and a fixed "Play stage N" bar. The game still picks the next
 * stage (Plan A); a cleared stage can be played again from its card for more stars.
 */
export const CampaignMap = ({
  next,
  easier = false,
  gridSize = 8,
  startWorld,
  onBack,
  onPlay,
}: {
  /** The stage the game plays next. */
  next: number;
  /** The next stage will be its easier version (after 3 losses in a row). */
  easier?: boolean;
  gridSize?: number;
  /** The world to show first (else the next stage's world). */
  startWorld?: number;
  onBack: () => void;
  /** Starts Campaign: the game's pick, or the replay asked for just before. */
  onPlay: () => void;
}) => {
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setTick(t => t + 1);
    window.addEventListener('nx_economy_updated', bump);
    return () => window.removeEventListener('nx_economy_updated', bump);
  }, []);
  const completed = React.useMemo(
    () => Array.from({ length: CAMPAIGN_STAGE_COUNT }, (_, i) => isCampaignStageCompleted(i + 1)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [next, tick]
  );
  const stars = React.useMemo(
    () => Array.from({ length: CAMPAIGN_STAGE_COUNT }, (_, i) => getCampaignStars(i + 1)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [next, tick]
  );
  const firstOpen = Math.min(CAMPAIGN_STAGE_COUNT, (completed.findIndex(c => !c) + 1) || CAMPAIGN_STAGE_COUNT);
  const starTotal = stars.reduce((a, b) => a + b, 0);
  const [world, setWorld] = React.useState(() => startWorld ?? Math.ceil(next / CAMPAIGN_WORLD_SIZE));
  // The worlds either side are one swipe away: have their pictures ready
  React.useEffect(() => {
    preloadImages([...CHEST_PICTURES, ...GOLD_CHEST_PICTURES, ...[world - 1, world + 1].filter(w => w >= 1 && w <= CAMPAIGN_WORLDS.length).flatMap(landPictures)]);
  }, [world]);
  const firstNext = React.useRef(next);
  React.useEffect(() => {
    if (next === firstNext.current) return; // keep the world it opened on until the next stage changes
    firstNext.current = next;
    setWorld(Math.ceil(next / CAMPAIGN_WORLD_SIZE));
  }, [next]);
  const [cardStage, setCardStage] = React.useState<number | null>(null);
  const [chestOpen, setChestOpen] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);
  // Opened from Home's chest hint: show the end of the road, where the chest stands
  const scrollRef = React.useRef<HTMLDivElement>(null);
  // After a boss, the first visit to the map shows the way on: the road of the cleared world draws
  // out to its chests, then the map slides on to the new world and the pin drops onto its first
  // stage (src/game/CampaignMap.tsx, MAP_SEEN_KEY). Not for reduced motion or battery saver.
  const [reveal, setReveal] = React.useState<'road' | 'enter' | null>(null);
  const [mapWidth, setMapWidth] = React.useState(0);
  const revealTimers = React.useRef<number[]>([]);
  const stopReveal = () => { revealTimers.current.forEach(t => window.clearTimeout(t)); revealTimers.current = []; setReveal(null); };
  // a layout effect, so the cleared world shows before the first paint (no flash of the new one)
  React.useLayoutEffect(() => {
    const nextWorld = Math.ceil(next / CAMPAIGN_WORLD_SIZE);
    const seen = readMapSeen();
    writeMapSeen(Math.max(seen ?? 0, nextWorld));
    // a first visit (or a game from before this) has nothing to show yet; nor does a replay
    if (seen === null || nextWorld <= seen || nextWorld < 2 || startWorld || prefersLessMotion()) return;
    setWorld(nextWorld - 1);
    setReveal('road');
    const t = revealTimers.current;
    t.push(window.setTimeout(() => {
      const el = scrollRef.current;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }, 60));
    t.push(window.setTimeout(() => {
      setWorld(nextWorld);
      setReveal('enter');
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    }, 2300));
    t.push(window.setTimeout(() => setReveal(null), 3600));
    return () => t.forEach(id => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  React.useEffect(() => {
    if (startWorld && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  React.useEffect(() => setChestOpen(false), [world]);
  const start = (world - 1) * CAMPAIGN_WORLD_SIZE + 1;
  const stages = Array.from({ length: CAMPAIGN_WORLD_SIZE }, (_, i) => start + i);
  const configs = React.useMemo(
    () => stages.map(s => createCampaignStageConfig(s, gridSize, { easier: s === next && easier })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [world, gridSize, next, easier]
  );
  const worldCleared = stages.filter(s => completed[s - 1]).length;
  const worldStars = stages.reduce((a, s) => a + stars[s - 1], 0);
  const worldLocked = start > firstOpen;
  const twists = [...new Set(configs.filter(c => c.stage <= firstOpen && c.twist !== 'plain').map(c => c.twist as Twist))];
  const nextCfg = createCampaignStageConfig(next, gridSize, { easier });
  const saved = typeof localStorage !== 'undefined' ? peekIsolatedSession(localStorage, 'level', gridSize) : null;
  const savedStage = saved ? (saved.campaignStage ?? next) : null;

  const go = (dir: -1 | 1) => { stopReveal(); setWorld(w => Math.min(WORLD_COUNT, Math.max(1, w + dir))); };
  // Swipe left or right on the path to change world
  const swipe = React.useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY }; };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  const pts = pathPoints();
  // The road goes on past the boss to the world's star chest
  const chestPt = pathPoints(CAMPAIGN_WORLD_SIZE + 1)[CAMPAIGN_WORLD_SIZE];
  const road = [...pts, chestPt];
  // the gold chest stands beside the star chest, on the open side of the road's end
  const goldPt = { x: chestPt.x + (chestPt.x < 0.5 ? 0.27 : -0.27), y: chestPt.y + 8 };
  const height = chestPt.y + 84;
  const lastDone = stages.reduce((n, s, i) => (completed[s - 1] ? i : n), -1);
  const bandRef = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => { if (reveal === 'road' && bandRef.current) setMapWidth(bandRef.current.clientWidth); }, [reveal]);
  const replay = (stage: number) => { if (requestCampaignReplay(stage)) onPlay(); };

  return (
    <div className="relative flex flex-col h-full w-full bg-surface text-ink" data-campaign-map>
      {/* Header: back, title, stars; the world, its progress and its twists */}
      <header className="shrink-0 border-b border-line bg-surface">
        <div className="flex items-center gap-1 px-2 sm:px-4 pt-2">
          <button type="button" onClick={onBack} aria-label="Back to game modes" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn hover:bg-surface-soft text-ink">
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <h2 className="font-display font-black text-[22px] text-ink tracking-tight flex-1">Campaign</h2>
          <button type="button" onClick={() => setGuideOpen(true)} className="min-h-[44px] px-2 inline-flex items-center gap-1.5 rounded-btn hover:bg-surface-soft text-ink text-[14px] font-semibold" data-open-guide>
            <BookOpen className="w-4 h-4" aria-hidden="true" /> Obstacles
          </button>
          <span className="text-[15px] font-bold tabular-nums inline-flex items-center gap-1 pr-2 whitespace-nowrap" data-campaign-stars>
            <Star className="w-4 h-4 fill-accent text-ink" aria-hidden="true" /> {starTotal}
            <span className="text-ink-muted font-semibold max-[419px]:hidden">/ {CAMPAIGN_STAGE_COUNT * 3}</span>
            <span className="sr-only">stars</span>
          </span>
        </div>
        <div className="flex items-center gap-2 px-2 sm:px-4 pb-2.5">
          <button type="button" onClick={() => go(-1)} disabled={world === 1} aria-label="Previous world" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn border border-line text-ink disabled:text-line-strong disabled:cursor-not-allowed hover:bg-surface-soft">
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="flex-1 min-w-0 text-center">
            <p className="text-[13px] text-ink-muted tabular-nums">World {world} of {WORLD_COUNT}</p>
            <p className="font-display text-[18px] font-extrabold text-ink truncate leading-tight" data-world-name aria-live="polite">{CAMPAIGN_WORLDS[world - 1]}</p>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-1.5 rounded-pill bg-line overflow-hidden" role="progressbar" aria-label={`World ${world}: ${worldCleared} of ${CAMPAIGN_WORLD_SIZE} stages cleared`} aria-valuemin={0} aria-valuemax={CAMPAIGN_WORLD_SIZE} aria-valuenow={worldCleared}>
                <div className="h-full bg-ink rounded-pill" style={{ width: `${(worldCleared / CAMPAIGN_WORLD_SIZE) * 100}%` }} />
              </div>
              <span className="text-[13px] text-ink-muted tabular-nums whitespace-nowrap">{worldLocked ? 'Locked' : `${worldStars}/30 ★`}</span>
            </div>
          </div>
          <button type="button" onClick={() => go(1)} disabled={world === WORLD_COUNT} aria-label="Next world" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn border border-line text-ink disabled:text-line-strong disabled:cursor-not-allowed hover:bg-surface-soft">
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        {twists.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-4 pb-2.5" aria-label="Twists in this world" data-world-twists>
            {twists.map(t => (
              <li key={t} className="inline-flex items-center gap-1 text-[13px] text-ink font-semibold">
                {TWIST_OBJECT[t] ? <ObstacleObject kind={TWIST_OBJECT[t]!} className="w-[18px] h-[18px]" /> : t === 'boss' ? <Crown className="w-4 h-4 text-coral-ink" aria-hidden="true" /> : null}
                {CAMPAIGN_TWISTS[t].label}
              </li>
            ))}
          </ul>
        )}
      </header>

      {/* The path through the world, on the world's colour with hills; swipe to change world */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-ink" tabIndex={0} role="region" aria-label={`Stages of world ${world}`} data-map-scroll onPointerDown={onPointerDown} onPointerUp={onPointerUp} style={{ touchAction: 'pan-y' }}>
        <div ref={bandRef} key={world} className={`mx-auto w-full max-w-md pb-[calc(10rem+env(safe-area-inset-bottom))] ${reveal === 'enter' ? 'nx-world-enter' : ''}`} data-map-reveal={reveal ?? undefined} style={{
          backgroundColor: worldTint(world),
          // a faint speckle, like grass, sand or snow up close
          backgroundImage: 'radial-gradient(circle, color-mix(in srgb, var(--color-ob-shadow) 10%, transparent) 1.2px, transparent 1.8px), radial-gradient(circle, color-mix(in srgb, var(--color-surface) 35%, transparent) 1.4px, transparent 2px)',
          backgroundSize: '28px 28px, 36px 36px',
          backgroundPosition: '0 0, 14px 18px',
        }} data-world-band={landTintIndex(world)}>
          <div className="relative" style={{ height }}>
            <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
              <MapGroundPatches world={world} height={height} />
              {/* worn ground either side of the road */}
              <path d={pathD(road)} fill="none" stroke="var(--color-surface)" strokeOpacity="0.32" strokeWidth="50" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              {/* the road: a dirt track with edges; a dashed centre ahead, a solid one up to the next stop */}
              <path d={pathD(road)} fill="none" stroke="var(--color-map-road-edge)" strokeWidth="30" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              <path d={pathD(road)} fill="none" stroke="var(--color-map-road)" strokeWidth="24" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              <path d={pathD(road)} fill="none" stroke="var(--color-map-road-edge)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" strokeDasharray="6 12" />
              {lastDone >= 0 && <path d={pathD(road.slice(0, Math.min(road.length, lastDone + 2)))} fill="none" stroke="var(--color-ink)" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
            </svg>
            {reveal === 'road' && mapWidth > 0 && (
              // the cleared world's road runs on from the boss to its chests (pixel space, so it can draw itself)
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 ${mapWidth} ${height}`} aria-hidden="true">
                <path
                  d={`M${pts[pts.length - 1].x * mapWidth} ${pts[pts.length - 1].y} C${pts[pts.length - 1].x * mapWidth} ${(pts[pts.length - 1].y + chestPt.y) / 2} ${chestPt.x * mapWidth} ${(pts[pts.length - 1].y + chestPt.y) / 2} ${chestPt.x * mapWidth} ${chestPt.y}`}
                  pathLength={1}
                  fill="none"
                  stroke="var(--color-accent)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  className="nx-road-draw"
                />
              </svg>
            )}
            <MapScenery world={world} pts={pts} />
            <MapLandmark world={world} pts={pts} />
            <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true"><MapClouds world={world} height={height} /></div>
            <ol aria-label={`World ${world}, stages ${start} to ${start + CAMPAIGN_WORLD_SIZE - 1}`}>
              {stages.map((stage, i) => {
                const cfg = configs[i];
                const done = completed[stage - 1];
                const isNext = stage === next;
                const open = done || stage === firstOpen;
                const p = pts[i];
                const size = cfg.isBoss ? 68 : 56;
                const twistObj = TWIST_OBJECT[cfg.twist];
                const side = p.x > 0.5 ? -1 : 1;
                const prev = pts[i - 1];
                const pinDir = prev && Math.abs(prev.x - p.x) > 0.05 ? (prev.x > p.x ? -1 : 1) : (p.x > 0.5 ? 1 : -1);
                const label = `Stage ${stage}${cfg.isBoss ? ', boss' : ''}, ${describeCampaignGoal(cfg)}${twistObj ? `, ${CAMPAIGN_TWISTS[cfg.twist as Twist].label}` : ''}${isNext ? ', next' : ''}${done ? `, cleared, ${stars[stage - 1]} of 3 stars` : open ? '' : ', locked'}`;
                const face = (
                  <>
                    {cfg.isBoss && <Crown className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-5 h-5 text-coral-ink fill-coral-soft" aria-hidden="true" />}
                    <span className="font-display font-black text-[18px] leading-none tabular-nums" aria-hidden="true">{stage}</span>
                    {!open && (
                      <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-surface border-2 border-line-strong flex items-center justify-center text-ink-muted" data-stop-lock>
                        <Lock className="w-3 h-3" strokeWidth={2.75} aria-hidden="true" />
                      </span>
                    )}
                    {done && <Stars n={stars[stage - 1]} className="w-2.5 h-2.5" />}
                    {isNext && !done && <span className="text-[13px] font-bold leading-none" aria-hidden="true">{GOAL_TAG[cfg.goal.kind]}</span>}
                  </>
                );
                const cls = [
                  'absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] flex flex-col items-center justify-center gap-0.5',
                  // a raised button: a thick lower edge in a darker tone
                  isNext ? 'bg-accent border-ink text-ink nx-stage-next shadow-[0_5px_0_var(--color-ink)]'
                    : done ? 'bg-ink border-ink text-on-ink shadow-[0_5px_0_var(--color-ink-muted)]'
                    : 'bg-surface border-line-strong text-ink-muted shadow-[0_5px_0_var(--color-line-strong)]',
                ].join(' ');
                const style: React.CSSProperties = { left: `${p.x * 100}%`, top: p.y, width: size, height: size };
                return (
                  <li key={stage} data-campaign-stage={stage}>
                    {/* the stop's shadow on the ground */}
                    <span className="absolute -translate-x-1/2 rounded-full pointer-events-none" style={{ left: `${p.x * 100}%`, top: p.y + size / 2 + 3, width: size * 0.8, height: 8, backgroundColor: 'color-mix(in srgb, var(--color-ob-shadow) 16%, transparent)', filter: 'blur(3px)' }} aria-hidden="true" />
                    {isNext && (
                      // You are here: a pin above the next stop
                      // up and to the side, away from the stop before it, tilted towards the stop
                      <span className="absolute -translate-x-1/2 pointer-events-none nx-map-pin z-10" style={{ left: `calc(${p.x * 100}% + ${pinDir * (size / 2 + 2)}px)`, top: p.y - size / 2 - 32, width: 30, height: 38 }} aria-hidden="true" data-map-pin>
                        <span className={`block w-full h-full ${reveal === 'enter' ? 'nx-pin-drop' : ''}`}>
                        <svg viewBox="0 0 30 38" className="w-full h-full" style={{ transform: `rotate(${pinDir * 22}deg)`, transformOrigin: '50% 90%' }}>
                          <ellipse cx="15" cy="36" rx="6" ry="1.8" fill="var(--color-ob-shadow)" opacity="0.25" />
                          <path d="M15 34 C10 26 3 20 3 13 A12 12 0 0 1 27 13 C27 20 20 26 15 34 Z" fill="var(--color-ink)" />
                          <circle cx="15" cy="13" r="5.5" fill="var(--color-accent)" />
                        </svg>
                        </span>
                      </span>
                    )}
                    {open ? (
                      <button type="button" className={cls} style={style} aria-label={label} onClick={() => setCardStage(stage)}>{face}</button>
                    ) : (
                      <span className={cls} style={style} aria-label={label} role="img">{face}</span>
                    )}
                    {twistObj && (
                      // The stage's twist, as the obstacle it brings, beside the stop
                      <span className="absolute pointer-events-none" style={{ left: `calc(${p.x * 100}% + ${side * (size / 2 + 18)}px - 13px)`, top: p.y - 13, width: 26, height: 26 }}>
                        <ObstacleObject kind={twistObj} />
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            <WorldChestStop world={world} worldStars={worldStars} x={chestPt.x} y={chestPt.y} onOpenCard={() => setChestOpen(true)} />
            <WorldChestStop world={world} worldStars={worldStars} kind="gold" x={goldPt.x} y={goldPt.y} onOpenCard={() => setChestOpen(true)} />
          </div>
        </div>
      </div>

      {/* Fixed bar: the stage the game plays next (above the menu's bottom bar) */}
      <div className="absolute inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 px-3 pointer-events-none" data-campaign-play-bar>
        <div className="mx-auto max-w-md bg-surface border border-ink rounded-card p-2 pl-3 flex items-center gap-3 pointer-events-auto">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-ink-muted leading-tight">Next{easier ? ', easier version' : ''}</p>
            <p className="text-[14px] font-semibold text-ink leading-snug line-clamp-2" data-campaign-goal>{describeCampaignGoal(nextCfg)}</p>
          </div>
          <button type="button" onClick={onPlay} data-campaign-play className="shrink-0 min-h-[48px] px-4 rounded-btn bg-ink text-on-ink font-display font-bold text-[16px] inline-flex items-center gap-2">
            <Play className="w-4 h-4 fill-current" aria-hidden="true" /> Play stage {next}
          </button>
        </div>
      </div>

      {guideOpen && <ObstacleGuideSheet reached={Math.ceil(firstOpen / CAMPAIGN_WORLD_SIZE)} onClose={() => setGuideOpen(false)} />}
      {chestOpen && <ChestCard world={world} worldStars={worldStars} onClose={() => setChestOpen(false)} />}
      {cardStage !== null && (
        <StageCard
          cfg={createCampaignStageConfig(cardStage, gridSize, { easier: cardStage === next && easier })}
          done={completed[cardStage - 1]}
          stars={stars[cardStage - 1]}
          isNext={cardStage === next}
          savedStage={savedStage}
          onPlay={onPlay}
          onReplay={() => replay(cardStage)}
          onClose={() => setCardStage(null)}
        />
      )}
    </div>
  );
};
