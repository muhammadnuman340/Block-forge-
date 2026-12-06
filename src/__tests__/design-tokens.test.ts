import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { applyBlock, MAP, TOKENS_PATH, CSS_PATH } from '../../scripts/sync-tokens.mjs';

const ROOT = path.resolve(process.cwd());
const tokens = JSON.parse(fs.readFileSync(TOKENS_PATH, 'utf8'));
const css = fs.readFileSync(CSS_PATH, 'utf8');

test('Design tokens: src/index.css matches design/numanx-tokens.json (run npm run tokens if this fails)', () => {
  assert.equal(applyBlock(css, tokens), css);
});

test('Design tokens: core NumanX values are the ones the game is built on', () => {
  assert.equal(tokens.color.sign.value.toLowerCase(), '#ffc414');
  assert.equal(tokens.color.ink.value.toLowerCase(), '#111111');
  assert.ok(MAP.length >= 25, 'token map should cover colour, radius, shadow, space, size and motion');
});

test('Design tokens: every generated token is defined exactly once in index.css', () => {
  for (const [name] of MAP as [string, string][]) {
    const count = css.split(`  ${name}:`).length - 1;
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
