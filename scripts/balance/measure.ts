// Plays every Campaign stage many times with the simple greedy bot (src/__tests__/campaignBot.ts)
// and saves how many moves each win took. The bot ignores the move limit, so one run tells both
// how often a stage is won inside its limit and where its three-star bar should be.
//   npx tsx scripts/balance/measure.ts <size> [tries=16] [from=1] [to=400] > wins.json
// scripts/balance/write-table.mjs turns the runs into src/campaignStarTable.ts.
import { createCampaignStageConfig, CAMPAIGN_STAGE_COUNT } from '../../src/GameEngine';
import { playStage } from '../../src/__tests__/campaignBot';

const [size = 8, tries = 16, from = 1, to = CAMPAIGN_STAGE_COUNT] = process.argv.slice(2).map(Number);
const out: Record<number, { limit: number; wins: number[] }> = {};
for (let s = from; s <= to; s++) {
  // measured on the stage without any table bonus, so a rerun gives the same answer
  const c = createCampaignStageConfig(s, size, { raw: true });
  const wins: number[] = [];
  for (let k = 1; k <= tries; k++) {
    const r = playStage(c, s * 7919 + k * 31 + size);
    if (r.won) wins.push(r.moves);
  }
  out[s] = { limit: c.moveLimit, wins: wins.sort((a, b) => a - b) };
  if (s % 25 === 0) process.stderr.write(`${size}x${size}: ${s}\n`);
}
process.stdout.write(JSON.stringify(out));
