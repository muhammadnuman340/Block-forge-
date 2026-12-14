// Turns the bot's runs (scripts/balance/measure.ts) into src/campaignStarTable.ts:
//   node scripts/balance/write-table.mjs wins6.json wins8.json wins10.json > src/campaignStarTable.ts
// A wins file may also be several runs over parts of the stages, joined with commas: a.json,b.json
import { readFileSync } from 'node:fs';

const FAIR = 0.5;      // a stage the bot wins less often than this inside its limit gets extra moves...
const MAX_EXTRA = 0.4; // ...up to 40% of the limit
const MIN_WINS = 3;    // fewer wins than this and the three-star bar stays on the estimate

const load = arg => Object.assign({}, ...arg.split(',').map(f => JSON.parse(readFileSync(f, 'utf8'))));
const sizes = [6, 8, 10];
const runs = process.argv.slice(2).map(load);
const bars = {}, extra = {}, notes = [];
sizes.forEach((size, i) => {
  const run = runs[i];
  bars[size] = []; extra[size] = {};
  for (let s = 1; s <= 400; s++) {
    const { limit, wins } = run[s];
    const tries = run.tries ?? 16;
    let lim = limit || Infinity;
    const inside = () => wins.filter(m => m <= lim);
    const need = Math.ceil(FAIR * tries);
    const before = wins.filter(m => m <= limit).length;
    if (limit && before < need) {
      if (wins.length >= need) {
        // the bot runs out of moves, not space: raise the limit to where it wins half the time
        const add = Math.min(wins[need - 1] - limit, Math.ceil(limit * MAX_EXTRA));
        lim = limit + add;
        extra[size][s] = add;
        notes.push(`${size}x${size} stage ${s}: ${before} -> ${inside().length} wins of ${tries}, +${add} moves`);
      } else {
        // the board fills up first: more moves would not help (the easier version, with a third
        // fewer obstacles, is offered after 3 losses)
        notes.push(`${size}x${size} stage ${s}: board fills up (${wins.length} wins of ${tries} with no limit)`);
      }
    }
    const ok = inside();
    bars[size].push(ok.length >= MIN_WINS ? ok[Math.floor((ok.length - 1) / 2)] : 0);
  }
});
process.stderr.write(notes.join('\n') + '\n');
const line = a => '[' + a.join(',') + ']';
const obj = o => '{' + Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ') + '}';
process.stdout.write(`// Measured by a simple greedy bot playing every Campaign stage 16 times on each board size
// (scripts/balance/measure.ts, then write-table.mjs). Generated: do not edit by hand.

/** The three-star bar of each stage (index 0 is stage 1): the median moves of the bot's wins.
 *  0 means it won too rarely to measure; the stage keeps its estimate. GameEngine keeps each bar
 *  between 55% and 125% of the estimate and under the two-star bar. */
export const CAMPAIGN_STAR_BARS: Record<6 | 8 | 10, readonly number[]> = {
  6: ${line(bars[6])},
  8: ${line(bars[8])},
  10: ${line(bars[10])},
};

/** Extra moves for the few stages the bot won less than half the time inside their limit: enough
 *  to reach half, at most 40% more. Keyed by stage. */
export const CAMPAIGN_EXTRA_MOVES: Record<6 | 8 | 10, Readonly<Record<number, number>>> = {
  6: ${obj(extra[6])},
  8: ${obj(extra[8])},
  10: ${obj(extra[10])},
};
`);
