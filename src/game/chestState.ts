// Star chests without any screen code, so Home can ask about them cheaply (src/game/WorldChest.tsx draws them).
import { CHEST_STARS, isWorldChestOpened, getCampaignStarTotal } from '../EconomyManager';
import { CAMPAIGN_STAGE_COUNT, CAMPAIGN_WORLD_SIZE } from '../GameEngine';

/** The 3D chest pictures (Blender, scripts/blender/props.py). */
export const CHEST_PICTURES = ['3d/prop-chest.webp', '3d/prop-chest-open.webp'] as const;

export type ChestState = 'opened' | 'ready' | 'closed';

export function chestStateOf(world: number, worldStars: number): ChestState {
  if (isWorldChestOpened(world)) return 'opened';
  return worldStars >= CHEST_STARS ? 'ready' : 'closed';
}

/** Worlds whose star chest has its stars and is still shut (Home shows a hint for them). */
export function readyChestWorlds(): number[] {
  const out: number[] = [];
  for (let w = 1; w <= CAMPAIGN_STAGE_COUNT / CAMPAIGN_WORLD_SIZE; w++) {
    if (!isWorldChestOpened(w) && getCampaignStarTotal(w) >= CHEST_STARS) out.push(w);
  }
  return out;
}
