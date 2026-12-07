#!/usr/bin/env node
// Capture review screenshots and Play Store assets from the real game.
//
// Needs Playwright with Chromium (not a project dependency):
//   npm i -D playwright && npx playwright install chromium
// Then, with a production build being served:
//   npm run build && npx vite preview --port 4173
//   node scripts/capture-screens.mjs [--url http://localhost:4173] [--only screens|store]
//                                    [--size 360x640] [--mode light|night]   (screens: just one size or mode)
//
// Writes:
//   docs/screens/<width>x<height>/<light|night>-<screen>.png   (menu, game, game-over, store, settings)
//   store-assets/phone-*.png (1080×1920) and store-assets/feature-graphic-1024x500.png
//
// The game is played for real with the keyboard (1–3 picks a piece, arrows aim, Enter places),
// so the game-over screen comes from an actual game, not a mock.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const URL = args.includes('--url') ? args[args.indexOf('--url') + 1] : 'http://localhost:4173';
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1] : 'all';

const SIZES = [
  [360, 640],
  [390, 844],
  [412, 915],
  [1280, 800],
];
const MODES = ['light', 'night'];
const pick = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const SIZE_FILTER = pick('--size');
const MODE_FILTER = pick('--mode');

async function newPage(browser, { width, height, scale = 1, mode = 'light', seenHowTo = true }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  await ctx.addInitScript(
    ([m, seen]) => {
      try {
        if (!sessionStorage.getItem('capture-init')) {
          sessionStorage.setItem('capture-init', '1');
          localStorage.clear();
          localStorage.setItem('nx_opt_appearance', m);
          if (seen) localStorage.setItem('nx_seen_how_to_play', '1');
        }
      } catch {}
    },
    [mode, seenHowTo]
  );
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.warn('  page error:', e.message));
  return page;
}

const settle = (page, ms = 600) => page.waitForTimeout(ms);

// The main button reads "Resume game" once a board of that size is saved.
const PLAY = /^(Play Classic|Resume game)/;

async function home(page) {
  await page.goto(URL + '/');
  await page.getByRole('button', { name: PLAY }).first().waitFor();
  await settle(page, 900);
}

async function startClassic(page, size) {
  await home(page);
  await page.getByRole('button', { name: new RegExp(`^${size}`) }).first().click();
  await page.getByRole('button', { name: PLAY }).first().click();
  await page.locator('[data-cell="0-0"]').waitFor();
  await settle(page, 800);
}

/** Number of empty cells, read from the board telemetry ("NN open"). */
const openCells = (page) =>
  page.evaluate(() => {
    for (const el of document.querySelectorAll('span')) {
      const m = /^(\d+) open( cells)?$/.exec(el.textContent?.trim() ?? '');
      if (m) return Number(m[1]);
    }
    return -1;
  });
const gameOverShown = (page) => page.locator('#game-over-title').isVisible().catch(() => false);
const gridSize = (page) => page.evaluate(() => Math.round(Math.sqrt(document.querySelectorAll('[data-cell]').length)));

/** Places one piece somewhere it fits. Returns false when nothing could be placed. */
async function placeOne(page, preferCentre = false) {
  const n = await gridSize(page);
  const cells = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) cells.push([r, c]);
  if (preferCentre) cells.sort((a, b) => Math.hypot(a[0] - n / 2, a[1] - n / 2) - Math.hypot(b[0] - n / 2, b[1] - n / 2));
  for (const slot of ['1', '2', '3']) {
    for (const [r, c] of cells) {
      if (await gameOverShown(page)) return false;
      const before = await openCells(page);
      await page.keyboard.press(slot);
      for (let i = 0; i < n; i++) await page.keyboard.press('ArrowUp');
      for (let i = 0; i < n; i++) await page.keyboard.press('ArrowLeft');
      for (let i = 0; i < r; i++) await page.keyboard.press('ArrowDown');
      for (let i = 0; i < c; i++) await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(40);
      if ((await openCells(page)) !== before) {
        await settle(page, 450); // let a line clear finish before the next key
        return true;
      }
    }
  }
  return false;
}

