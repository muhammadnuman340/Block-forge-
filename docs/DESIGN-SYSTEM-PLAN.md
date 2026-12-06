# Block Forge × NumanX Design: upgrade plan

Date: 6 Dec 2026. Compares this repo with the design system in
[muhammadnuman340/Numanx-design-](https://github.com/muhammadnuman340/Numanx-design-) (v1.1:
`tokens/tokens.json`, `css/tokens.css`, `css/motion.css`, `css/themes.css`, `css/motion-ultra.css`)
and sets out how to make Block Forge the best example of that system.

## Where things stand

Checked on `main` (2511f54): `npm run lint` passes, `npm run build` passes, `npm test` 111 of 112.
The one failure is Phase 9.1, which expects `android/app/src/main/assets/public`. That folder only
exists after `npm run build && npx cap sync android`, so the test fails on any fresh clone.

The game already follows the NumanX look well (screenshot at 390×844: yellow stage hero, ink type,
one primary black button, sentence case, soft-tint category tiles). What is missing is the
**connection** to the design repo, and the parts of v1.1 that came after the game was styled:

| Area | Design repo (v1.1) | Block Forge today | Gap |
| --- | --- | --- | --- |
| Source of truth | `tokens/tokens.json` | `DESIGN.md` points to the numanx-experiments repo; tokens typed by hand in `src/index.css` | No link, values can drift |
| Core colours | sign `#ffc414`, ink, muted, line, soft, `signD #e6a800` | Same values, but no `signD` | Hover/border on yellow is improvised |
| Danger / focus | `--red #e5372b` (focus ring and alerts) | `danger #cc2f24`, focus ink | Two different reds across NumanX products |
| Radius | 6 / 12 / 18 / 22 / 28 / pill | `nx-md 12`, `nx-lg 16`, `nx-xl 32`, plus 154× `rounded-xl`, 72× `rounded-2xl` and 13 one-off `rounded-[…]` values | No shared scale |
| Spacing | `--s-1…--s-8` (4–72 px) | Tailwind defaults | Fine, but not mapped |
| Shadows | `shadow-float`, `shadow-sign 8px 8px 0` | `shadow-float`, `shadow-offset 6px` | Offset is 6 px not 8 px |
| Motion timing | `--ease-out cubic-bezier(.22,1,.36,1)`, 180 / 280 / 550 / 800 ms, 70 ms stagger | 150 / 200 / 300 / 500 / 1000 ms mixed, stamp uses its own curve | No timing tokens |
| Poster type | `--fs-poster clamp(48px,9vw,128px)`, `--track-tight -.035em` | Archivo with -0.02em | Big-moment text (game over, new best) has no poster size |
| Themes | Token-swap themes (luxe, clinic, cafe, heritage, fresh, blush) | Block themes only; UI is always light | No dark UI; "Night board" only darkens the board |
| Motion patterns | count-up, sliding tabs, reveal stagger, card fan, floating badges | Some ad-hoc equivalents in `motion/react` | Not shared, not named |

## Goals

1. Block Forge reads its tokens from the design repo, so a change there reaches the game with one command.
2. Every colour, radius, shadow and duration in UI code comes from a token.
3. The big moments (new best, board clear, level won, daily done) feel like a NumanX signboard: poster-size
   Archivo, yellow, ink edge, offset shadow.
4. A proper dark UI built the same way the design repo builds themes: swap tokens, change nothing else.
5. All of it stays within the game's rules: flat, transform/opacity only, reduced motion and battery saver
   respected, text ≥ 13 px, targets ≥ 44 px, no information by colour alone.

## Plan

### Phase A: connect the two repos (small, do first)

1. **Token sync script** `scripts/sync-tokens.mjs`: read `tokens.json` (path or raw GitHub URL as argument),
   write a generated block between `/* tokens:start */ … /* tokens:end */` inside `@theme` in `src/index.css`.
   Map names to the game's Tailwind names (`sign → accent`, `signD → accent-strong`, `soft → surface-soft`,
   `line → line`, radius scale → `--radius-sm…--radius-board`, durations → `--duration-press` etc.).
   Game-only tokens (secondary colour families, stage gradient, legacy `nx-*` aliases) stay hand-written
   outside the block. Commit a copy of the tokens as `design/numanx-tokens.json` so the build stays offline.
