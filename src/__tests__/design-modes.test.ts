import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_MODES, MENU_MODE_GROUPS, MENU_MODE_IDS, menuGroupOf } from '../GameModesSystem';

const css = fs.readFileSync(path.join(process.cwd(), 'src', 'index.css'), 'utf8');

test('Modes menu: six core modes in three groups of two, all real modes', () => {
  assert.deepEqual(MENU_MODE_GROUPS.map((g) => g.id), ['relax', 'challenge', 'daily']);
  assert.deepEqual([...MENU_MODE_IDS], ['classic', 'zen', 'time_attack', 'level', 'daily', 'puzzle']);
  for (const g of MENU_MODE_GROUPS) assert.equal(g.modes.length, 2, `${g.title} has two modes`);
  for (const id of MENU_MODE_IDS) assert.ok(ALL_MODES.some((m) => m.id === id), `${id} is in ALL_MODES`);
  for (const g of MENU_MODE_GROUPS) for (const m of g.modes) assert.ok(m.tagline.length <= 34, `${m.id} tagline fits a tile`);
  assert.equal(menuGroupOf('zen'), 'relax');
  assert.equal(menuGroupOf('ghost'), null, 'hidden modes have no menu group');
});

test('Modes menu: no two tiles share an icon', () => {
  const icons = MENU_MODE_IDS.map((id) => ALL_MODES.find((m) => m.id === id)!.icon);
  assert.equal(new Set(icons).size, icons.length);
});

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const values = (name: string) => [...css.matchAll(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6});`, 'g'))].map((m) => m[1]);

test('Modes menu: group colours are the design repo accents, and icons on them reach 3:1 in light and night', () => {
  const [relax, challenge, daily] = ['relax', 'challenge', 'daily'].map((g) => values(`--color-grp-${g}`));
  assert.deepEqual([relax[0], challenge[0], daily[0]].map((v) => v.toLowerCase()), ['#2e7d32', '#f2662f', '#0b7a84']);
  const [onInkLight, onInkNight] = values('--color-on-ink');
  for (const [g, light, night] of [['relax', relax[0], relax[1]], ['challenge', challenge[0], challenge[1]], ['daily', daily[0], daily[1]]] as const) {
    assert.ok(contrast(onInkLight, light) >= 3, `light ${g} icon: ${contrast(onInkLight, light).toFixed(2)}`);
    assert.ok(contrast(onInkNight, night) >= 3, `night ${g} icon: ${contrast(onInkNight, night).toFixed(2)}`);
  }
});

test('Modes menu: a tile tap plays at once; details sit behind a separate button and show Play at the top', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src', 'GameModesSystem.tsx'), 'utf8');
  assert.match(src, /data-play-mode=\{mode\.id\}[\s\S]*?onClick=\{\(\) => handleModeClick\(mode\)\}/);
  // Polish round: the Campaign tile opens its map screen (the home card still plays the next stage)
  assert.match(src, /const handleModeClick = \(mode: ModeProps\) => \{\s*if \(mode\.id === 'level'\) openDetails\(mode\);[^\n]*\n\s*else if \(mode\.id === 'daily' && dailyDone\(\)\) openDetails\(mode\);\s*else startMode\(mode\);/);
  assert.match(src, /data-mode-details=\{mode\.id\}[\s\S]*?onClick=\{\(\) => openDetails\(mode\)\}/);
  assert.ok(src.indexOf('data-testid="detail-play-top"') < src.indexOf('How it works'), 'detail Play button comes before the rules');
});
