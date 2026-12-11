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

/** A small, fixed pseudo-random number in [0, 1) for a world and a slot. */
const seeded = (world: number, i: number) => {
  const x = Math.sin(world * 9301 + i * 49297) * 233280;
  return x - Math.floor(x);
};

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
    items.push({ x: farSide, y: (p.y + n.y) / 2 + (seeded(world, i + 50) - 0.5) * 30, kind: sprites[Math.floor(seeded(world, i + 100) * sprites.length)], size: 34 + Math.round(seeded(world, i + 150) * 14) });
    // A second one on the far side, a little apart from the first
    const far2 = midX > 0.5 ? 0.12 + seeded(world, i + 500) * 0.18 : 0.72 + seeded(world, i + 500) * 0.16;
    items.push({ x: far2, y: (p.y + n.y) / 2 + (seeded(world, i + 550) > 0.5 ? 34 : -34), kind: sprites[Math.floor(seeded(world, i + 600) * sprites.length)], size: 24 + Math.round(seeded(world, i + 650) * 12) });
    const nearEdge = p.x > 0.5 ? 0.04 + seeded(world, i + 200) * 0.1 : 0.86 + seeded(world, i + 200) * 0.1;
    if (Math.abs(nearEdge - p.x) > 0.3 && seeded(world, i + 250) > 0.35) {
      items.push({ x: nearEdge, y: p.y + (seeded(world, i + 300) - 0.5) * 20, kind: sprites[Math.floor(seeded(world, i + 350) * sprites.length)], size: 28 + Math.round(seeded(world, i + 400) * 10) });
    }
  }
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true" data-map-scenery={landOfWorld(world)}>
      {items.map((it, k) => (
        <svg key={k} viewBox="0 0 40 40" className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${it.x * width}%`, top: it.y, width: it.size, height: it.size }}>
          <SpriteArt kind={it.kind} />
        </svg>
      ))}
    </div>
  );
};