2. **Drift test** in `src/__tests__/design-tokens.test.ts`: the generated block matches
   `design/numanx-tokens.json`, and no `.tsx` outside `ThemesSystem.tsx` (block colours are game content)
   and `scoreCard.ts` (canvas, reads tokens) contains a hex colour.
3. **Fix `DESIGN.md`**: point to Numanx-design- as the source, list the token mapping table.
4. **Fix the Phase 9.1 test**: skip with a clear message when the synced assets folder is absent, and add
   `npm run android:sync` (`vite build && cap sync android`) so release checks still run it.

**Phase A status (done, 6 Dec 2026):** `scripts/sync-tokens.mjs` + `design/numanx-tokens.json`
(copied from Numanx-design- at d76abc0); 31 tokens generated into `src/index.css`, existing values unchanged
(compiled CSS only gains the new variables and classes). New npm scripts: `tokens`, `tokens:check`,
`android:sync`, `test:release`. `src/__tests__/design-tokens.test.ts` (4 tests) guards drift and hex colours.
Phase 9.1 now skips the bundle check unless synced. Tailwind no longer scans `docs/`, `design/` and
`scripts/` (it was generating an unused `.ring` class from the docs text). `npm test`: 115 pass, 0 fail, 1 skipped.

### Phase B: one scale for shape and motion

1. **Radius**: add `rounded-btn` (12), `rounded-card` (18), `rounded-panel` (22), `rounded-board` (28).
   Replace `rounded-xl` on buttons → `rounded-btn`, `rounded-2xl` on cards → `rounded-card`, modal shells →
   `rounded-panel`, board → `rounded-board`. Remove the 13 one-off `rounded-[…]` values (keep the in-cell
   2–5 px ones as `rounded-sm` 6 or a named `rounded-cell`).
2. **Motion tokens**: `--ease-out`, `--duration-press 180ms`, `--duration-ui 280ms`, `--duration-reveal 550ms`,
   `--stagger 70ms`. Replace `duration-150/200/300` with press/ui; keep gameplay timings (stamp 180 ms,
   clear wave) but move them onto the same curve. Do it with a codemod, then eyeball each screen.
3. **Offset shadow**: `shadow-offset` → `8px 8px 0 var(--color-accent)` to match `--shadow-sign`;
   use it only on the one featured card per screen (`.card.top` rule).
4. **Danger and focus**: pick one red for all NumanX products. Recommendation: keep the game's `#cc2f24`
   (5.3:1 on white, passes AA for text) and propose it back to the design repo as `--red`, since `#e5372b`
   is 4.3:1 and fails AA for small text. Focus ring stays ink in-game (2 px, offset 2 px).

**Phase B status (done, 6 Dec 2026):**
- Radius: 286 class uses moved onto the scale (`rounded-xl` → `btn` 12, `2xl` → `card` 18, `3xl` and 20–24px →
  `panel` 22, 28–32px → `board` 28, `lg`/`md` → `nx-sm` 6, 2–5px in-cell → new `rounded-cell` 4). No one-off
  `rounded-[Npx]` left; unused `nx-md/lg/xl` radius tokens removed. The board frame stays `rounded-card` (18px)
  rather than `board` (28px), so the corner cells keep clear of the curve.
- Motion: Tailwind's default transition is now `--nx-press` + `--ease-nx`, so the 188 `transition-*` classes
  share one timing; `duration-150/200` dropped, `300` → `--nx-ui`, `500` → `--nx-reveal`, `1000` → `--nx-mask`.
  `src/designTokens.ts` is generated with the CSS block and gives motion/react `NX_DURATION`, `NX_EASE`,
  `nxStagger`. Menus, overlays, How to play, settings and rewards use them; the menu entrance now staggers 70ms.
  Gameplay effects keep their durations and switch to `NX_EASE`; the stamp keyframes use `--nx-press`/`--ease-nx`.
- Shadow: the unused 6px `shadow-offset` is gone; `shadow-sign` (8px) is ready for Phase C.
- `src/ui/cn.ts`: tailwind-merge extended with the token names, so clashes like `rounded-btn` vs `rounded-full`
  still resolve (plain tailwind-merge would have kept both). All 15 local `cn` helpers use it.
