import React from 'react';
import { CAMPAIGN_WORLDS } from '../GameEngine';

/**
 * Natural scenery for the Campaign map (Clean 3): each world belongs to a land (grass, water,
 * rock, snow, sand, fire or sky), which picks its ground colour and the small things beside the
 * road: trees and flowers, reeds and waves, rocks and crystals, snowy pines, cactuses and palms,
 * lava and sparks. Placed from a fixed seed per world, so a world always looks the same. Drawn
 * from tokens only; decoration, hidden from screen readers.
 */

export type Land = 'grass' | 'water' | 'rock' | 'snow' | 'sand' | 'fire' | 'sky';

const LAND_OF: Record<string, Land> = {
  Meadow: 'grass', Orchard: 'grass', Grove: 'grass', Marsh: 'grass', Delta: 'grass', Hollow: 'grass', Jungle: 'grass', Steppe: 'grass',
  Harbour: 'water', Lagoon: 'water', Reef: 'water', Coral: 'water', Fjord: 'water', Isles: 'water',
  Quarry: 'rock', Canyon: 'rock', Citadel: 'rock', Basalt: 'rock', Mesa: 'rock', Rift: 'rock', Quartz: 'rock',
  Glacier: 'snow', Summit: 'snow', Tundra: 'snow', Aurora: 'snow', Nimbus: 'snow', Skyway: 'snow', Zenith: 'snow',
  Dunes: 'sand', Bazaar: 'sand', Oasis: 'sand',
  Foundry: 'fire', Volcano: 'fire', Forge: 'fire', Ember: 'fire', Geyser: 'fire', Kiln: 'fire',
  Nebula: 'sky', Lumen: 'sky', Prism: 'sky',
};

export const landOfWorld = (world: number): Land => LAND_OF[CAMPAIGN_WORLDS[world - 1]] ?? 'grass';

/** Ground colour of a land: one of the 8 --color-world-* tokens (light and night). */
const LAND_TINT: Record<Land, number> = { grass: 2, water: 7, rock: 8, snow: 1, sand: 6, fire: 5, sky: 4 };
export const landTintIndex = (world: number) => LAND_TINT[landOfWorld(world)];

type Sprite = 'tree' | 'bush' | 'flowers' | 'tuft' | 'reeds' | 'waves' | 'lily' | 'rock' | 'rocks' | 'crystal' | 'pine' | 'drift' | 'cactus' | 'palm' | 'dune' | 'lava' | 'deadtree' | 'spark';

const LAND_SPRITES: Record<Land, Sprite[]> = {
  grass: ['tree', 'bush', 'flowers', 'tree', 'tuft', 'flowers'],
  water: ['waves', 'reeds', 'lily', 'waves', 'rock', 'palm'],
  rock: ['rocks', 'rock', 'crystal', 'tuft', 'rocks', 'deadtree'],
  snow: ['pine', 'drift', 'pine', 'crystal', 'rock', 'pine'],
  sand: ['cactus', 'dune', 'palm', 'rock', 'cactus', 'dune'],
  fire: ['lava', 'rocks', 'deadtree', 'spark', 'lava', 'rock'],
  sky: ['crystal', 'spark', 'rock', 'crystal', 'spark', 'tuft'],
};

const V = (n: string) => `var(--color-${n})`;

