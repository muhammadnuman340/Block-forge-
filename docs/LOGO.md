# Block Forge logo

Three placed blocks (green, blue, coral) and a white block dropping into the last gap, on the
yellow NumanX tile. Every block has the in-game bevel (light top and left, dark bottom and
right, a gloss) and the signboard ink outline with an ink offset shadow.

- Source: `scripts/logo/build_logo.py` (shapes in `scripts/logo/blocks.py`) writes the SVGs to
  `design/logo/`.
- App icons (1.6.0) use logo A, the same logo in 3D: `scripts/blender/logo3d.py` renders it in
  Blender, then `scripts/blender/logo_icons.py` puts it on the yellow tile for the Android launcher
  icons (legacy, round and adaptive foreground on a `#FFC414` background), the PWA icons and the
  Apple touch icon, and writes `design/logo/3d/tile.png` (not committed: the renders are rebuilt).
- `node scripts/logo/raster.mjs` renders the splash screens (same sizes as before, yellow stage
  with the 3D tile and the wordmark). `public/icon.svg` is still `design/logo/logo.svg`.
- In the app: `src/ui/BlockForgeLogo.tsx` (markup in `src/ui/logoSvg.ts`). On the home screen
  the white block drops in, then again every few seconds; Reduce motion and Battery saver stop it.

Rebuild after changing the logo:

```bash
python3 scripts/logo/build_logo.py && cp design/logo/logo.svg public/icon.svg   # flat logo (in the app)
cd scripts/blender && blender -b -P logo3d.py -- current && python3 logo_icons.py && cd ../..
node scripts/logo/raster.mjs                                                     # splash screens
```