- Red: unchanged in the game (`danger #cc2f24`). Proposing it to the design repo is still your decision.
- Tests: 4 more in `design-tokens.test.ts` (generated TS in sync, radius scale, duration scale, merge).
  `npm test`: 119 pass, 0 fail, 1 skipped. Screens compared before/after at 390×844: same layout, cards
  slightly rounder, no console errors.

### Phase C: signboard moments (the "best" part)

Bring the design repo's patterns into the game as small React components in `src/ui/`, each with
reduced-motion and battery-saver fallbacks and a test:

| Component | From design repo | Where in the game |
| --- | --- | --- |
| `<PosterScore>` | `--fs-poster`, `--track-tight`, `.card.top` | Game over score, "New best", level won, board clear |
| `<CountUp>` | `.count` (stats only, never prices) | Game over score, profile stats, daily reward coins |
| `<SlidingTabs>` | `.tabs` sliding yellow underline | Replace the jump between `.nx-tab` states in Profile, Store, Settings |
| `<Reveal>` | `.reveal` + 70 ms stagger, max 6 | Menu cards, mode list, achievements grid (first open only) |
| `<CardFan>` | card fan | "Start here" modes (Classic, Daily, Campaign) on the Play tab |
| `<FloatBadge>` | floating badges | "New", streak flame, unclaimed reward dots |
| `<Marker>` | `.mark` highlighter | One phrase on How to play and on the menu tagline |

Rules for this phase: one poster moment per screen; nothing animates during a drag; total feedback for a
clear stays under the 100 ms start budget in GAME-PLAN; prices and timers never animate.

**Phase C status (done, 6 Dec 2026):**
- `PosterScore` on game over for wins (new best, stage cleared, puzzle solved, daily). It replaces the separate
  yellow "New best" strip, so there is still one yellow moment on the screen. Fits 360×640 with no scrolling in the
  panel (checked: 598 of 598 px; Play again bottom at 460 of 640).
