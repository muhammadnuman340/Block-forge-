import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'src', f), 'utf8');

test('Board size: one shared size, a switch at the top of the modes screen and under Play', () => {
  const modes = read('GameModesSystem.tsx');
  assert.match(read('MainMenuUltra.tsx'), /useBoardSize\(\)/, 'home uses the shared size');
  assert.match(modes, /const \[selectedGridSize\] = useBoardSize\(\);/);
  // the switch comes before the mode groups, in the fixed header, not the scrolling list
  const sw = modes.indexOf('<BoardSizeSwitch />');
  const list = modes.indexOf('flex-1 overflow-y-auto px-4 pt-4');
  assert.ok(sw > 0 && sw < list, 'switch sits above the scrolling list');
  // detail screen: right after the top Play button, before How it works
  const play = modes.indexOf('data-testid="detail-play-top"');
  const detailSw = modes.indexOf('<BoardSizeSwitch className="mt-2.5" />');
  assert.ok(play > 0 && detailSw > play && detailSw < modes.indexOf('How it works'));
  assert.ok(!modes.includes("'nx_modes_grid_size'"), 'old per-screen key is gone (still read once by boardSize.ts)');
});
