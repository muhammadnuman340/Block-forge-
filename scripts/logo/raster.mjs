import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import fs from 'fs';
import path from 'path';
const R = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..') + '/';
const L = R + 'design/logo/';
const RES = R + 'android/app/src/main/res/';
const svg = f => fs.readFileSync(L + f, 'utf8');
const b64 = s => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
const font = 'data:font/woff2;base64,' + fs.readFileSync(R + 'public/fonts/archivo-latin-900-normal.woff2').toString('base64');
const b = await chromium.launch();
const p = await b.newPage();

async function shot(html, w, h, out, transparent = false) {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<html><head><style>@font-face{font-family:A;src:url(${font})}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${transparent ? 'transparent' : '#fff'}}</style></head><body>${html}</body></html>`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(50);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await p.screenshot({ path: out, omitBackground: transparent });
}
const img = (s, w, extra = '') => `<img src="${b64(s)}" width="${w}" height="${w}" style="display:block;${extra}">`;

// Launcher, PWA and Apple icons come from the 3D logo: scripts/blender/logo_icons.py
const tile = 'data:image/png;base64,' + fs.readFileSync(L + '3d/tile.png').toString('base64');

// Splash screens: same sizes as before. Yellow stage, logo tile, wordmark.
const splashes = [];
for (const dir of fs.readdirSync(RES)) if (dir.startsWith('drawable') && fs.existsSync(RES + dir + '/splash.png')) splashes.push(dir);
const { execSync } = await import('child_process');
for (const dir of splashes) {
  const out = RES + dir + '/splash.png';
  const [w, h] = execSync(`python3 -c "from PIL import Image;print(*Image.open('${out}').size)"`).toString().trim().split(' ').map(Number);
  const m = Math.min(w, h);
  const logo = Math.round(m * 0.42);
  const fs_ = Math.round(m * 0.1);
  await shot(`<div style="width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(m*0.05)}px;background:linear-gradient(180deg,#ffd447,#ffbf00)">
    <div style="filter:drop-shadow(${Math.round(m*0.012)}px ${Math.round(m*0.012)}px 0 #111)"><img src="${tile}" width="${logo}" height="${logo}" style="display:block;border-radius:22%;outline:${Math.max(2, Math.round(m*0.006))}px solid #111;outline-offset:-1px"></div>
    <div style="font-family:A;font-weight:900;font-size:${fs_}px;letter-spacing:-0.03em;color:#111">Block Forge</div></div>`, w, h, out);
}

await b.close();
console.log('splashes', splashes.length);