async function playUntilGameOver(page, cap = 80) {
  for (let i = 0; i < cap; i++) {
    if (await gameOverShown(page)) return true;
    if (!(await placeOne(page))) break;
  }
  await page.locator('#game-over-title').waitFor({ timeout: 4000 }).catch(() => {});
  await settle(page, 2200); // score count-up, and the last score callouts leave
  return gameOverShown(page);
}

/** Places a few pieces near the centre, then waits for the score callouts to leave. */
async function playSome(page, count) {
  for (let i = 0; i < count; i++) await placeOne(page, true);
  await settle(page, 1300);
}


async function shot(page, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file });
  console.log('  ', path.relative(ROOT, file));
}

async function captureScreens(browser) {
  for (const [width, height] of SIZES) {
    if (SIZE_FILTER && SIZE_FILTER !== `${width}x${height}`) continue;
    for (const mode of MODES) {
      if (MODE_FILTER && MODE_FILTER !== mode) continue;
      const dir = path.join(ROOT, 'docs', 'screens', `${width}x${height}`);
      const page = await newPage(browser, { width, height, mode });

      await home(page);
      await shot(page, path.join(dir, `${mode}-menu.png`));

      await startClassic(page, '8×8');
      await playSome(page, 6);
      await shot(page, path.join(dir, `${mode}-game.png`));

      await startClassic(page, '6×6');
      if (await playUntilGameOver(page)) await shot(page, path.join(dir, `${mode}-game-over.png`));
      else console.warn('   no game over reached at', width, height, mode);

      await home(page);
      await page.getByRole('button', { name: /^Store$/ }).last().click();
      await settle(page, 1000);
      await shot(page, path.join(dir, `${mode}-store.png`));

      await home(page);
      await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
      await settle(page);
      await page.getByRole('button', { name: /^Display/ }).first().click();
      await settle(page);
      await shot(page, path.join(dir, `${mode}-settings.png`));

      await page.context().close();
    }
  }
}

async function captureStore(browser) {
  const out = path.join(ROOT, 'store-assets');
  const phone = { width: 360, height: 640, scale: 3 };

  let page = await newPage(browser, phone);
  await home(page);
  await shot(page, path.join(out, 'phone-1-menu.png'));
  await startClassic(page, '8×8');
  await playSome(page, 7);
  await shot(page, path.join(out, 'phone-2-game.png'));
  await page.context().close();

  page = await newPage(browser, { ...phone, seenHowTo: false });
  await startClassic(page, '8×8');
  await page.getByRole('button', { name: /^Next/ }).first().click();
  await settle(page, 1300); // highlighter sweep
  await shot(page, path.join(out, 'phone-3-how-to-play.png'));
  await page.context().close();

  page = await newPage(browser, phone);
  await startClassic(page, '6×6');
  if (await playUntilGameOver(page)) await shot(page, path.join(out, 'phone-4-game-over.png'));
  else console.warn('   no game over reached for the store screenshot');
  await page.context().close();

  page = await newPage(browser, phone);
  await home(page);
  await page.getByRole('button', { name: /^Reward/ }).first().click();
  await settle(page, 900);
  await shot(page, path.join(out, 'phone-5-daily.png'));
  await page.context().close();

  page = await newPage(browser, { ...phone, mode: 'night' });
  await startClassic(page, '8×8');
  await playSome(page, 7);
  await shot(page, path.join(out, 'phone-6-night.png'));
  await page.context().close();

  // Feature graphic: drawn with the NumanX tokens and the game's own fonts.
  page = await newPage(browser, { width: 1024, height: 500 });
  await page.goto(URL + '/privacy.html');
  await page.setContent(featureGraphicHtml(URL));
  await page.evaluate(() => document.fonts.ready);
  await settle(page, 300);
  await shot(page, path.join(out, 'feature-graphic-1024x500.png'));
  await page.context().close();
}

