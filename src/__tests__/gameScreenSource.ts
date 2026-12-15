// The game screen's code: GameBoard.tsx plus the hooks split out of it in audit Phase 4.
// Source checks that used to read GameBoard.tsx alone read all of these together.
import fs from 'node:fs';
import path from 'node:path';

export const GAME_SCREEN_FILES = [
  'GameBoard.tsx',
  'game/useSurvivalEvents.ts',
  'game/useDragPointer.ts',
  'game/useGameLifecycle.ts',
  'game/useTrackedTimeouts.ts',
  'game/useLatest.ts',
];

export function readGameScreen(): string {
  return GAME_SCREEN_FILES.map(f => fs.readFileSync(path.join(process.cwd(), 'src', f), 'utf8')).join('\n');
}
