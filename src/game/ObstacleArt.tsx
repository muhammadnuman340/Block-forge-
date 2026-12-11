import React, { useId, useState } from 'react';
import { CRATE_COINS, VINE_GROW_EVERY, STEEL_HITS, HOURGLASS_MOVES, CRACKED_ICE_CELL_VALUE, obstacleKind, steelHitsLeft, type ObstacleKind } from '../GameEngine';

/**
 * Campaign obstacles, drawn the same way everywhere: on the board, in the top bar goal line,
 * on the Campaign map picture and on the one-time card for a new type (ObstacleObject). Colours
 * come from the --color-ob-* tokens in index.css.
 */

export const OBSTACLE_NAMES: Record<ObstacleKind, string> = {
  stone: 'Stone',
  ice: 'Ice',
  crate: 'Crate',
  bomb: 'Bomb',
  vine: 'Vine',
  balloon: 'Balloon',
  steel: 'Steel',
  hourglass: 'Hourglass',
  dynamite: 'Dynamite',
  lock: 'Lock',
  key: 'Key',
};

/** What a square holds: the seven obstacles, plus ice once it has cracked and steel once it has
 *  taken one or two hits. */
export type ObstacleLook = ObstacleKind | 'cracked-ice' | 'steel-dented' | 'steel-cracked';

/** The object a board value shows, or null for anything that is not an obstacle. */
export function obstacleLookOf(value: number): ObstacleLook | null {
  if (value === CRACKED_ICE_CELL_VALUE) return 'cracked-ice';
  const steel = steelHitsLeft(value);
  if (steel > 0) return steel >= STEEL_HITS ? 'steel' : steel === 2 ? 'steel-dented' : 'steel-cracked';
  return obstacleKind(value);
}
export const isObstacleSquare = (value: number): boolean => obstacleLookOf(value) !== null;

const V = (name: string) => `var(--color-${name})`;

const LEAVES: Array<[number, number, number, number]> = [
  // x, y, angle, size
  [26, 74, -70, 1],
  [40, 56, 40, 0.9],
  [60, 42, -50, 1],
  [80, 22, 30, 0.85],
  [48, 84, 110, 0.75],
];

/** The 3D obstacle pictures, rendered in Blender by scripts/blender/obstacles.py (public/3d). */
export const obstacleImage = (kind: ObstacleLook, hot = false) => `3d/obstacle-${kind === 'bomb' && hot ? 'bomb-hot' : kind}.webp`;
/** Every picture a board can need as it plays: what is on it now and what those obstacles can
 *  turn into (ice cracks, steel dents, a bomb glows red and its burst leaves stone). */
export function obstaclePicturesFor(grid: number[][]): string[] {
  const looks = new Set<ObstacleLook>();
  for (const row of grid) for (const v of row) {
    const look = obstacleLookOf(v);
    if (!look) continue;
    looks.add(look);
    if (look === 'ice') looks.add('cracked-ice');
    if (look === 'steel' || look === 'steel-dented') { looks.add('steel-dented'); looks.add('steel-cracked'); }
    if (look === 'bomb') looks.add('stone');
  }
  const out = [...looks].map(l => obstacleImage(l));
  if (looks.has('bomb')) out.push(obstacleImage('bomb', true));
  return out;
}

/** Where the fuse ends and the body's middle are on the 3D bomb picture (0-100), as obstacles.py prints them. */
const BOMB_FUSE_TIP = [70.1, 10.9] as const;
const BOMB_BODY_CENTRE = [50, 62.5] as const;

/**
 * Obstacles as natural objects (Clean 3, after Polish 3 design A): a mossy boulder, a clear block
 * of ice, a nailed wooden crate with grain and iron corners, an iron bomb with a rope fuse and its
 * count, a leafy vine with veins, curls and berries. Each sits on an empty square with a soft
 * shadow under it, lit from the top left, outlined in a darker shade of itself (not black), so
 * the shape alone says "not a block". Drawn on a 100 x 100 square; used on the board, in the goal
 * line, on the map and on the new-type card. Colours: --color-ob-* tokens.
 */