function featureGraphicHtml(base) {
  // 6×6 board: 0 empty, 1 yellow, 2 coral, 3 blue, 4 green, 5 violet, 6 tangerine; row 3 is about to clear.
  const rows = [
    [0, 0, 3, 3, 0, 0],
    [0, 2, 2, 0, 0, 5],
    [6, 0, 0, 0, 5, 5],
    [1, 1, 1, 1, 1, 0],
    [6, 6, 0, 4, 4, 0],
    [0, 6, 0, 4, 0, 0],
  ];
  const fill = { 1: '#ffc414', 2: '#ff5a4e', 3: '#3b82f6', 4: '#22c55e', 5: '#8b5cf6', 6: '#ff9f1c' };
  const pattern = {
    4: 'background-image:linear-gradient(rgba(17,17,17,.45) 1.5px,transparent 1.5px),linear-gradient(90deg,rgba(17,17,17,.45) 1.5px,transparent 1.5px);background-size:10px 10px;',
    5: 'background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.55) 0 2px,transparent 2px 7px);',
    6: 'background-image:repeating-linear-gradient(45deg,rgba(17,17,17,.4) 0 1.5px,transparent 1.5px 7px);',
  };
  const cells = rows
    .flatMap((row, r) =>
      row.map((v, c) => {
        const ring = r === 3 && v === 0 ? 'box-shadow:inset 0 0 0 3px #ffc414;' : '';
        return v
          ? `<div class="cell" style="background-color:${fill[v]};${pattern[v] ?? ''}border:2px solid #111"></div>`
          : `<div class="cell empty" style="${ring}"></div>`;
      })
    )
    .join('');
  return `<!doctype html><html><head><style>
  @font-face{font-family:Archivo;font-weight:900;src:url(${base}/fonts/archivo-latin-900-normal.woff2)}
  @font-face{font-family:Archivo;font-weight:800;src:url(${base}/fonts/archivo-latin-800-normal.woff2)}
  @font-face{font-family:Inter;font-weight:500;src:url(${base}/fonts/inter-latin-500-normal.woff2)}
  @font-face{font-family:Inter;font-weight:600;src:url(${base}/fonts/inter-latin-600-normal.woff2)}
  *{box-sizing:border-box;margin:0}
  body{width:1024px;height:500px;overflow:hidden;font-family:Inter,sans-serif;color:#111;
    background:linear-gradient(150deg,#ffd447,#ffbf00);display:flex;align-items:center;padding:0 64px;gap:48px}
  .copy{flex:1}
  .brand{display:flex;align-items:center;gap:10px;font:800 22px Archivo;margin-bottom:22px}
  .brand img{width:36px;height:36px}
  h1{font:900 84px/0.95 Archivo;letter-spacing:-0.035em;white-space:nowrap}
  p{font-size:24px;font-weight:500;margin-top:20px;line-height:1.35}
  .stage{position:relative}
  .board{background:#fff;border:2px solid #111;border-radius:22px;padding:14px;display:grid;grid-template-columns:repeat(6,46px);gap:6px;box-shadow:0 18px 36px -20px rgba(0,0,0,.35)}
  .cell{width:46px;height:46px;border-radius:6px}.empty{background:#fafaf8;border:1px solid #e3e3df}
  .poster{position:absolute;right:-34px;top:-30px;background:#fff;border:2px solid #111;border-radius:18px;padding:10px 18px 12px;
    box-shadow:8px 8px 0 #111;text-align:center;transform:rotate(4deg)}
  .poster small{display:block;font:600 14px Inter}.poster b{display:block;font:900 44px/1 Archivo;letter-spacing:-0.035em}
  </style></head><body>
  <div class="copy">
    <div class="brand"><img src="${base}/icon.svg" alt="">NumanX Studio</div>
    <h1>Block Forge</h1>
    <p>Place pieces. Clear lines.<br>Beat your best. Day or night.</p>
  </div>
  <div class="stage"><div class="board">${cells}</div><div class="poster"><small>New best</small><b>48,210</b></div></div>
  </body></html>`;
}

const browser = await chromium.launch();
try {
  if (ONLY === 'all' || ONLY === 'screens') await captureScreens(browser);
  if (ONLY === 'all' || ONLY === 'store') await captureStore(browser);
} finally {
  await browser.close();
}