- `CountUp` (motion's `animate` on `NX_EASE`, 800ms): game over score, three Profile stats, the daily reward just
  claimed. Final value is in an `sr-only` copy.
- `TabIndicator` in all 8 tab bars (Profile, Store, Themes, Power-ups, Achievements, Missions, Ranks ×2). Measured
  check: pill moves to the selected tab's exact left and width (262px / 115px for Matches).
- Game modes and Achievements stagger in on first open only (`useFirstOpen`), on `NX_DURATION.ui` + 70ms.
- `.nx-mark` highlighter: menu tagline (white on the stage) and one phrase in each of 3 How to play steps.
- Board clear and new rank are poster callouts: centred, poster-size first line, held about 1s. Normal
  callouts unchanged.
- Remaining plain `rounded` (Tailwind 4px) classes moved to `rounded-nx-sm` (tags, badges) or `rounded-cell`
  (BOMB / GOLD / 2× in-cell badges); the scale test now catches bare `rounded` too.
- Dropped on purpose: **CardFan** (fanned cards hide the text players need to choose a mode on a phone) and
  **FloatBadge** (a floating loop breaks the DESIGN.md "no pulsing" rule).
- Tests: `src/__tests__/design-moments.test.tsx` (7). `npm test`: 126 pass, 0 fail, 1 skipped.

### Phase D: themes the NumanX way

1. Move UI colours behind CSS variables on `:root` (Tailwind 4 `@theme` already emits them), then add
   `:root[data-ui="night"]` that swaps only tokens, like `css/themes.css`. Base it on the design repo's
   **luxe** values for surfaces (`#12100d` / `#1d1a14` / `#2b2721`) but keep signboard yellow as the accent
   so the brand stays.
2. Settings → Appearance: Light / Night / Match system. "Night board" block theme pairs with it automatically.
3. Contrast check every secondary `-soft` / `-ink` pair on the night surface (add night variants where any
   pair falls under 4.5:1), and run axe on menu, game, game over and settings in both modes.
4. Later, optional: seasonal UI skins from `heritage`, `fresh`, `blush` as Store items (UI only, never block
   colours that would hurt colour-blind patterns).

**Phase D status (done, 6 Dec 2026), free setting as decided:**
- Settings > Display > Appearance: Light / Night / Match system, saved on the device and applied before the first
  paint. The status-bar colour follows the page colour.
- Night surfaces are generated from `themes.luxe` in `design/numanx-tokens.json` (`night:start` block, kept in sync
  by `npm run tokens`); yellow accent unchanged. New tokens: `page`, `on-ink`, `scrim`.
- 42 `text-white` → `text-on-ink`, 5 `bg-ink/40` → `bg-scrim/40`. Signboard scope restores the light palette
  inside yellow areas; a test checks those values equal the light tokens.
- Default board pairs with Night board in night UI; light-board themes keep their light board; block outlines
  stay black. Off switches in Settings get a visible knob at night.
- Removed the dead `nx_opt_themeMode` code in `App.tsx` (it added a `theme-light` class nothing used).
- Checks: axe-core 4.10 (WCAG 2.2 AA) **0 violations** on menu, game, Settings and Profile in light and night;
  screenshots of menu, game modes, game, Settings, Store and Profile in night. `npm test`: 133 pass, 0 fail,
  1 skipped (7 new night tests).
- Not done: the night board (`#1b1d24`) is a cool grey next to the warm luxe page; a warmer Night board would
  match better, but it is a block theme players already own, so I left its colours alone.

### Phase E: check and ship

1. Playwright screenshots at 360×640, 390×844, 412×915 and 1280×800 for menu, game, game over, store,
   settings, in light and night, saved under `docs/screens/` for before/after.
2. axe-core 0 violations, `npm run lint`, `npm test`, `npm run build`, bundle size no worse than +5 KB gzip.
3. Version 1.1.0, update `store-assets` screenshots and the feature graphic with the new poster moments.

**Phase E status (done, 6 Dec 2026):**
- `scripts/capture-screens.mjs` plays the real app in Chromium and writes `docs/screens/<size>/<light|night>-<screen>.png`
  (menu, game, game over, Store, Settings at 360×640, 390×844, 412×915, 1280×800) and the Play Store set in
  `store-assets/` (six phone shots at 1080×1920, including a Night one, and the 1024×500 feature graphic).
- Fixed on the way: score callouts from the last move used to sit on top of the game-over card (they are now
  removed when the game ends), and on wide screens the menu footer ("No ads, no tracking…") was squeezed into
  one narrow grid column; it now spans the full width.
- Version 1.1.0 (Android versionCode 2) in `package.json`, `AndroidReadiness.ts` and `android/app/build.gradle`;
  Settings reads the version from `ANDROID_APP_CONFIG` instead of hard-coding it, and a test keeps
  `package.json` and the Android version in step.
- Checks: axe-core 4.10 (WCAG 2.2 AA) **0 violations** on menu, game, game over, Store, Settings and Profile in
  light and night. `npm run lint` clean, `npm test` 133 pass, 0 fail, 1 skipped (the Android bundle check, which
  needs `npm run android:sync`), `npm run tokens:check` clean.
- Bundle: 253.7 KB gzip (all JS and CSS) against 250.0 KB on `main`, so **+3.7 KB** (target was +5 KB). `CountUp`
  uses a small frame loop instead of motion's `animate()`, which would have added another 2 KB.

## Order and size

| Phase | Size | Depends on | Visible to players |
| --- | --- | --- | --- |
| A Connect | ~half a day | none | No |
| B Scale | ~1 day | A | Slightly (consistent corners and timing) |
| C Moments | ~2 days | B | Yes, the biggest change |
| D Night UI | ~1–2 days | B | Yes |
| E Ship | ~half a day | C, D | Yes (store listing) |

## Decisions needed

1. **Which red** becomes the shared NumanX danger/focus colour (recommendation above: `#cc2f24`).
2. **Night UI**: free setting, or a Store item? Recommendation: free (accessibility), seasonal skins paid.
3. **Token source at build time**: committed copy (offline, recommended) or fetch from GitHub on sync only.
4. **Older private repo `Block-forge`**: this plan targets the newer `Block-forge-`. Archive the old one?
