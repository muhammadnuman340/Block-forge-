// Colours for in-game icons and their names (1.3.0 colour pass). Text classes from the -ink tokens
// in src/index.css, which keep their contrast by day and at night. Yellow stays for the tool in use.

/** Top bar icons. */
export const HUD_TONE = {
  pause: 'text-sky-ink',
  sound: 'text-violet-ink',
  muted: 'text-danger',
  settings: 'text-tangerine-ink',
} as const;

/** Each tool keeps one colour: its icon and its name. */
export const TOOL_TONE: Record<string, string> = {
  hold: 'text-sky-ink',
  hammer: 'text-coral-ink',
  undo: 'text-violet-ink',
  shuffle: 'text-mint-ink',
  hint: 'text-tangerine-ink',
  purge: 'text-danger',
  line_blaster: 'text-sky-ink',
  grid_bomb: 'text-coral-ink',
  freeze: 'text-sky-ink',
  wild: 'text-violet-ink',
  magnet: 'text-violet-ink',
  dna_surge: 'text-mint-ink',
  combo_boost: 'text-tangerine-ink',
  golden_rain: 'text-tangerine-ink',
  phoenix: 'text-coral-ink',
  clone: 'text-mint-ink',
  reality_reset: 'text-coral-ink',
};

export const toolTone = (tool: string): string => TOOL_TONE[tool] ?? 'text-ink';
