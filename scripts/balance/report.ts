// Campaign balance report: a simple greedy bot (src/__tests__/campaignBot.ts) plays every stage
// several times and we look at wins, moves and stars per stage.
//   npx tsx scripts/balance/report.ts [size=8] [tries=8] [out.json]
import { writeFileSync } from 'node:fs';
import { createCampaignStageConfig, campaignStars, CAMPAIGN_STAGE_COUNT, describeCampaignGoal } from '../../src/GameEngine';
import { playStage } from '../../src/__tests__/campaignBot';

const size = Number(process.argv[2] || 8);
const tries = Number(process.argv[3] || 8);
const out = process.argv[4];
type Row = { stage: number; goal: string; limit: number | null; star: [number, number]; winRate: number; medianMoves: number | null; stars3: number; stars2: number; stars1: number };
const rows: Row[] = [];
for (let s = 1; s <= CAMPAIGN_STAGE_COUNT; s++) {
  const c = createCampaignStageConfig(s, size);
  const won: number[] = [];
  let s3 = 0, s2 = 0, s1 = 0;
  for (let k = 1; k <= tries; k++) {
    const r = playStage(c, s * 1000 + k);
    if (r.won && (!c.moveLimit || r.moves <= c.moveLimit)) {
      won.push(r.moves);
      const st = campaignStars(c, r.moves);
      if (st === 3) s3++; else if (st === 2) s2++; else s1++;
    }
  }
  won.sort((a, b) => a - b);
  rows.push({ stage: s, goal: describeCampaignGoal(c), limit: c.moveLimit ?? null, star: c.starMoves, winRate: won.length / tries, medianMoves: won.length ? won[Math.floor(won.length / 2)] : null, stars3: s3, stars2: s2, stars1: s1 });
  if (s % 50 === 0) process.stderr.write(`${s} `);
}
process.stderr.write('\n');
if (out) writeFileSync(out, JSON.stringify(rows));
// by world: average win rate and share of wins with 3 stars
for (let w = 1; w <= CAMPAIGN_STAGE_COUNT / 10; w++) {
  const r = rows.slice((w - 1) * 10, w * 10);
  const wins = r.reduce((a, x) => a + x.winRate * tries, 0);
  const three = r.reduce((a, x) => a + x.stars3, 0);
  const lowest = r.reduce((m, x) => (x.winRate < m.winRate ? x : m), r[0]);
  console.log(`world ${String(w).padStart(2)}  win ${(wins / (tries * 10) * 100).toFixed(0).padStart(3)}%  3★ of wins ${(wins ? three / wins * 100 : 0).toFixed(0).padStart(3)}%  hardest ${lowest.stage} (${(lowest.winRate * 100).toFixed(0)}%)`);
}
const never = rows.filter(r => r.winRate === 0).map(r => r.stage);
const no3 = rows.filter(r => r.winRate >= 0.5 && r.stars3 === 0).map(r => r.stage);
const all3 = rows.filter(r => r.winRate > 0 && r.stars3 === r.winRate * tries && r.winRate * tries >= 4).map(r => r.stage);
console.log('never won:', never.length, never.join(' '));
console.log('won often but never 3★:', no3.length, no3.join(' '));
console.log('every win is 3★:', all3.length, all3.join(' '));
