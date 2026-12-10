// Next round (1.3.0): docs/PLAN-NEXT-ROUND.md, built step by step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (f: string) => readFileSync(join(process.cwd(), 'src', f), 'utf8');

test('Top bar: Settings shows on phones, Pause and Mute on one side, Settings on the other', () => {
  const hud = read('game/TopHud.tsx');
  assert.doesNotMatch(hud, /hidden sm:flex/, 'Settings is not hidden below 640 px any more');
  assert.match(hud, /label="Settings"/);
  // Controls swap sides for left-handed play
  assert.match(hud, /data-hud-controls className=\{cn\("flex items-center min-w-0", settings\.leftHanded \? "order-3/);
  assert.match(hud, /settings\.leftHanded \? "order-1 justify-self-start items-start -ml-2" : "order-3 justify-self-end items-end -mr-2"/);
  // Each icon keeps a 44px touch area
  assert.match(hud, /min-w-\[44px\] min-h-\[44px\] w-11 h-11 rounded-full/);
});

test('Top bar: no boxes around text or numbers', () => {
  const hud = read('game/TopHud.tsx');
  // The icon buttons have no frame
  const btn = hud.slice(hud.indexOf('const HudIconButton'), hud.indexOf('/** A text line'));
  assert.doesNotMatch(btn, /border/);
  // Score, Best and rank: no card, no pill
  const score = hud.slice(hud.indexOf('data-hud-score'), hud.indexOf('{/* Settings: right'));
  const withoutCombo = score.slice(0, score.indexOf('{/* Combo popup */}')) + score.slice(score.indexOf('</AnimatePresence>'));
  assert.doesNotMatch(withoutCombo, /border|rounded-panel|bg-surface/, 'score area is plain text');
  // Mode notes and the save tick: text with an icon
  const notes = hud.slice(hud.indexOf('{/* Settings: right'), hud.indexOf('{/* Full width under the icons'));
  assert.doesNotMatch(notes, /border|rounded-btn|bg-surface-soft|bg-sky-soft/);
  // Thin bars without an outline
  const bar = hud.slice(hud.indexOf('const HudBar'), hud.indexOf('/** Top bar of the game screen'));
  assert.doesNotMatch(bar, /border/);
  const vfx = read('game/GameVfx.tsx');
  const meter = vfx.slice(vfx.indexOf('export const OverdriveMeterBar'), vfx.indexOf('// Tactical Hold'));
  assert.doesNotMatch(meter, /border|rounded-btn/, 'the Power meter is text and a thin bar');
});

test('Top bar: the phone Power meter sits in the top bar, not above the board', () => {
  const hud = read('game/TopHud.tsx');
  const board = read('GameBoard.tsx');
  assert.match(hud, /<OverdriveMeterBar overdrive=\{overdrive!\} boostAllowed=\{overdriveBoostAllowed\} compact \/>/);
  assert.match(hud, /lg:hidden/, 'desktop keeps the left panel meter');
  assert.doesNotMatch(board, /Mobile-only Compact Power meter/);
  assert.match(board, /powerDimmed=\{isPaused \|\| isGameOver\}/);
});
