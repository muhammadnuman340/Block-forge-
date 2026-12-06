import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { applyBlock, renderTs, MAP, TOKENS_PATH, CSS_PATH, TS_PATH } from '../../scripts/sync-tokens.mjs';
import { twMerge } from '../ui/cn';

const ROOT = path.resolve(process.cwd());
const tokens = JSON.parse(fs.readFileSync(TOKENS_PATH, 'utf8'));
const css = fs.readFileSync(CSS_PATH, 'utf8');

test('Design tokens: src/index.css matches design/numanx-tokens.json (run npm run tokens if this fails)', () => {
  assert.equal(applyBlock(css, tokens), css);
});

test('Design tokens: src/designTokens.ts matches design/numanx-tokens.json (run npm run tokens if this fails)', () => {
  assert.equal(renderTs(tokens), fs.readFileSync(TS_PATH, 'utf8'));
});

test('Design tokens: core NumanX values are the ones the game is built on', () => {
  assert.equal(tokens.color.sign.value.toLowerCase(), '#ffc414');
  assert.equal(tokens.color.ink.value.toLowerCase(), '#111111');
  assert.ok(MAP.length >= 25, 'token map should cover colour, radius, shadow, space, size and motion');
});

test('Design tokens: every generated token is defined exactly once in the light (@theme) part of index.css', () => {
  // Night UI and the signboard scope re-declare some colours later on purpose (design-night.test.ts).
  const lightPart = css.slice(0, css.indexOf(':root[data-ui="night"]'));
  for (const [name] of MAP as [string, string][]) {
    const count = lightPart.split(`  ${name}:`).length - 1;
    assert.equal(count, 1, `${name} should be defined once (found ${count})`);
  }
});

test('Design tokens: no hard-coded hex colours in UI code', () => {
  // Purchasable themes keep their own block colours (game content); the share card draws on a
  // canvas and only uses hex as fallbacks for the tokens it reads with getComputedStyle.
  const allowed = new Set(['src/ThemesSystem.tsx', 'src/game/scoreCard.ts']);
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(ROOT, full).split(path.sep).join('/');
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__' && entry.name !== 'assets') walk(full);
      } else if (/\.(tsx|ts)$/.test(entry.name) && !allowed.has(rel)) {
        const text = fs.readFileSync(full, 'utf8');
        const hits = text.match(/#[0-9a-fA-F]{6}\b/g);
        if (hits) offenders.push(`${rel}: ${[...new Set(hits)].join(', ')}`);
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.deepEqual(offenders, [], `Use a token from src/index.css instead:\n${offenders.join('\n')}`);
});

function uiFiles(): { rel: string; text: string }[] {
  const out: { rel: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__' && entry.name !== 'assets') walk(full);
      } else if (/\.(tsx|ts)$/.test(entry.name)) {
        out.push({ rel: path.relative(ROOT, full).split(path.sep).join('/'), text: fs.readFileSync(full, 'utf8') });
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  return out;
}

test('Design scale: corners use the NumanX radius tokens, not Tailwind sizes or one-off values', () => {
  // Allowed: rounded-{nx-sm,cell,btn,card,panel,board,pill}, rounded-full, rounded-none, rounded-[inherit].
  const bad = /(?<![\w-])rounded(?:-[trblse]{1,2})?-(?:xs|sm|md|lg|xl|2xl|3xl|4xl|\[\d[^\]]*\])(?![\w-])/g;
  const bare = /(?<=[\s"'`])rounded(?=[\s"'`])/g; // plain `rounded` (Tailwind's 4px)
  const offenders = uiFiles().flatMap(({ rel, text }) =>
    [...(text.match(bad) ?? []), ...(text.match(bare) ?? [])].map((m) => `${rel}: ${m}`)
  );
  assert.deepEqual(offenders, [], `Use rounded-btn / card / panel / board / nx-sm / cell:\n${offenders.join('\n')}`);
});

test('Design scale: CSS transitions use the NumanX timings (default press, or --nx-ui / --nx-reveal / --nx-mask)', () => {
  const bad = /(?<![\w-])duration-(?:\d+|\[[^\]]+\])(?![\w-])/g;
  const offenders = uiFiles().flatMap(({ rel, text }) => (text.match(bad) ?? []).map((m) => `${rel}: ${m}`));
  assert.deepEqual(offenders, [], `Drop the duration (default is --nx-press) or use duration-(--nx-ui|reveal|mask):\n${offenders.join('\n')}`);
});

test('Design scale: tailwind-merge resolves clashes between NumanX token classes', () => {
  assert.equal(twMerge('rounded-btn rounded-full'), 'rounded-full');
  assert.equal(twMerge('rounded-full rounded-card'), 'rounded-card');
  assert.equal(twMerge('shadow-float shadow-sign'), 'shadow-sign');
  assert.equal(twMerge('p-s2 p-4'), 'p-4');
  assert.equal(twMerge('text-poster text-ink'), 'text-poster text-ink');
});
