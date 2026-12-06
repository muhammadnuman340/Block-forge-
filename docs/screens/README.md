# Screens

Screenshots of the real app after the NumanX design-system work (Phases A–D), for before/after comparison
and design review. Each size folder has `light-*` and `night-*` versions of:

| File | Screen |
| --- | --- |
| `*-menu.png` | Home |
| `*-game.png` | Classic 8×8, a few moves in |
| `*-game-over.png` | Game over after a full 6×6 game |
| `*-store.png` | Store |
| `*-settings.png` | Settings > Display (the Appearance setting) |

Sizes: `360x640` (small Android), `390x844` (iPhone 12–15), `412x915` (Pixel), `1280x800` (laptop / tablet
landscape). All taken at 1× in Chromium with reduced motion, from a fresh install.

To regenerate:

```bash
npm run build
```

```bash
npx vite preview --port 4173
```

```bash
node scripts/capture-screens.mjs --only screens
```

`--only store` makes the Play Store set in `store-assets/` instead (360×640 at 3×, plus the feature graphic).
Games are played by the script, so scores and boards differ from run to run.
