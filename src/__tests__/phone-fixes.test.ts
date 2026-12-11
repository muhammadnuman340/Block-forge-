import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { dragLift } from '../GameBoard';

const src = path.join(process.cwd(), 'src');
const read = (f: string) => fs.readFileSync(path.join(src, f), 'utf8');
const css = read('index.css');
const tsxFiles = fs.readdirSync(src, { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.tsx$/.test(f) && !f.includes('__tests__'));

test('Tab rows: no scrollIntoView in render, so a swipe is never undone by a re-render', () => {
  for (const f of tsxFiles) {
    assert.ok(!/ref=\{[^}]*scrollIntoView/.test(read(f)), `${f} scrolls a tab into view on every render`);
  }
  assert.match(read('ui/TabIndicator.tsx'), /if \(tab !== shown\)/, 'TabIndicator scrolls only on a new selection');
  assert.match(read('SettingsSystem.tsx'), /revealInStrip\(strip, tab\);\n\s*\}, \[activeTab\]\);/);
});

test('Large text: every fixed pixel body text size (under 24px) the app uses grows', () => {
  const used = new Set<number>();
  for (const f of tsxFiles) for (const m of read(f).matchAll(/text-\[(\d+)px\]/g)) if (Number(m[1]) < 24) used.add(Number(m[1]));
  for (const n of used) {
    const rule = new RegExp(`html\\.large-text \\.text-\\\\\\[${n}px\\\\\\] \\{ font-size: (\\d+)px; \\}`).exec(css);
    assert.ok(rule, `large-text rule for text-[${n}px]`);
    assert.ok(Number(rule![1]) > n, `text-[${n}px] gets bigger`);
  }
  assert.ok(!/html\.large-text body \{\s*font-size: 110%/.test(css), 'old body-only rule is gone');
  assert.match(css, /html\.large-text \{[^}]*--text-sm: 1rem;/);
});

test('Home highlight: a full-height pill on each line, not a low band', () => {
  const rule = /\.nx-mark \{([^}]*)\}/.exec(css)![1];
  assert.match(rule, /background-size: 100% 100%;/);
  assert.match(rule, /box-decoration-break: clone;/);
  assert.match(rule, /border-radius:/);
});

test('Drag: floating piece and landing square use the same geometry', () => {
  const gb = read('GameBoard.tsx');
  assert.equal(dragLift(50), 48);
  assert.ok(dragLift(100) > dragLift(0), 'drag sensitivity moves the piece');
  // landing maths and the floating piece both use the measured board and dragLift
  assert.match(gb, /offsetY = e\.clientY - geom\.top - \(cellSize \* draggingBlock\.block\.grid\.length\) - dragLift\(settings\.dragSens\)/);
  assert.match(gb, /y: -\(cloneGeom\.pitch \* draggingBlock\.block\.grid\.length\) - dragLift\(settings\.dragSens\)/);
  assert.ok(!gb.includes('getPreviewCellSize'), 'no separate, smaller preview square size');
  assert.ok(!/scale: 1\.28/.test(gb), 'floating piece is board-sized, not scaled up');
});

test('Drag: landing preview shows the piece colour, not the white well', () => {
  const gb = read('GameBoard.tsx');
  assert.match(gb, /isGhost && draggingBlock && cn\(activeTheme\.blockTextureUrl \? [^,]+ : getBlockColor\(draggingBlock\.block\.color\)/);
  assert.match(gb, /\(isGhost \|\| \(isInvalidHover && isHoverFill\) \|\| isPotentialClear \|\| isHintCell\) \? ""/,
    'state fills drop .cell-well, which would paint over them');
  assert.ok(!gb.includes('"bg-surface-soft border-line-strong z-10"'), 'old near-white preview is gone');
});
