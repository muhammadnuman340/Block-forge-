// Popup colours (Polish 2, docs/PLAN-POLISH.md section 2). Each line of a popup gets the colour of
// what it says. Text classes only, from the -ink tokens in src/index.css; yellow only for a board
// clear, the hero moment. Every popup keeps the board-colour outline (.nx-callout).

export type ObstacleTone = 'stone' | 'ice' | 'cracked-ice' | 'crate' | 'bomb' | 'vine' | 'balloon' | 'steel' | 'hourglass' | 'dynamite' | 'lock' | 'key';

export const HERO_TONE = 'text-accent nx-callout-hero';

/** Colour class for one line of a popup. `base` is the popup's own class list (errors stay red). */
export function popupLineTone(line: string, base = ''): string {
  if (/\btext-danger\b/.test(base)) return 'text-danger';
  const t = line.trim();
  if (/^Board clear/.test(t)) return HERO_TONE;
  if (/^Combo \d/.test(t)) return 'text-violet-ink';
  if (/^Cross /.test(t)) return 'text-tangerine-ink';
  if (/^Mega clear/.test(t)) return 'text-coral-ink';
  if (/^Triple clear/.test(t)) return 'text-violet-ink';
  if (/^Double clear/.test(t)) return 'text-mint-ink';
  if (/^Clear$/.test(t)) return 'text-sky-ink';
  if (/^Smash ×/.test(t)) return 'text-coral-ink';
  if (/^\+\d[\d,]* (coins?|tokens)$/.test(t) || /^Puzzle solved \+/.test(t)) return 'text-tangerine-ink';
  if (/^\+\d+ seconds?$/.test(t)) return 'text-sky-ink';
  if (/^(Puzzle solved|Stage clear)/.test(t)) return 'text-mint-ink';
  if (/^New best/.test(t)) return 'text-tangerine-ink';
  const pts = /^\+(\d[\d,]*)$/.exec(t);
  if (pts) return gainTone(Number(pts[1].replace(/,/g, '')));
  return 'text-ink';
}

/**
 * Colour of a gain of points, the same on the score while it counts up and on a "+48" popup:
 * a small move sky, a line mint, a double violet, a big clear coral (the clear words use the same
 * order). Ink when nothing was gained.
 */
export function gainTone(points: number): string {
  if (!(points > 0)) return 'text-ink';
  if (points < 10) return 'text-sky-ink';
  if (points < 30) return 'text-mint-ink';
  if (points < 80) return 'text-violet-ink';
  return 'text-coral-ink';
}

/** Colour of Best: tangerine once this game has beaten it. */
export const NEW_BEST_TONE = 'text-tangerine-ink';

/** Colour of the points over a broken obstacle: the obstacle's own colour. */
export function obstacleTone(kind: ObstacleTone): string {
  switch (kind) {
    case 'ice':
    case 'cracked-ice':
    case 'hourglass':
      return 'text-sky-ink';
    case 'lock':
    case 'key':
      return 'text-tangerine-ink';
    case 'crate':
      return 'text-tangerine-ink';
    case 'bomb':
    case 'dynamite':
      return 'text-coral-ink';
    case 'vine':
      return 'text-mint-ink';
    case 'balloon':
      return 'text-violet-ink';
    default:
      return 'text-ink-muted';
  }
}
