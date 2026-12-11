// Star and gold chests without any screen code, so Home can ask about them cheaply
// (src/game/WorldChest.tsx draws them).
import { chestStarsFor, isWorldChestOpened, getCampaignStarTotal, type ChestKind } from '../EconomyManager';
import { CAMPAIGN_STAGE_COUNT, CAMPAIGN_WORLD_SIZE } from '../GameEngine';

/** The 3D chest pictures (Blender, scripts/blender/props.py): star chest shut and open. */
export const CHEST_PICTURES = ['3d/prop-chest.webp', '3d/prop-chest-open.webp'] as const;
/** The gold chest, shut and open. */
export const GOLD_CHEST_PICTURES = ['3d/prop-chest-gold.webp', '3d/prop-chest-gold-open.webp'] as const;
export const CHEST_KINDS: readonly ChestKind[] = ['star', 'gold'];
export const chestPictures = (kind: ChestKind) => (kind === 'gold' ? GOLD_CHEST_PICTURES : CHEST_PICTURES);
export const chestName = (kind: ChestKind) => (kind === 'gold' ? 'Gold chest' : 'Star chest');

export type ChestState = 'opened' | 'ready' | 'closed';

export function chestStateOf(world: number, worldStars: number, kind: ChestKind = 'star'): ChestState {
  if (isWorldChestOpened(world, undefined, kind)) return 'opened';
  return worldStars >= chestStarsFor(kind) ? 'ready' : 'closed';
}

/** Worlds with a chest (star or gold) that has its stars and is still shut (Home shows a hint). */
export function readyChestWorlds(): number[] {
  const out: number[] = [];
  for (let w = 1; w <= CAMPAIGN_STAGE_COUNT / CAMPAIGN_WORLD_SIZE; w++) {
    const stars = getCampaignStarTotal(w);
    if (CHEST_KINDS.some(k => stars >= chestStarsFor(k) && !isWorldChestOpened(w, undefined, k))) out.push(w);
  }
  return out;
}