export const ObstacleObject = ({ kind, timer = 0, mirror = false, className = 'w-full h-full' }: {
  kind: ObstacleLook;
  timer?: number;
  mirror?: boolean;
  className?: string;
}) => {
  const gid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}${gid}`;
  const url = (n: string) => `url(#${id(n)})`;
  const flip = mirror ? 'translate(100 0) scale(-1 1)' : undefined;
  const hot = kind === 'bomb' && timer > 0 && timer <= 3;
  const cracked = kind === 'cracked-ice';
  const [failed, setFailed] = useState(false);
  const pic = failed ? null : obstacleImage(kind, hot);
  const shadow = (cy: number, rx: number) => <ellipse cx="52" cy={cy} rx={rx} ry={rx * 0.2} fill={V('ob-shadow')} opacity={0.22} />;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" data-obstacle-object={kind} data-obstacle-3d={pic ? '' : undefined}>
      {pic && (
        // The 3D object (rendered in Blender); the flat drawing below stands in if it can't load
        <>
          {hot && <circle cx="50" cy={BOMB_BODY_CENTRE[1]} r="46" fill={V('ob-bomb-glow')} opacity={0.3} className="nx-bomb-glow" />}
          <image href={pic} x="0" y="0" width="100" height="100" transform={kind === 'vine' ? flip : undefined /* mirroring others would move their light and shadow */} onError={() => setFailed(true)} />
          {kind === 'bomb' && (
            <>
              <defs>
                <radialGradient id={id('sp3')}>
                  <stop offset="0" stopColor={V('accent')} stopOpacity={0.9} />
                  <stop offset="1" stopColor={V('accent')} stopOpacity={0} />
                </radialGradient>
              </defs>
              <g transform={`translate(${BOMB_FUSE_TIP[0] - 76} ${BOMB_FUSE_TIP[1] - 6})`}>
                <circle cx="76" cy="6" r="9" fill={url('sp3')} className="nx-fuse-spark" />
                <polygon points="84,6 79.2,7.6 79,12.4 76,8.6 71.4,10 74,6 71.4,2 76,3.4 79,-0.4 79.2,4.4" fill={V('accent')} className="nx-fuse-spark" />
              </g>
              {timer > 0 && (
                <text x="50" y={BOMB_BODY_CENTRE[1] + 12} textAnchor="middle" fontSize="34" fontWeight={900} className="font-display tabular-nums" fill={V(hot ? 'ob-bomb-count-hot' : 'ob-shine')} data-bomb-timer>{timer}</text>
              )}
            </>
          )}
        </>
      )}
      {!pic && kind === 'balloon' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {shadow(91, 16)}
          <path d="M50 66 C46 74 56 80 50 90" fill="none" stroke={V('ob-metal')} strokeWidth={2} />
          <ellipse cx="50" cy="38" rx="25" ry="29" fill={V('ob-balloon')} stroke={V('ob-balloon-dark')} strokeWidth={2.5} />
          <path d="M46 67 L54 67 L50 61 Z" fill={V('ob-balloon-dark')} />
          <ellipse cx="40" cy="26" rx="6" ry="9" transform="rotate(-24 40 26)" fill={V('ob-shine')} opacity={0.55} />
        </g>
      )}
      {!pic && (kind === 'steel' || kind === 'steel-dented' || kind === 'steel-cracked') && (
        <g strokeLinejoin="round">
          {shadow(90, 38)}
          <rect x="14" y="20" width="72" height="66" rx="8" fill={V('ob-metal-light')} stroke={V('ob-metal')} strokeWidth={2.5} />
          <rect x="14" y="48" width="72" height="8" fill={V('ob-metal')} opacity={0.6} />
          {[0, 1, 2].map(i => (
            <circle key={i} cx={34 + i * 16} cy="70" r="4.5" fill={V(i < (kind === 'steel' ? 3 : kind === 'steel-dented' ? 2 : 1) ? 'ob-lamp' : 'ob-metal')} />
          ))}
          {kind !== 'steel' && <ellipse cx="56" cy="32" rx="9" ry="4" fill={V('ob-metal')} opacity={0.5} />}
          {kind === 'steel-cracked' && <path d="M24 24 L36 40 L32 54" fill="none" stroke={V('ob-shadow')} strokeWidth={2} strokeLinecap="round" />}
        </g>
      )}
      {!pic && kind === 'hourglass' && (
        <g strokeLinejoin="round">
          {shadow(91, 30)}
          <rect x="24" y="10" width="52" height="9" rx="3" fill={V('ob-wood')} stroke={V('ob-frame')} strokeWidth={2} />
          <rect x="24" y="80" width="52" height="9" rx="3" fill={V('ob-wood')} stroke={V('ob-frame')} strokeWidth={2} />
          <path d="M33 19 L67 19 L52 50 L67 80 L33 80 L48 50 Z" fill={V('ob-ice-hi')} stroke={V('ob-ice-edge')} strokeWidth={2} />
          <path d="M38 80 L62 80 L50 64 Z" fill={V('ob-rope')} />
        </g>
      )}
      {!pic && kind === 'dynamite' && (
        <g strokeLinejoin="round">
          {shadow(91, 32)}
          {[26, 42, 58].map(x => <rect key={x} x={x} y="34" width="16" height="54" rx="5" fill={V('ob-balloon')} stroke={V('ob-balloon-dark')} strokeWidth={2} />)}
          <rect x="22" y="48" width="56" height="7" rx="2" fill={V('ob-frame')} />
          <rect x="22" y="72" width="56" height="7" rx="2" fill={V('ob-frame')} />
          <path d="M50 34 C50 22 58 18 62 12" fill="none" stroke={V('ob-rope')} strokeWidth={3} strokeLinecap="round" />
        </g>
      )}
      {!pic && kind === 'lock' && (
        <g strokeLinejoin="round">
          {shadow(91, 32)}
          <path d="M34 48 L34 34 C34 18 66 18 66 34 L66 48" fill="none" stroke={V('ob-metal')} strokeWidth={7} strokeLinecap="round" />
          <rect x="22" y="44" width="56" height="42" rx="9" fill={V('ob-rope')} stroke={V('ob-wood')} strokeWidth={2.5} />
          <circle cx="50" cy="61" r="6" fill={V('ob-frame')} />
          <rect x="47.5" y="62" width="5" height="12" rx="2" fill={V('ob-frame')} />
        </g>
      )}
      {!pic && kind === 'key' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {shadow(91, 26)}
          <circle cx="50" cy="28" r="14" fill="none" stroke={V('ob-rope')} strokeWidth={7} />
          <path d="M50 42 L50 84 M50 66 L62 66 M50 76 L59 76" fill="none" stroke={V('ob-rope')} strokeWidth={7} />
        </g>
      )}
      {!pic && (<>
      {kind === 'stone' && (
        <g transform={flip} strokeLinecap="round" strokeLinejoin="round">
          <defs>
            <radialGradient id={id('st')} cx="0.34" cy="0.28" r="0.85">
              <stop offset="0" stopColor={V('ob-stone-light')} />
              <stop offset="0.55" stopColor={V('ob-stone')} />
              <stop offset="1" stopColor={V('ob-stone-dark')} />
            </radialGradient>
          </defs>
          {shadow(89, 36)}
          <path d="M16 70 C10 52 18 30 36 21 C53 12 74 16 85 31 C95 45 93 68 83 80 C71 93 35 95 23 84 C19 80 17 75 16 70 Z" fill={url('st')} stroke={V('ob-stone-dark')} strokeWidth={2.5} />
          <path d="M24 44 C28 32 38 25 50 23 C44 32 41 40 39 51 C33 51 28 49 24 44 Z" fill={V('ob-stone-light')} opacity={0.55} />
          <path d="M22 76 C38 86 64 87 80 76 C85 70 87 63 87 57 C79 70 61 78 41 77 C33 77 27 75 22 71 Z" fill={V('ob-stone-dark')} opacity={0.45} />
          <path d="M58 33 L53 45 L61 53 L55 65" fill="none" stroke={V('ob-stone-dark')} strokeWidth={2.4} />
          <path d="M61 53 L70 56" fill="none" stroke={V('ob-stone-dark')} strokeWidth={1.8} />
          {[[34, 62, 1.8], [44, 70, 1.3], [72, 66, 1.6], [68, 40, 1.2]].map(([cx, cy, r]) => <circle key={`${cx}`} cx={cx} cy={cy} r={r} fill={V('ob-stone-dark')} opacity={0.55} />)}
          <path d="M29 29 C32 21 42 16 52 16 C62 15 71 19 76 26 C77 29 74 31 72 29 C71 34 66 34 65 30 C61 32 58 29 56 32 C55 37 50 37 50 33 C46 34 42 31 40 33 C38 37 33 36 34 32 C31 33 29 31 29 29 Z" fill={V('ob-moss')} />
          <path d="M80 44 C83 42 86 45 85 49 C83 51 80 49 80 44 Z" fill={V('ob-moss')} />
          <path d="M38 23 C44 19 52 18 58 19" fill="none" stroke={V('ob-moss-light')} strokeWidth={2.4} />
          {[[45, 27], [62, 24], [69, 27], [52, 30]].map(([cx, cy]) => <circle key={`m${cx}`} cx={cx} cy={cy} r={1.3} fill={V('ob-stem-dark')} opacity={0.5} />)}
          <circle cx="66" cy="21" r="1.8" fill={V('ob-moss-light')} />
          <ellipse cx="35" cy="38" rx="7" ry="3.6" transform="rotate(-32 35 38)" fill={V('ob-shine')} opacity={0.45} />
        </g>
      )}
      {(kind === 'ice' || cracked) && (
        <g transform={flip} strokeLinejoin="round" strokeLinecap="round">
          <defs>
            <linearGradient id={id('icf')} x1="0" y1="0" x2="0.6" y2="1">
              <stop offset="0" stopColor={V('ob-ice-hi')} />
              <stop offset="1" stopColor={V('ob-ice-lo')} />
            </linearGradient>
          </defs>
          {shadow(90, 36)}
          <g opacity={cracked ? 0.62 : 0.96}>
            <polygon points="16,28 30,14 86,14 72,28" fill={V('ob-ice-hi')} />
            <polygon points="72,28 86,14 86,72 72,86" fill={V('ob-ice-deep')} />
            <rect x="16" y="28" width="56" height="58" rx="3" fill={url('icf')} />
          </g>
          <polygon points="16,28 30,14 86,14 86,72 72,86 16,86" fill="none" stroke={V('ob-ice-edge')} strokeWidth={2.5} />
          <polyline points="16,28 72,28 86,14 M72,28 72,86" fill="none" stroke={V('ob-ice-edge')} strokeWidth={1.8} opacity={0.8} />
          <polygon points="22,34 36,34 27,80 22,80" fill={V('ob-shine')} opacity={0.5} />
          <line x1="42" y1="34" x2="36" y2="62" stroke={V('ob-shine')} strokeWidth={2} opacity={0.55} />
          <line x1="34" y1="20" x2="78" y2="20" stroke={V('ob-shine')} strokeWidth={2.4} opacity={0.8} />
          {[[54, 46, 2.4], [60, 66, 1.6], [48, 74, 1.3], [79, 40, 1.4]].map(([cx, cy, r]) => <circle key={`${cx}`} cx={cx} cy={cy} r={r} fill={V('ob-shine')} opacity={0.85} />)}
          {cracked && (
            <g fill="none">
              <polyline points="20,36 40,52 34,64 54,70 70,84" stroke={V('ob-shine')} strokeWidth={4} />
              <polyline points="20,36 40,52 34,64 54,70 70,84" stroke={V('ob-ice-crack')} strokeWidth={2} />
              <polyline points="40,52 62,44 72,30" stroke={V('ob-ice-crack')} strokeWidth={1.6} />
              <polyline points="54,70 62,62" stroke={V('ob-ice-crack')} strokeWidth={1.4} />
            </g>
          )}
        </g>
      )}
      {kind === 'crate' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <defs>
            <linearGradient id={id('wd')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={V('ob-wood-light')} />
              <stop offset="1" stopColor={V('ob-wood')} />
            </linearGradient>
          </defs>
          {shadow(92, 38)}
          <rect x="12" y="12" width="76" height="76" rx="4" fill={url('wd')} stroke={V('ob-plank')} strokeWidth={2.5} />
          {[31, 50, 69].map(y => <line key={y} x1="20" y1={y} x2="80" y2={y} stroke={V('ob-plank')} strokeWidth={2} opacity={0.8} />)}
          {[[24, 25], [26, 42], [22, 60], [28, 78]].map(([x, y]) => (
            <path key={y} d={`M${x} ${y} C${x + 12} ${y - 3} ${x + 22} ${y + 3} ${x + 34} ${y} S${x + 46} ${y - 2} ${x + 52} ${y + 1}`} fill="none" stroke={V('ob-grain')} strokeWidth={1.3} opacity={0.7} />
          ))}
          <rect x="16" y="16" width="68" height="68" rx="2" fill="none" stroke={V('ob-frame')} strokeWidth={8} />
          <path d="M14 13 L86 13" stroke={V('ob-wood-light')} strokeWidth={1.6} opacity={0.9} />
          <line x1="22" y1="78" x2="78" y2="22" stroke={V('ob-frame')} strokeWidth={9} />
          <line x1="22" y1="74" x2="74" y2="22" stroke={V('ob-wood-light')} strokeWidth={1.6} opacity={0.7} />
          {[[12, 12, 1, 1], [88, 12, -1, 1], [12, 88, 1, -1], [88, 88, -1, -1]].map(([x, y, dx, dy]) => (
            <g key={`${x}-${y}`}>
              <path d={`M${x} ${y + dy * 14} L${x} ${y} L${x + dx * 14} ${y}`} fill="none" stroke={V('ob-metal')} strokeWidth={6} />
              <circle cx={x + dx * 5} cy={y + dy * 5} r={2.2} fill={V('ob-metal-light')} stroke={V('ob-metal')} strokeWidth={1} />
            </g>
          ))}
        </g>
      )}
      {kind === 'bomb' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <defs>
            <radialGradient id={id('bm')} cx="0.34" cy="0.3" r="0.8">
              <stop offset="0" stopColor={V('ob-bomb-hi')} />
              <stop offset="0.5" stopColor={V(hot ? 'ob-bomb-hot' : 'ob-bomb')} />
              <stop offset="1" stopColor={V('ob-shadow')} />
            </radialGradient>
            <radialGradient id={id('sp')}>
              <stop offset="0" stopColor={V('accent')} stopOpacity={0.9} />
              <stop offset="1" stopColor={V('accent')} stopOpacity={0} />
            </radialGradient>
          </defs>
          {hot && <circle cx="50" cy="58" r="46" fill={V('ob-bomb-glow')} opacity={0.3} className="nx-bomb-glow" />}
          {shadow(93, 30)}
          <circle cx="50" cy="58" r="32" fill={url('bm')} stroke={V('ob-shadow')} strokeWidth={2} />
          <ellipse cx="38" cy="44" rx="10" ry="6" transform="rotate(-35 38 44)" fill={V('ob-shine')} opacity={0.45} />
          <path d="M70 72 C66 80 58 85 50 86" fill="none" stroke={V('ob-bomb-hi')} strokeWidth={2} opacity={0.6} />
          <rect x="41" y="20" width="18" height="10" rx="2" fill={V('ob-metal')} stroke={V('ob-shadow')} strokeWidth={1.5} />
          <line x1="43" y1="23" x2="57" y2="23" stroke={V('ob-metal-light')} strokeWidth={1.5} />
          <path d="M50 20 C50 12 57 8 63 10 C69 12 71 7 74 6" fill="none" stroke={V('ob-rope')} strokeWidth={3.6} />
          <path d="M50 20 C50 12 57 8 63 10 C69 12 71 7 74 6" fill="none" stroke={V('ob-plank')} strokeWidth={3.6} strokeDasharray="1.5 3" />
          <circle cx="76" cy="6" r="9" fill={url('sp')} className="nx-fuse-spark" />
          <polygon points="84,6 79.2,7.6 79,12.4 76,8.6 71.4,10 74,6 71.4,2 76,3.4 79,-0.4 79.2,4.4" fill={V('accent')} className="nx-fuse-spark" />
          {timer > 0 && (
            <text x="50" y="70" textAnchor="middle" fontSize="34" fontWeight={900} className="font-display tabular-nums" fill={V(hot ? 'ob-bomb-count-hot' : 'ob-shine')} data-bomb-timer>{timer}</text>
          )}
        </g>
      )}
      {kind === 'vine' && (
        <g transform={flip} strokeLinecap="round" strokeLinejoin="round">
          <defs>
            <linearGradient id={id('lf')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={V('ob-leaf')} />
              <stop offset="1" stopColor={V('ob-leaf-dark')} />
            </linearGradient>
          </defs>
          <path d="M4 90 C28 82 22 54 48 50 S70 20 96 12" fill="none" stroke={V('ob-stem-dark')} strokeWidth={8} />
          <path d="M4 90 C28 82 22 54 48 50 S70 20 96 12" fill="none" stroke={V('ob-stem')} strokeWidth={4} />
          <path d="M6 88 C28 80 21 54 46 49" fill="none" stroke={V('ob-leaf')} strokeWidth={1.4} opacity={0.8} />
          <path d="M58 40 C66 38 70 44 66 48 C63 51 59 48 61 45" fill="none" stroke={V('ob-stem')} strokeWidth={2} />
          <path d="M30 68 C22 64 18 70 22 73 C25 75 27 72 25 70" fill="none" stroke={V('ob-stem')} strokeWidth={2} />
          {LEAVES.map(([x, y, rot, k]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${rot}) scale(${k})`}>
              <path d="M0 0 C-15 -6 -20 -20 -12 -32 C3 -27 8 -12 0 0 Z" fill={url('lf')} stroke={V('ob-leaf-dark')} strokeWidth={1.6} />
              <path d="M0 0 C-4 -9 -8 -18 -11 -27" fill="none" stroke={V('ob-stem-dark')} strokeWidth={1.3} opacity={0.7} />
              <path d="M-3 -9 L-8 -11 M-6 -17 L-10 -18" fill="none" stroke={V('ob-stem-dark')} strokeWidth={0.9} opacity={0.6} />
            </g>
          ))}
          {[[50, 52], [56, 56], [51, 59]].map(([cx, cy]) => (
            <g key={`${cx}-${cy}`}>
              <circle cx={cx} cy={cy} r={4} fill={V('ob-berry')} stroke={V('ob-berry-dark')} strokeWidth={1.2} />
              <circle cx={cx - 1.3} cy={cy - 1.3} r={1.1} fill={V('ob-shine')} opacity={0.8} />
            </g>
          ))}
        </g>
      )}
      </>)}
    </svg>
  );
};

/** An obstacle on its own, for the goal line (small) and the new-type card (large, on an empty
 *  square as on the board). */
export const ObstacleSwatch = ({ kind, size = 'sm', timer }: { kind: ObstacleKind; size?: 'sm' | 'lg'; timer?: number }) => {
  if (size === 'lg') {
    return (
      <span aria-hidden="true" className="relative inline-flex shrink-0 w-16 h-16 rounded-nx-sm border cell-well border-line">
        <ObstacleObject kind={kind} timer={timer} />
      </span>
    );
  }
  return <ObstacleObject kind={kind} timer={0} className="inline-block shrink-0 w-[18px] h-[18px]" />;
};

/** The obstacles that get a one-time card the first time they show up (stone and ice come first,
 *  in world 1, and are taught by How to play). */
export type NewObstacle = 'crate' | 'bomb' | 'vine' | 'balloon' | 'steel' | 'hourglass' | 'dynamite' | 'lock';
export const NEW_OBSTACLES: NewObstacle[] = ['crate', 'bomb', 'vine', 'balloon', 'steel', 'hourglass', 'dynamite', 'lock'];

/** What each new obstacle does, for the one-time card the first time it shows up. */
export const NEW_OBSTACLE_INTRO: Record<NewObstacle, { title: string; body: string }> = {
  crate: {
    title: 'New: crates',
    body: `Break them for coins. One clear opens a crate and drops ${CRATE_COINS} coins.`,
  },
  bomb: {
    title: 'New: bombs',
    body: 'The number goes down by 1 with each move. Clear the bomb’s row or column before it reaches 0, or the 8 squares around it turn to stone.',
  },
  vine: {
    title: 'New: vines',
    body: `After ${VINE_GROW_EVERY} moves in a row without clearing a vine, one grows into an empty square next to it. Clear them early.`,
  },
  balloon: {
    title: 'New: balloons',
    body: 'Place a piece on a square next to a balloon (above, below or beside it) and it pops. A line clear pops it too.',
  },
  steel: {
    title: 'New: steel',
    body: `Steel takes ${STEEL_HITS} clears. Each clear through it dents it and turns off one of its lights.`,
  },
  hourglass: {
    title: 'New: hourglasses',
    body: `Clear an hourglass for ${HOURGLASS_MOVES} extra moves. They also count towards three stars.`,
  },
  dynamite: {
    title: 'New: dynamite',
    body: 'Clear it and it blasts the 8 squares around it: blocks go and obstacles take a hit. Dynamite next to it goes off too.',
  },
  lock: {
    title: 'New: locks and keys',
    body: 'Line clears can\u2019t break a lock. Clear the key and every lock on the board opens.',
  },
};

const seenKey = (kind: string) => `nx_seen_obstacle_${kind}`;

export function hasSeenObstacle(kind: NewObstacle, storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): boolean {
  try {
    return storage ? storage.getItem(seenKey(kind)) === '1' : true;
  } catch {
    return true; // storage blocked: don't show the card on every game
  }
}

export function markObstacleSeen(kind: NewObstacle, storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): void {
  try {
    storage?.setItem(seenKey(kind), '1');
  } catch {
    /* storage blocked: nothing to keep */
  }
}

/** The first new obstacle on this board the player has not had the card for, or null. */
export function nextObstacleIntro(grid: number[][], kindOf: (v: number) => ObstacleKind | null, storage?: Storage): NewObstacle | null {
  const present = new Set<ObstacleKind>();
  for (const row of grid) for (const v of row) { const k = kindOf(v); if (k) present.add(k === 'key' ? 'lock' : k); }
  for (const kind of NEW_OBSTACLES) {
    if (present.has(kind) && !hasSeenObstacle(kind, storage)) return kind;
  }
  return null;
}
