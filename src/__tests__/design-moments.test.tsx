import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CountUp } from '../ui/CountUp';
import { PosterScore } from '../ui/PosterScore';
import { nxStagger, NX_STAGGER } from '../designTokens';

const ROOT = path.resolve(process.cwd());
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Moments: CountUp gives screen readers the final number and shows it when motion is off', () => {
  // No document here, so prefersLessMotion() is true: both copies show the final value.
  const html = renderToStaticMarkup(<CountUp value={12345} />);
  assert.match(html, /<span class="sr-only">12,345<\/span>/);
  assert.match(html, /aria-hidden="true"[^>]*>12,345</);
});

test('Moments: PosterScore is a white card with ink edge, yellow offset shadow and the counted number', () => {
  const html = renderToStaticMarkup(<PosterScore label="New best" value={4200} />);
  for (const cls of ['bg-surface', 'border-ink', 'shadow-sign', 'rounded-card', 'nx-poster-number']) {
    assert.ok(html.includes(cls), `PosterScore should use ${cls}`);
  }
  assert.ok(html.includes('New best'));
  assert.ok(html.includes('4,200'));
});

test('Moments: stagger is capped at 6 items', () => {
  assert.equal(nxStagger(0), 0);
  assert.equal(nxStagger(3), 3 * NX_STAGGER);
  assert.equal(nxStagger(40), 6 * NX_STAGGER);
});

test('Moments: game over shows the poster score only for wins, and counts up otherwise', () => {
  const src = read('src/game/GameOverlays.tsx');
  assert.match(src, /const isWinMoment =/);
  assert.match(src, /isWinMoment \? \(\s*<PosterScore/);
  assert.match(src, /<CountUp\s/);
  assert.equal((src.match(/<PosterScore/g) ?? []).length, 1, 'one poster moment per screen');
});

test('Moments: every tab bar slides its selected pill', () => {
  const offenders: string[] = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }) as string[]) {
    if (!/\.tsx$/.test(f) || f.includes('__tests__')) continue;
    const src = read(path.join('src', f));
    const bars = (src.match(/className="nx-tabbar/g) ?? []).length;
    const pills = (src.match(/<TabIndicator \/>/g) ?? []).length;
    if (bars !== pills) offenders.push(`${f}: ${bars} tab bars, ${pills} indicators`);
  }
  assert.deepEqual(offenders, []);
});

test('Moments: a full board clear and a new rank are poster callouts', () => {
  const src = read('src/GameBoard.tsx');
  assert.match(src, /const poster = popText\.startsWith\('Board clear'\)/);
  assert.match(src, /text: `\$\{currentRank\} badge`[\s\S]{0,200}poster: true/);
  assert.match(read('src/game/GameVfx.tsx'), /t\.poster && i === 0/);
});

test('Moments: How to play highlights one phrase per step, and the phrase is in the text', () => {
  const src = read('src/game/HowToPlay.tsx');
  const steps = [...src.matchAll(/body: '([^']+)',\s*mark: '([^']+)'/g)];
  assert.ok(steps.length >= 3, 'at least three steps carry a highlighted phrase');
  for (const [, body, mark] of steps) assert.ok(body.includes(mark), `"${mark}" must appear in its step`);
});
