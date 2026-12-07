import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CSS_PATH } from '../../scripts/sync-tokens.mjs';
import { ALL_THEMES, themeForUi } from '../ThemesSystem';
import { resolveNight, getAppearance } from '../ui/appearance';

const ROOT = path.resolve(process.cwd());
const css = fs.readFileSync(CSS_PATH, 'utf8');

/** Custom properties declared in a slice of the stylesheet. */
function props(slice: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of slice.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const between = (a: string, b: string) => {
  const i = css.indexOf(a);
  const j = css.indexOf(b, i);
  assert.ok(i >= 0 && j > i, `${a} … ${b} must exist in index.css`);
  return css.slice(i, j);
};

// Light values: the first declaration of each token (inside @theme).
const light: Record<string, string> = {};
for (const m of css.matchAll(/(--color-[\w-]+):\s*(#[0-9a-fA-F]{6});/g)) if (!(m[1] in light)) light[m[1]] = m[2].toLowerCase();
// Night values: the :root[data-ui="night"] block (generated surfaces + hand-written game colours).
const night = { ...light, ...props(between(':root[data-ui="night"] {', '\n}')) };
const lightScope = props(between('/* light:start */', '/* light:end */'));

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('Night: every text colour passes WCAG AA (4.5:1) on the surfaces it sits on', () => {
  const v = (k: string) => night[`--color-${k}`];
  const pairs: [string, string][] = [
    ['ink', 'page'], ['ink', 'surface'], ['ink', 'surface-soft'], ['ink', 'accent-soft'],
    ['ink-muted', 'page'], ['ink-muted', 'surface'], ['ink-muted', 'surface-soft'],
    ['on-ink', 'ink'], ['success', 'surface'], ['danger', 'surface'], ['on-ink', 'danger'],
    ['accent', 'surface'],
  ];
  for (const fam of ['sky', 'coral', 'violet', 'mint', 'tangerine']) {
    pairs.push([`${fam}-ink`, `${fam}-soft`], [`${fam}-ink`, 'surface'], ['on-ink', `${fam}-ink`]);
  }
  const fails = pairs
    .map(([fg, bg]) => [fg, bg, contrast(v(fg), v(bg))] as const)
    .filter(([, , r]) => r < 4.5)
    .map(([fg, bg, r]) => `${fg} on ${bg}: ${r.toFixed(2)}`);
  assert.deepEqual(fails, []);
});

test('Night: control borders (line-strong) reach 3:1 against the surfaces', () => {
  for (const bg of ['surface', 'surface-soft', 'page']) {
    const r = contrast(night['--color-line-strong'], night[`--color-${bg}`]);
    assert.ok(r >= 3, `line-strong on ${bg}: ${r.toFixed(2)}`);
  }
});

test('Night: the light palette also passes on-ink and secondary pairs (light UI)', () => {
  assert.ok(contrast(light['--color-on-ink'], light['--color-ink']) >= 4.5);
  assert.ok(contrast(light['--color-on-ink'], light['--color-danger']) >= 4.5);
});

test('Night: yellow areas restore exactly the light values', () => {
  const lightPage = '#ffffff';
  for (const [name, value] of Object.entries(lightScope)) {
    const expected = name === '--color-page' ? lightPage : light[name];
    assert.equal(value.toLowerCase(), expected, `${name} inside the signboard scope should be the light value`);
  }
  // Everything the night block changes (except the scrim, which is dark in both) is restored in the scope.
  const changed = Object.keys(props(between(':root[data-ui="night"] {', '\n}'))).filter(
    (k) => k.startsWith('--color-') && k !== '--color-scrim' && k !== '--color-nx-panel-hover'
  );
  const missing = changed.filter((k) => !(k in lightScope));
  assert.deepEqual(missing, [], 'signboard scope must restore every night colour');
});

test('Night: no white-on-ink text or ink scrims left in UI code', () => {
  const offenders: string[] = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }) as string[]) {
    if (!/\.tsx?$/.test(f) || f.includes('__tests__')) continue;
    const text = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
    for (const m of text.match(/(?<![\w-])(text-white|bg-ink\/40)(?![\w/-])/g) ?? []) offenders.push(`${f}: ${m}`);
  }
  assert.deepEqual(offenders, [], 'use text-on-ink and bg-scrim/40 so night UI works');
});

test('Night: the default board shows as Night board; chosen themes stay as bought', () => {
  const byId = (id: string) => ALL_THEMES.find((t) => t.id === id)!;
  assert.equal(themeForUi(byId('theme_default'), true).id, 'theme_night');
  assert.equal(themeForUi(byId('theme_default'), false).id, 'theme_default');
  assert.equal(themeForUi(byId('theme_peach'), true).id, 'theme_peach');
  assert.ok(byId('theme_night').isOwned, 'Night board must be free for everyone');
});

test('Night: appearance defaults to light and Night is never a paid item', () => {
  assert.equal(getAppearance(), 'light'); // no storage in tests
  assert.equal(resolveNight('night'), true);
  assert.equal(resolveNight('light'), false);
  assert.equal(resolveNight('system'), false); // no matchMedia here
  const shop = fs.readFileSync(path.join(ROOT, 'src/PremiumShop.tsx'), 'utf8') + fs.readFileSync(path.join(ROOT, 'src/storeCatalog.ts'), 'utf8');
  assert.doesNotMatch(shop, /night ui|night mode|appearance/i);
});