/** One small drawing on a 40 x 40 square, lit from the top left with a soft shadow. */
const SpriteArt = ({ kind }: { kind: Sprite }) => {
  const shadow = (cx = 20, rx = 12) => <ellipse cx={cx} cy="36" rx={rx} ry="2.6" fill={V('ob-shadow')} opacity="0.18" />;
  switch (kind) {
    case 'tree':
      return (<g>{shadow(20, 11)}<rect x="18" y="24" width="4" height="12" rx="1.5" fill={V('ob-plank')} />
        <circle cx="20" cy="17" r="11" fill={V('ob-leaf-dark')} /><circle cx="17" cy="14" r="8" fill={V('ob-leaf')} /><circle cx="24" cy="18" r="6" fill={V('ob-leaf')} opacity="0.85" />
        <circle cx="15" cy="11" r="2.4" fill={V('ob-shine')} opacity="0.35" /></g>);
    case 'bush':
      return (<g>{shadow(20, 13)}<circle cx="13" cy="28" r="7" fill={V('ob-leaf-dark')} /><circle cx="22" cy="26" r="9" fill={V('ob-leaf-dark')} /><circle cx="29" cy="29" r="6" fill={V('ob-leaf-dark')} />
        <circle cx="20" cy="24" r="6" fill={V('ob-leaf')} /><circle cx="24" cy="25" r="1.8" fill={V('ob-berry')} /><circle cx="15" cy="27" r="1.6" fill={V('ob-berry')} /></g>);
    case 'flowers':
      return (<g>{[[10, 30, 'ob-berry'], [20, 26, 'accent'], [30, 31, 'ob-shine'], [16, 34, 'ob-ice-lo']].map(([x, y, c]) => (
        <g key={`${x}`}><line x1={x as number} y1={(y as number) + 2} x2={x as number} y2="38" stroke={V('ob-stem')} strokeWidth="1.4" />
          {[0, 72, 144, 216, 288].map(a => <circle key={a} cx={(x as number) + 2.6 * Math.cos(a * Math.PI / 180)} cy={(y as number) + 2.6 * Math.sin(a * Math.PI / 180)} r="1.9" fill={V(c as string)} />)}
          <circle cx={x as number} cy={y as number} r="1.3" fill={V('ob-wood')} /></g>))}</g>);
    case 'tuft':
      return (<g fill="none" stroke={V('ob-stem')} strokeWidth="1.8" strokeLinecap="round"><path d="M14 37 C14 30 11 26 8 24" /><path d="M18 37 C18 29 19 25 21 21" /><path d="M22 37 C23 31 27 28 31 27" /><path d="M26 37 C26 33 25 30 23 28" stroke={V('ob-leaf')} /></g>);
    case 'reeds':
      return (<g strokeLinecap="round">{shadow(20, 10)}{[[12, 14], [18, 8], [24, 12], [29, 17]].map(([x, top]) => (
        <g key={x}><line x1={x} y1="37" x2={x + 1} y2={top} stroke={V('ob-stem')} strokeWidth="1.6" /><rect x={x - 0.6} y={top} width="3.2" height="8" rx="1.6" fill={V('ob-plank')} /></g>))}</g>);
    case 'waves':
      return (<g fill="none" stroke={V('ob-ice-deep')} strokeWidth="2" strokeLinecap="round" opacity="0.8">
        <path d="M4 22 q4 -4 8 0 t8 0 t8 0" /><path d="M12 30 q4 -4 8 0 t8 0 t8 0" stroke={V('ob-ice-lo')} /></g>);
    case 'lily':
      return (<g><ellipse cx="20" cy="28" rx="15" ry="7" fill={V('ob-ice-lo')} opacity="0.6" />
        <path d="M14 28 a6 4 0 1 1 6 1 l-3 -2 z" fill={V('ob-leaf')} /><path d="M24 30 a5 3.4 0 1 1 5 0 l-2 -2 z" fill={V('ob-leaf-dark')} /><circle cx="17" cy="25" r="2" fill={V('ob-berry')} opacity="0.85" /></g>);
    case 'rock':
      return (<g>{shadow(20, 12)}<path d="M8 34 C7 26 12 19 20 18 C28 17 33 23 32 31 C31 36 12 37 8 34 Z" fill={V('ob-stone')} stroke={V('ob-stone-dark')} strokeWidth="1.4" />
        <path d="M12 26 C14 21 18 20 22 20" fill="none" stroke={V('ob-stone-light')} strokeWidth="2" strokeLinecap="round" /></g>);
    case 'rocks':
      return (<g>{shadow(20, 15)}<path d="M4 35 C4 29 8 25 13 25 C18 25 21 29 20 34 Z" fill={V('ob-stone-dark')} />
        <path d="M14 35 C13 26 19 18 27 19 C34 20 37 27 35 35 Z" fill={V('ob-stone')} stroke={V('ob-stone-dark')} strokeWidth="1.3" />
        <path d="M20 25 C22 22 25 21 28 21" fill="none" stroke={V('ob-stone-light')} strokeWidth="1.8" strokeLinecap="round" /></g>);
    case 'crystal':
      return (<g strokeLinejoin="round">{shadow(20, 10)}<polygon points="14,36 11,22 16,12 20,22 18,36" fill={V('violet')} opacity="0.9" />
        <polygon points="18,36 21,16 26,6 30,18 26,36" fill={V('sky')} opacity="0.95" /><polygon points="21,16 26,6 25,24" fill={V('ob-shine')} opacity="0.5" />
        <polygon points="26,36 29,26 33,22 34,30 31,36" fill={V('violet')} opacity="0.75" /></g>);
    case 'pine':
      return (<g>{shadow(20, 10)}<rect x="18.5" y="30" width="3" height="7" fill={V('ob-plank')} />
        <polygon points="20,4 30,18 10,18" fill={V('ob-stem-dark')} /><polygon points="20,11 33,28 7,28" fill={V('ob-stem-dark')} /><polygon points="20,18 34,33 6,33" fill={V('ob-stem-dark')} />
        <polygon points="20,4 24,10 16,10" fill={V('ob-shine')} /><path d="M11 28 L16 25 L20 28 L25 25 L30 28" fill="none" stroke={V('ob-shine')} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M9 33 L14 30 L20 33 L26 30 L32 33" fill="none" stroke={V('ob-shine')} strokeWidth="2" strokeLinejoin="round" /></g>);
    case 'drift':
      return (<g><path d="M2 36 C8 26 16 24 22 28 C26 23 34 24 38 36 Z" fill={V('ob-shine')} stroke={V('ob-ice-lo')} strokeWidth="1.4" />
        <path d="M8 32 C12 28 16 28 19 30" fill="none" stroke={V('ob-ice-lo')} strokeWidth="1.2" strokeLinecap="round" /></g>);
    case 'cactus':
      return (<g strokeLinecap="round">{shadow(20, 9)}<rect x="16" y="8" width="8" height="29" rx="4" fill={V('ob-stem')} />
        <path d="M16 24 h-4 a3 3 0 0 1 -3 -3 v-6" fill="none" stroke={V('ob-stem')} strokeWidth="5" /><path d="M24 20 h4 a3 3 0 0 0 3 -3 v-5" fill="none" stroke={V('ob-stem')} strokeWidth="5" />
        <line x1="19" y1="11" x2="19" y2="34" stroke={V('ob-leaf')} strokeWidth="1.4" opacity="0.8" /><circle cx="20" cy="8" r="2.2" fill={V('ob-berry')} /></g>);
    case 'palm':
      return (<g strokeLinecap="round">{shadow(22, 10)}<path d="M21 37 C22 28 20 20 17 13" fill="none" stroke={V('ob-wood')} strokeWidth="3.4" />
        {[[-1, 'M17 13 C11 9 5 11 3 16'], [1, 'M17 13 C23 8 30 9 34 14'], [1, 'M17 13 C20 5 27 3 31 5'], [-1, 'M17 13 C13 5 7 4 4 7'], [1, 'M17 13 C24 13 28 17 29 22']].map(([, d], i) => (
          <path key={i} d={d as string} fill="none" stroke={i % 2 ? V('ob-leaf') : V('ob-leaf-dark')} strokeWidth="3.2" />))}
        <circle cx="18" cy="15" r="1.8" fill={V('ob-plank')} /><circle cx="15.5" cy="15.5" r="1.6" fill={V('ob-plank')} /></g>);
    case 'dune':
      return (<g><path d="M0 36 C8 24 18 20 28 26 C33 29 37 32 40 36 Z" fill={V('ob-wood-light')} opacity="0.75" /><path d="M10 30 C16 25 22 24 28 27" fill="none" stroke={V('ob-wood')} strokeWidth="1.3" opacity="0.7" /></g>);
    case 'lava':
      return (<g><ellipse cx="20" cy="30" rx="16" ry="6" fill={V('ob-stone-dark')} /><ellipse cx="20" cy="29.5" rx="12" ry="4" fill={V('ob-bomb-glow')} />
        <ellipse cx="18" cy="28.5" rx="6" ry="1.6" fill={V('accent')} opacity="0.85" /></g>);
    case 'deadtree':
      return (<g fill="none" stroke={V('ob-plank')} strokeLinecap="round">{shadow(20, 9)}<path d="M20 37 V18" strokeWidth="3" /><path d="M20 24 L12 14 M20 20 L28 11 M24 16 L27 18 M14 17 L11 18" strokeWidth="2" /></g>);
    case 'spark':
      return (<g><polygon points="20,8 22.5,17.5 32,20 22.5,22.5 20,32 17.5,22.5 8,20 17.5,17.5" fill={V('accent')} opacity="0.9" /><circle cx="31" cy="10" r="1.6" fill={V('ob-shine')} /><circle cx="9" cy="31" r="1.2" fill={V('ob-shine')} /></g>);
    default:
      return null;
  }
};

/** One big landmark per land, on a 100 x 100 square: a cottage, a lighthouse, mountains, snowy peaks, a pyramid, a volcano or a floating island. */
const LandmarkArt = ({ land }: { land: Land }) => {
  const ground = (rx = 40) => <ellipse cx="50" cy="92" rx={rx} ry="6" fill={V('ob-shadow')} opacity="0.16" />;
  switch (land) {
    case 'grass':
      return (<g strokeLinejoin="round">{ground(42)}
        <rect x="22" y="50" width="46" height="40" rx="2" fill={V('ob-wood-light')} stroke={V('ob-wood')} strokeWidth="2" />
        <rect x="56" y="24" width="8" height="18" fill={V('ob-stone')} stroke={V('ob-stone-dark')} strokeWidth="1.6" />
        <polygon points="15,54 45,26 75,54" fill={V('coral')} stroke={V('coral-ink')} strokeWidth="2" />
        <path d="M24 46 L45 28" stroke={V('ob-shine')} strokeWidth="2.4" strokeLinecap="round" opacity="0.45" />
        <rect x="39" y="66" width="12" height="24" rx="1.5" fill={V('ob-plank')} /><circle cx="48" cy="79" r="1.3" fill={V('accent')} />
        <rect x="27" y="60" width="9" height="9" rx="1" fill={V('sky')} stroke={V('ob-wood')} strokeWidth="1.6" />
        <rect x="55" y="60" width="9" height="9" rx="1" fill={V('sky')} stroke={V('ob-wood')} strokeWidth="1.6" />
        <rect x="77" y="66" width="3.5" height="24" fill={V('ob-plank')} /><circle cx="79" cy="60" r="12" fill={V('ob-leaf-dark')} /><circle cx="76" cy="56" r="8" fill={V('ob-leaf')} />
        <path d="M6 84 H20 M6 78 H20 M9 76 V90 M17 76 V90" stroke={V('ob-wood')} strokeWidth="2" strokeLinecap="round" /></g>);
    case 'water':
      return (<g strokeLinejoin="round">{ground(30)}
        <path d="M30 92 C30 84 38 80 50 80 C62 80 70 84 70 92 Z" fill={V('ob-stone')} stroke={V('ob-stone-dark')} strokeWidth="1.6" />
        <polygon points="40,82 43,30 57,30 60,82" fill={V('ob-shine')} stroke={V('ob-stone-dark')} strokeWidth="1.6" />
        <polygon points="41.3,64 59,64 59.7,74 40.6,74" fill={V('coral')} /><polygon points="42.4,44 57.6,44 58.3,54 41.9,54" fill={V('coral')} />
        <rect x="41" y="18" width="18" height="12" rx="1.5" fill={V('accent')} stroke={V('ob-stone-dark')} strokeWidth="1.6" />
        <polygon points="38,18 50,8 62,18" fill={V('coral-ink')} />
        <path d="M30 24 L16 20 M30 26 L16 30 M70 24 L84 20 M70 26 L84 30" stroke={V('accent')} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <path d="M6 92 q5 -4 10 0 t10 0 M74 92 q5 -4 10 0 t10 0" fill="none" stroke={V('ob-ice-deep')} strokeWidth="2.2" strokeLinecap="round" /></g>);
    case 'rock':
    case 'snow': {
      const snow = land === 'snow';
      return (<g strokeLinejoin="round">{ground(44)}
        <polygon points="4,90 36,30 66,90" fill={V(snow ? 'ob-stone-mid' : 'ob-stone-dark')} />
        <polygon points="30,90 64,16 96,90" fill={V('ob-stone')} stroke={V('ob-stone-dark')} strokeWidth="1.6" />
        <polygon points="64,16 96,90 72,90" fill={V('ob-stone-dark')} opacity="0.35" />
        {snow
          ? <><polygon points="64,16 74,38 68,34 62,40 56,34 53,38" fill={V('ob-shine')} /><polygon points="36,30 44,46 38,43 33,48 28,44" fill={V('ob-shine')} /></>
          : <path d="M50 52 L58 40 L64 16 M76 54 L70 40" fill="none" stroke={V('ob-stone-light')} strokeWidth="2.2" strokeLinecap="round" />}
        {snow ? <path d="M10 90 C16 84 24 84 30 90 Z" fill={V('ob-shine')} /> : <><path d="M8 90 C8 84 13 81 18 82 C23 83 25 87 24 90 Z" fill={V('ob-stone')} /><circle cx="86" cy="86" r="3" fill={V('violet')} opacity="0.8" /></>}</g>);
    }
    case 'sand':
      return (<g strokeLinejoin="round">{ground(44)}
        <polygon points="10,90 46,28 82,90" fill={V('ob-wood-light')} stroke={V('ob-wood')} strokeWidth="1.8" />
        <polygon points="46,28 82,90 60,90" fill={V('ob-wood')} opacity="0.45" />
        <path d="M22 78 H70 M28 66 H64 M34 54 H58 M40 42 H52" stroke={V('ob-wood')} strokeWidth="1.3" opacity="0.6" />
        <rect x="41" y="78" width="9" height="12" fill={V('ob-plank')} />
        <path d="M88 92 C89 80 87 70 83 62" fill="none" stroke={V('ob-wood')} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M83 62 C77 58 71 60 69 65 M83 62 C89 57 95 58 98 63 M83 62 C85 55 91 53 95 55" fill="none" stroke={V('ob-leaf')} strokeWidth="3.2" strokeLinecap="round" /></g>);
    case 'fire':
      return (<g strokeLinejoin="round">{ground(44)}
        <circle cx="54" cy="16" r="7" fill={V('ob-stone-light')} opacity="0.7" /><circle cx="62" cy="9" r="5" fill={V('ob-stone-light')} opacity="0.5" /><circle cx="46" cy="10" r="4" fill={V('ob-stone-light')} opacity="0.45" />
        <polygon points="6,90 38,32 60,32 94,90" fill={V('ob-stone-dark')} />
        <polygon points="49,32 60,32 94,90 70,90" fill={V('ob-stone')} opacity="0.4" />
        <ellipse cx="49" cy="32" rx="11" ry="3.5" fill={V('ob-bomb-glow')} />
        <path d="M44 33 C42 44 46 50 42 62 M54 33 C57 42 54 50 58 58" fill="none" stroke={V('ob-bomb-glow')} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M44 34 C43 40 45 44 44 48" fill="none" stroke={V('accent')} strokeWidth="1.6" strokeLinecap="round" /></g>);
    case 'sky':
      return (<g strokeLinejoin="round">
        <circle cx="78" cy="18" r="10" fill={V('accent')} opacity="0.9" /><circle cx="82" cy="15" r="9" fill={V('world-4')} />
        <path d="M18 54 C18 46 30 44 50 44 C70 44 82 46 82 54 C76 70 62 84 50 86 C38 84 24 70 18 54 Z" fill={V('ob-stone')} stroke={V('ob-stone-dark')} strokeWidth="1.6" />
        <path d="M16 52 C18 44 32 42 50 42 C68 42 82 44 84 52 C70 56 30 56 16 52 Z" fill={V('ob-leaf')} />
        <polygon points="44,44 48,26 54,18 58,28 56,44" fill={V('sky')} /><polygon points="48,26 54,18 53,34" fill={V('ob-shine')} opacity="0.55" />
        <polygon points="58,44 61,34 65,32 66,44" fill={V('violet')} opacity="0.85" />
        <path d="M6 80 C6 74 14 72 18 76 C20 70 30 70 32 78 C36 78 38 82 34 84 H8 C4 84 4 80 6 80 Z" fill={V('ob-shine')} opacity="0.85" /></g>);
    default:
      return null;
  }
};

/** Where a world's landmark stands: left of the road between stops 2 and 3 (the road is on the right there). */
export const landmarkSpot = (pts: { x: number; y: number }[]) => ({ x: 0.22, y: ((pts[1]?.y ?? 148) + (pts[2]?.y ?? 240)) / 2 });

/** The 3D landmark pictures, rendered in Blender by scripts/blender/landmarks.py (public/3d). */
export const landmarkImage = (land: Land) => `3d/landmark-${land}.webp`;

export const MapLandmark = ({ world, pts, width = 100 }: { world: number; pts: { x: number; y: number }[]; width?: number }) => {
  const spot = landmarkSpot(pts);
  const land = landOfWorld(world);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => setFailed(false), [land]);
  const style = { left: `${spot.x * width}%`, top: spot.y };
  if (!failed) {
    // A 3D diorama; the flat drawing below stands in if the picture can't load
    return (
      <img src={landmarkImage(land)} alt="" draggable={false} decoding="async" aria-hidden="true" data-map-landmark={land} data-map-landmark-3d
        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none"
        style={{ ...style, width: 136, height: 136 }} onError={() => setFailed(true)} />
    );
  }
  return (
    <svg viewBox="0 0 100 100" className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" data-map-landmark={land}
      style={{ ...style, width: 112, height: 112 }}>
      <LandmarkArt land={land} />
    </svg>
  );
};

/** Soft patches of lighter and darker ground (a 100-wide box the map's SVG stretches), placed from the world's seed. */
export const MapGroundPatches = ({ world, height }: { world: number; height: number }) => (
  <g data-map-ground>
    {Array.from({ length: 7 }, (_, i) => {
      const left = i % 2 === 0;
      const cx = left ? -6 + seeded(world, i + 900) * 16 : 90 + seeded(world, i + 900) * 16;
      const cy = (i + 0.5) * (height / 7) + (seeded(world, i + 950) - 0.5) * 60;
      const light = seeded(world, i + 980) > 0.45;
      return <ellipse key={i} cx={cx} cy={cy} rx={18 + seeded(world, i + 990) * 14} ry={46 + seeded(world, i + 995) * 30}
        fill={light ? V('surface') : V('ob-shadow')} opacity={light ? 0.28 : 0.05} />;
    })}
  </g>
);

/** A small, fixed pseudo-random number in [0, 1) for a world and a slot. */
const seeded = (world: number, i: number) => {
  const x = Math.sin(world * 9301 + i * 49297) * 233280;
  return x - Math.floor(x);
};

/** Things that have a 3D picture (scripts/blender/props.py); ground marks (waves, tufts, dunes,
 *  lava pools, drifts, lilies, sparks) stay flat drawings, as they lie on the ground. */
const PROP_3D = new Set<Sprite>(['tree', 'bush', 'pine', 'palm', 'cactus', 'rock', 'rocks', 'crystal', 'reeds', 'flowers', 'deadtree']);
export const propImage = (name: string) => `3d/prop-${name}.webp`;
/** The 3D pictures leave room round the object for its shadow, so they show a little bigger. */
const PROP_SCALE = 1.4;

const SceneryItem = ({ kind, x, y, size, width }: { kind: Sprite; x: number; y: number; size: number; width: number }) => {
  const [failed, setFailed] = React.useState(false);
  const at = { left: `${x * width}%`, top: y };
  if (PROP_3D.has(kind) && !failed) {
    const s = Math.round(size * PROP_SCALE);
    return <img src={propImage(kind)} alt="" draggable={false} decoding="async" data-map-prop={kind}
      className="absolute -translate-x-1/2 -translate-y-1/2 select-none" style={{ ...at, width: s, height: s }} onError={() => setFailed(true)} />;
  }
  return (
    <svg viewBox="0 0 40 40" className="absolute -translate-x-1/2 -translate-y-1/2" style={{ ...at, width: size, height: size }}>
      <SpriteArt kind={kind} />
    </svg>
  );
};

/** The pictures a world's map shows: its landmark, its land's 3D props, the castle and the cloud. */
export function landPictures(world: number): string[] {
  const land = landOfWorld(world);
  const props = [...new Set(LAND_SPRITES[land].filter(k => PROP_3D.has(k)))];
  return [landmarkImage(land), ...props.map(propImage), propImage('castle'), propImage('cloud')];
}

/** Where the castle tower stands: beside the world's boss stage (the last stop), across from the road. */
export const castleSpot = (pts: { x: number; y: number }[]) => {
  const p = pts[pts.length - 1] ?? { x: 0.5, y: 0 };
  return { x: p.x > 0.5 ? p.x - 0.32 : p.x + 0.32, y: p.y - 18 };
};

/** Clouds that drift across the map, slow and each at its own pace (still with reduced motion
 *  or battery saver: .nx-cloud). Three per world, at heights from the world's seed. */
export const MapClouds = ({ world, height }: { world: number; height: number }) => (
  <>
    {[0, 1, 2].map(i => {
      const w = 96 + Math.round(seeded(world, i + 1200) * 56);
      return (
        <div key={i} className="absolute inset-x-0 nx-cloud" data-map-cloud
          style={{ top: (i + 0.3 + seeded(world, i + 1210) * 0.5) * (height / 3), animationDuration: `${70 + Math.round(seeded(world, i + 1220) * 50)}s`, animationDelay: `${-Math.round(seeded(world, i + 1230) * 90)}s` }}>
          <img src={propImage('cloud')} alt="" draggable={false} decoding="async" className="select-none opacity-90" style={{ width: w, height: w / 2, objectFit: 'cover' }} onError={e => { e.currentTarget.style.display = 'none'; }} />
        </div>
      );
    })}
  </>
);

/** Scenery beside the road: two to four things between each pair of stops, away from the road. */
export const MapScenery = ({ world, pts, width = 100 }: { world: number; pts: { x: number; y: number }[]; width?: number }) => {
  const sprites = LAND_SPRITES[landOfWorld(world)];
  const items: { x: number; y: number; kind: Sprite; size: number }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const n = pts[i + 1] ?? { x: p.x, y: p.y + 92 };
    const midX = (p.x + n.x) / 2;
    // Opposite the road, near the edge; sometimes a second one on the near side, well clear
    const farSide = midX > 0.5 ? 0.04 + seeded(world, i) * 0.16 : 0.8 + seeded(world, i) * 0.16;
    items.push({ x: farSide, y: (p.y + n.y) / 2 + (seeded(world, i + 50) - 0.5) * 30, kind: sprites[Math.floor(seeded(world, i + 100) * sprites.length)], size: 38 + Math.round(seeded(world, i + 150) * 16) });
    // A second one on the far side, a little apart from the first
    const far2 = midX > 0.5 ? 0.12 + seeded(world, i + 500) * 0.18 : 0.72 + seeded(world, i + 500) * 0.16;
    items.push({ x: far2, y: (p.y + n.y) / 2 + (seeded(world, i + 550) > 0.5 ? 34 : -34), kind: sprites[Math.floor(seeded(world, i + 600) * sprites.length)], size: 28 + Math.round(seeded(world, i + 650) * 12) });
    const nearEdge = p.x > 0.5 ? 0.04 + seeded(world, i + 200) * 0.1 : 0.86 + seeded(world, i + 200) * 0.1;
    if (Math.abs(nearEdge - p.x) > 0.3 && seeded(world, i + 250) > 0.35) {
      items.push({ x: nearEdge, y: p.y + (seeded(world, i + 300) - 0.5) * 20, kind: sprites[Math.floor(seeded(world, i + 350) * sprites.length)], size: 28 + Math.round(seeded(world, i + 400) * 10) });
    }
  }
  // Small things right beside the road (grass tufts, flowers, waves), so the road runs through the land
  const small: Sprite[] = sprites.filter(k => k === 'tuft' || k === 'flowers' || k === 'waves' || k === 'drift' || k === 'dune' || k === 'spark' || k === 'rock');
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], n = pts[i + 1];
    const t = 0.3 + seeded(world, i + 700) * 0.4;
    const roadX = p.x + (n.x - p.x) * t;
    const off = (seeded(world, i + 720) > 0.5 ? 1 : -1) * (0.13 + seeded(world, i + 740) * 0.05);
    const x = roadX + off;
    if (x > 0.04 && x < 0.96 && small.length) {
      items.push({ x, y: p.y + (n.y - p.y) * t, kind: small[Math.floor(seeded(world, i + 760) * small.length)], size: 22 + Math.round(seeded(world, i + 780) * 8) });
    }
  }
  const spot = landmarkSpot(pts);
  const castle = castleSpot(pts);
  const shown = items.filter(it => !(Math.abs(it.x - spot.x) < 0.2 && Math.abs(it.y - spot.y) < 70)
    && !(Math.abs(it.x - castle.x) < 0.16 && Math.abs(it.y - castle.y) < 64));
  // farther up the map first, so nearer things overlap them
  shown.sort((a, b) => a.y - b.y);
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true" data-map-scenery={landOfWorld(world)}>
      {shown.map((it, k) => <SceneryItem key={k} {...it} width={width} />)}
      <img src={propImage('castle')} alt="" draggable={false} decoding="async" data-map-castle
        className="absolute -translate-x-1/2 -translate-y-1/2 select-none" style={{ left: `${castle.x * width}%`, top: castle.y, width: 104, height: 104 }}
        onError={e => { e.currentTarget.style.display = 'none'; }} />
    </div>
  );
};
