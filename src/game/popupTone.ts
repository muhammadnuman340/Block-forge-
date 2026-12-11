// Popup colours (Polish 2, docs/PLAN-POLISH.md section 2). Each line of a popup gets the colour of
// what it says. Text classes only, from the -ink tokens in src/index.css; yellow only for a board
// clear, the hero moment. Every popup keeps the board-colour outline (.nx-callout).

export type ObstacleTone = 'stone' | 'ice' | 'cracked-ice' | 'crate' | 'bomb' | 'vine';

export const HERO_TONE = 'text-accent nx-callout-hero';

/** Colour class for one line of a popup. `base` is the popup's own class list (errors stay red). */
export function popupLineTone(line: string, base = ''): string {
  if (/\btext-danger\b/.test(base)) return 'text-danger';
  const t = line.trim();
  if (/^Board clear/.test(t)) return HERO_TONE;
  if (/^Combo ×/.test(t)) return 'text-violet-ink';
  if (/^Cross /.test(t)) return 'text-tangerine-ink';
  if (/^Mega clear/.test(t)) return 'text-coral-ink';
  if (/^Triple clear/.test(t)) return 'text-violet-ink';
  if (/^Double clear/.test(t)) return 'text-mint-ink';
  if (/^Clear$/.test(t)) return 'text-sky-ink';
  if (/^Smash ×/.test(t)) return 'text-coral-ink';
  if (/^\+\d[\d,]* (coins?|tokens)$/.test(t) || /^Puzzle solved \+/.test(t)) return 'text-tangerine-ink';
  if (/^\+\d+ seconds?$/.test(t)) return 'text-sky-ink';
  if (/^(Puzzle solved|Stage clear)/.test(t)) return 'text-mint-ink';
  return 'text-ink';
}

/** Colour of the points over a broken obstacle: the obstacle's own colour. */
export function obstacleTone(kind: ObstacleTone): string {
  switch (kind) {
    case 'ice':
    case 'cracked-ice':
      return 'text-sky-ink';
    case 'crate':
      return 'text-tangerine-ink';
    case 'bomb':
      return 'text-coral-ink';
    case 'vine':
      return 'text-mint-ink';
    default:
      return 'text-ink-muted';
  }
}
