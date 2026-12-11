import React from 'react';
import { Star } from 'lucide-react';
import {
  CAMPAIGN_WORLD_SIZE,
  CAMPAIGN_WORLDS,
  CAMPAIGN_STAGE_COUNT,
  CRATE_FIRST_WORLD,
  BOMB_FIRST_WORLD,
  VINE_FIRST_WORLD,
  BALLOON_FIRST_WORLD,
  STEEL_FIRST_WORLD,
  HOURGLASS_FIRST_WORLD,
  DYNAMITE_FIRST_WORLD,
  LOCK_FIRST_WORLD,
} from '../GameEngine';
import { chestStarsFor, getCampaignStarTotal, isWorldChestOpened } from '../EconomyManager';
import { landOfWorld, landmarkImage } from './MapScenery';
import { ObstacleObject, type NewObstacle } from './ObstacleArt';
import { CHEST_KINDS, chestPictures, chestName } from './chestState';

/** The world whose boss a stage is, or null when the stage is not a boss (stage 10, 20, ...). */
export function bossWorldOf(stage: number): number | null {
  return stage > 0 && stage % CAMPAIGN_WORLD_SIZE === 0 ? stage / CAMPAIGN_WORLD_SIZE : null;
}

/** The obstacle a world brings for the first time, if any. */
export const NEW_IN_WORLD: Record<number, NewObstacle> = {
  [CRATE_FIRST_WORLD]: 'crate',
  [BOMB_FIRST_WORLD]: 'bomb',
  [VINE_FIRST_WORLD]: 'vine',
  [BALLOON_FIRST_WORLD]: 'balloon',
  [STEEL_FIRST_WORLD]: 'steel',
  [HOURGLASS_FIRST_WORLD]: 'hourglass',
  [DYNAMITE_FIRST_WORLD]: 'dynamite',
  [LOCK_FIRST_WORLD]: 'lock',
};

/** How the card names what is new in the next world. */
const NEW_THING_WORDS: Record<NewObstacle, string> = { crate: 'crates', bomb: 'bombs', vine: 'vines', balloon: 'balloons', steel: 'steel', hourglass: 'hourglasses', dynamite: 'dynamite', lock: 'locks and keys' };

/** The pictures the world-cleared card shows for a boss stage (loaded ahead with the stage). */
export function worldClearedPictures(stage: number): string[] {
  const world = bossWorldOf(stage);
  if (!world) return [];
  const next = world + 1;
  const chests = CHEST_KINDS.map(k => chestPictures(k)[0]);
  return next * CAMPAIGN_WORLD_SIZE <= CAMPAIGN_STAGE_COUNT ? [landmarkImage(landOfWorld(next)), ...chests] : chests;
}

/**
 * Under the stars after a boss win: the world is cleared, where the road goes next (its land's
 * 3D landmark, its name and anything new there), and how the world's star chest stands.
 */
export const WorldCleared = ({ stage }: { stage: number }) => {
  const world = bossWorldOf(stage);
  if (!world) return null;
  const next = world + 1;
  const hasNext = next * CAMPAIGN_WORLD_SIZE <= CAMPAIGN_STAGE_COUNT;
  const stars = getCampaignStarTotal(world);
  // the first chest of the world still shut: the star chest, then the gold one
  const chest = CHEST_KINDS.find(k => !isWorldChestOpened(world, undefined, k));
  const newThing = hasNext ? NEW_IN_WORLD[next] : undefined;
  return (
    <div className="w-full mb-4 [@media(max-height:700px)]:mb-3 border-y border-line py-3 [@media(max-height:700px)]:py-2 flex flex-col gap-2.5" data-world-cleared={world}>
      {hasNext && (
        <div className="flex items-center gap-3">
          <img src={landmarkImage(landOfWorld(next))} alt="" width={64} height={64} className="w-16 h-16 [@media(max-height:700px)]:w-12 [@media(max-height:700px)]:h-12 object-contain shrink-0 nx-world-next" draggable={false} />
          <div className="min-w-0">
            <p className="text-[13px] text-ink-muted leading-tight">Now open, world {next}</p>
            <p className="font-display text-[18px] font-extrabold text-ink leading-tight" data-next-world-name>{CAMPAIGN_WORLDS[next - 1]}</p>
            {newThing && (
              <p className="text-[13px] text-ink leading-snug mt-0.5 inline-flex items-center gap-1">
                <ObstacleObject kind={newThing} className="w-[18px] h-[18px]" />
                New there: {NEW_THING_WORDS[newThing]}
              </p>
            )}
          </div>
        </div>
      )}
      {chest && (() => {
        const need = chestStarsFor(chest);
        return (
          <div className="flex items-center gap-3 [@media(max-height:700px)]:hidden" data-world-cleared-chest={stars >= need ? 'ready' : 'closed'} data-chest-kind={chest}>
            <img src={chestPictures(chest)[0]} alt="" width={64} height={64} className="w-16 h-16 object-contain shrink-0" draggable={false} />
            <p className="text-[14px] text-ink leading-snug">
              {stars >= need
                ? <>This world's {chestName(chest).toLowerCase()} is ready. Open it on the map.</>
                : <>{chestName(chest)}: <span className="font-semibold tabular-nums">{stars}/{need}</span> <Star className="inline w-3.5 h-3.5 -mt-0.5 fill-accent text-ink" aria-hidden="true" /><span className="sr-only">stars</span>. Replay stages for more stars to open it.</>}
            </p>
          </div>
        );
      })()}
    </div>
  );
};
