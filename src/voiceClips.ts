// Recorded announcer clips. Each line the game speaks has a file id; a clip named
// src/assets/voice/<id>.mp3 (or .m4a, .ogg, .wav) is bundled at build time and played instead of
// the device's text-to-speech. Lines without a clip fall back to text-to-speech, then to a tone.
// The recording list and tips are in docs/VOICE-LINES.md.

export interface VoiceLine {
  id: string;
  text: string;
  when: string;
}

export const VOICE_LINES: VoiceLine[] = [
  { id: 'good-move', text: 'Good move!', when: 'Clear 1 line' },
  { id: 'great', text: 'Great!', when: 'Clear 2 lines' },
  { id: 'excellent', text: 'Excellent!', when: 'Clear 3 lines' },
  { id: 'brilliant', text: 'Brilliant!', when: 'Clear 4 or more lines' },
  { id: 'awesome-cross', text: 'Awesome cross!', when: 'Clear a row and a column with one piece' },
  { id: 'nice-combo', text: 'Nice combo!', when: 'Clear lines on 2 or 3 moves in a row' },
  { id: 'unbelievable-combo', text: 'Unbelievable combo!', when: 'Clear lines on 4 or more moves in a row' },
  { id: 'perfect', text: 'Perfect!', when: 'Clear the whole board' },
  { id: 'nice-comeback', text: 'Nice comeback!', when: 'Clear a line when the board was nearly full (said after the line above)' },
  { id: 'legendary-clear', text: 'Legendary clear!', when: 'A power-up clears 4 or more lines' },
  { id: 'combo-rising', text: 'Combo rising!', when: 'Combo reaches 5' },
  { id: 'unstoppable', text: 'Unstoppable!', when: 'Combo reaches 10' },
  { id: 'legendary', text: 'Legendary!', when: 'Combo reaches 20' },
  { id: 'game-over', text: 'Game over.', when: 'Game over' },
  { id: 'victory', text: 'Victory!', when: 'Stage or puzzle won' },
  { id: 'achievement-unlocked', text: 'Achievement unlocked!', when: 'An achievement unlocks' },
  { id: 'daily-mission-complete', text: 'Daily mission complete.', when: 'A daily mission is finished' },
  { id: 'voice-active', text: 'Voice active.', when: 'Moving the Voice slider in Settings' },
  // 1.3.0: modes, Campaign, obstacles and returning players
  { id: 'stage-clear', text: 'Stage clear!', when: 'A Campaign stage is won' },
  { id: 'three-stars', text: 'Three stars!', when: 'A stage is won with 3 stars (after "Stage clear!")' },
  { id: 'new-world', text: 'New world!', when: 'The first stage of a new world starts' },
  { id: 'boss-stage', text: 'Boss stage. Good luck.', when: 'A boss stage starts' },
  { id: 'out-of-moves', text: 'Out of moves.', when: 'A stage is lost on moves' },
  { id: 'puzzle-solved', text: 'Puzzle solved!', when: 'A puzzle is solved' },
  { id: 'try-again', text: 'Try again.', when: 'A puzzle is not solved' },
  { id: 'times-up', text: "Time's up!", when: 'The Blitz clock reaches 0:00' },
  { id: 'ten-seconds', text: 'Ten seconds left!', when: 'The Blitz clock reaches 0:10' },
  { id: 'time-bonus', text: 'Time bonus!', when: 'Blitz adds seconds for a 2-line clear or a cross' },
  { id: 'new-best', text: 'New best score!', when: 'You pass your best score during a game' },
  { id: 'power-full', text: 'Power meter full!', when: 'The Power meter fills' },
  { id: 'ice-cracked', text: 'Ice cracked!', when: 'The first ice of a stage cracks' },
  { id: 'stone-smashed', text: 'Stone smashed!', when: '3 or more obstacles break with one move' },
  { id: 'all-obstacles', text: 'All obstacles broken!', when: 'The last obstacle on the board breaks' },
  { id: 'crate-opened', text: 'Crate opened!', when: 'The first crate of a stage opens' },
  { id: 'bomb-warning', text: 'Watch the bomb!', when: 'A bomb has 3 moves left' },
  { id: 'vines-growing', text: 'The vines are growing.', when: 'Vines spread for the first time in a stage' },
  { id: 'daily-streak', text: 'Daily streak!', when: 'You play the daily challenge on a new day in a row' },
  { id: 'welcome-back', text: 'Welcome back.', when: 'The game opens after a day or more away' },
  { id: 'take-your-time', text: 'Take your time.', when: 'A Zen game starts' },
  { id: 'milestone', text: 'Milestone!', when: 'Every 5,000 points in Classic' },
];

let found: Record<string, string> = {};
try {
  // Vite turns this call into a list of the bundled clip URLs at build time.
  found = import.meta.glob('./assets/voice/*.{mp3,m4a,ogg,wav}', {
    eager: true,
    query: '?url',
    import: 'default',
  }) as Record<string, string>;
} catch {
  // Outside Vite (unit tests) there are no bundled clips.
}

/** Clip URL by line id, only for clips that exist in src/assets/voice. */
export const VOICE_CLIP_URLS: Record<string, string> = {};
for (const [path, url] of Object.entries(found)) {
  const id = path.split('/').pop()!.replace(/\.[a-z0-9]+$/i, '');
  if (VOICE_LINES.some((line) => line.id === id)) VOICE_CLIP_URLS[id] = url;
}

const normalise = (text: string) => text.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
const ID_BY_TEXT = new Map(VOICE_LINES.map((line) => [normalise(line.text), line.id]));

/** Line ids for a spoken text such as "Great! Nice comeback!", or null if any part has no line. */
export function voiceLineIdsFor(text: string): string[] | null {
  // A line with two sentences of its own ("Boss stage. Good luck.") is one clip
  const whole = ID_BY_TEXT.get(normalise(text));
  if (whole) return [whole];
  const parts = text.split(/(?<=[.!?])\s+/).map(normalise).filter(Boolean);
  if (parts.length === 0) return null;
  const ids: string[] = [];
  for (const part of parts) {
    const id = ID_BY_TEXT.get(part);
    if (!id) return null;
    ids.push(id);
  }
  return ids;
}

/** Clip URLs to play in order, or null if any part has no recorded clip. */
export function voiceClipUrlsFor(text: string, urls: Record<string, string> = VOICE_CLIP_URLS): string[] | null {
  const ids = voiceLineIdsFor(text);
  if (!ids || ids.some((id) => !urls[id])) return null;
  return ids.map((id) => urls[id]);
}
