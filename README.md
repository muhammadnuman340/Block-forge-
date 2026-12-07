# Block Forge — NumanX Edition

**Block Forge — NumanX Edition** is an ad-free, offline-ready arcade block-puzzle game built with React, TypeScript, Tailwind CSS, Vite, and Capacitor for Web, PWA, and Android.

## Key Features

- **13 Playable Game Modes across 4 Categories**:
  - **Casual**: Classic, Endless, Zen
  - **Challenge**: Blitz (`time_attack`), Survival, Campaign (`level`)
  - **Competitive & Events**: Ghost Rival (local simulated rival), Neon Clash (`event`), Tournaments (`weekly`)
  - **Other Modes**: Daily Seed (`daily` with deterministic PRNG & replay validation), Puzzle Lab (`puzzle`), DNA Lab (`dna`), Hardcore (`hardcore`)
- **Advanced Gameplay Mechanics**:
  - **Forge Overdrive**: Charge the Overdrive gauge with line clears & combos to trigger a 3-move `1.5×` score surge (normalized in competitive modes).
  - **Tactical Hold / Swap Pocket**: Stash or swap a tray piece once per placement turn (`H` key or tap).
  - **1-Cell Magnetic Snap & Tactical Hint Engine**: Sub-cell orthogonal snap guidance, live projected points preview, board occupancy telemetry, and best-move spotlighting.
  - **17 Power-Ups & Passive Perks**: Configurable 3-slot in-match Armory loadout, Undo snapshot rollback, Phoenix Save auto-revive, and passive economy/combo/revive perks.
- **Full Progression & Customization**:
  - Multiple board sizes (`6×6`, `8×8`, `10×10`), Light / Night / Match system appearance (free), visual themes, daily login calendar, missions, achievements, player profile, and procedural Web Audio sound & haptic feedback.
  - Responsive mobile-first touch controls plus a 3-zone desktop Pro Arcade arena with full keyboard navigation (`1–3`, Arrow keys, `Enter`, `H`, `Esc`).
- **Ad-Free & Offline-First**:
  - Zero ad SDKs, zero tracking, zero hidden backdoors, Service Worker offline caching, and Capacitor Android native packaging (`com.numanx.blockforge`).

## Tech Stack

- **Frontend**: React 19, TypeScript 5.8, Vite 6
- **Styling & Animation**: Tailwind CSS 4, Motion (`motion/react`), Lucide React
- **Mobile / PWA**: Capacitor 8 (Android), Web App Manifest, Offline Service Worker
- **Testing**: Node built-in test runner (`tsx --test`)

## Prerequisites

- **Node.js** `>= 20` and **npm**
- *(Optional, for Android builds)* Android Studio & JDK 17+

## Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Copy the environment template (no secrets required for local dev)
cp .env.example .env

# 3. Start the local development server on http://localhost:3000
npm run dev
```

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite dev server on port `3000` |
| `npm run build` | Builds the optimized production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Runs the automated test suite (Android bundle check is skipped until synced) |
| `npm run test:release` | Builds, syncs Android, then runs every test including the Android bundle check |
| `npm run tokens` | Copies NumanX design tokens into `src/index.css` (see `DESIGN.md`) |
| `npm run android:sync` | Builds and runs `cap sync android` |
| `npm run clean` | Removes the `dist/` build directory |

## Android (Capacitor) Sync

```bash
npm run build
npx cap sync android
```

To sign release builds for Google Play, configure `android/keystore.properties` or set the `BF_UPLOAD_*` environment variables documented in `.env.example`.

## License

All rights reserved — NumanX Studios.
