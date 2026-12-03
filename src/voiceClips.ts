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
