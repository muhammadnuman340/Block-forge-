# Block Forge logo

Three placed blocks (green, blue, coral) and a white block dropping into the last gap, on the
yellow NumanX tile. Every block has the in-game bevel (light top and left, dark bottom and
right, a gloss) and the signboard ink outline with an ink offset shadow.

- Source: `scripts/logo/build_logo.py` (shapes in `scripts/logo/blocks.py`) writes the SVGs to
  `design/logo/`.
- `node scripts/logo/raster.mjs` renders every bitmap from them: Android launcher icons
  (legacy, round and adaptive foreground on a `#FFC414` background), the splash screens (same
  sizes as before, yellow stage with the logo and the wordmark), the PWA icons and the
  Apple touch icon. `public/icon.svg` is `design/logo/logo.svg`.
- In the app: `src/ui/BlockForgeLogo.tsx` (markup in `src/ui/logoSvg.ts`). On the home screen
  the white block drops in, then again every few seconds; Reduce motion and Battery saver stop it.

Rebuild after changing the logo:

```bash
python3 scripts/logo/build_logo.py && node scripts/logo/raster.mjs && cp design/logo/logo.svg public/icon.svg
```
