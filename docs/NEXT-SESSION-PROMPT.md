# Prompt for the next session

Copy everything below the line into a new chat.

---

Continue work on Block Forge (NumanX Edition) in the GitHub repo muhammadnuman340/Block-forge-.
Do NOT touch the numanx-experiments repo.

Stack: React 19 + Vite 6 + Tailwind 4 + Capacitor 8 (Android), offline-only block puzzle game.
Read docs/GAME-PLAN.md, DESIGN.md and docs/RELEASE.md first. They record everything done so far
(latest section: "Store, events, game over and audio audit (29 Nov 2026)").

Design rules (NumanX):
- tokens in src/index.css (ink #111, accent yellow #ffc414); never hard-code another colour in UI code
- secondary colours sky/coral/violet/mint/tangerine: -soft background with -ink text, and each
  family has a fixed meaning (see DESIGN.md "Secondary colours"); yellow only means selected/active/hero
- sentence case, no exclamation marks
- one tab style (.nx-tab): selected = yellow with ink edge
- primary buttons black; secondary = white or accent-soft with a 1.5px ink edge
- text at least 13px (only in-cell block badges may be smaller), touch targets at least 44px

Honesty rules:
- no invented numbers or fake online features; every label must match what the code does
- simulated rivals must be labelled
- REAL_MONEY_STORE_ENABLED stays false until I publish
- if something cannot be made real, remove it rather than dress it up

## This session: a full quality pass on every screen and every mode

Work through the list below. For each item: look at the code, play it in the browser, fix what
is wrong, and note the result. Make a task list first.

### 1. How much playable content is there, per mode?

Count what really exists in the code, then make every screen say exactly that. Write a table into
docs/GAME-PLAN.md: mode, what makes one game different from the next, number of distinct levels or
layouts, whether it can be beaten, whether the best score is saved.

Known leads (check them, do not trust them):
- Puzzle Lab: `createPuzzleDefinition` clamps to 10 stages, but the layout only depends on
  `stage % 3`, so there seem to be just 3 distinct puzzles repeating. Either design more real
  puzzles (each one solvable with the given pieces; add a test that solves every stage) or make
  the screens say how many there are. What happens after stage 10?
- Campaign: 50 stages from one formula (target 800 + 450 per stage, ice and stone obstacles).
  Check that stage 1, 25 and 50 are winnable with a simple bot, that the map, the target and the
  reward coins match the engine, and what happens after stage 50.
- DNA Lab: 3 rule changes. Check each one does what its name says in play.
- Daily and Weekly: one seeded game per day / week. Check the seed really changes at 00:00 UTC /
  Monday 00:00 UTC and that two runs on the same day get the same pieces.
- Classic, Endless, Zen, Blitz, Survival, Ghost rival, Token hunt, Hardcore: endless-style. Check
  each rule the mode screen lists is true in play (Zen board clears itself, Survival virus blocks
  and Purge, Hardcore double score and no undo/hold/power-ups/preview, Ghost pace, Token hunt
  marked squares move after a clear).

### 2. Does the game work well?

- Play every mode to a real game over (or win) at least once; the game-over screen must fit
  360×640 with the main button visible.
- Fair deals: run the existing simulation idea again (GAME-PLAN "Fairness and records") for every
  mode, not only Classic. No tray that cannot fit while the board has room, outside seeded modes.
- Scoring: a 1-line, 2-line, 3-line clear, a combo and a board clear give the points the score
  chip shows, and the best score saves per mode and board size.
- Power-ups: each one in the Power-ups screen does what its description says, costs what it says,
  and is blocked where the mode says it is blocked. Hint, Hold, Undo, Purge.
- Coins, gems, XP, level, Forge pass tier, missions and achievements all move when they should
  and never go negative. Look for any reward that is promised but never paid.
- Save and resume: leave mid-game, reload, resume, in every mode that saves.
- Performance: no console errors, no layout shift, drag stays smooth (check with Playwright traces
  only if needed).

### 3. Colour pass

- Every screen uses only the tokens. Search for raw colours (`#`, `rgb(`, `bg-[`, `text-[#`,
  Tailwind palette names like `emerald-`, `amber-`, `red-`) in UI code and replace them. Purchasable
  theme block colours in ThemesSystem.tsx are the only exception.
- The secondary colours keep their meaning everywhere (e.g. coins are always tangerine, gems sky,
  tokens mint, Forge pass violet). Note any screen that breaks the mapping.
- `success`/`danger` only for status, always with text or an icon. Nothing green as a button.
- Contrast: run axe at 390×844 and 360×640 on every screen; also check colour-blind mode and high
  contrast mode in Settings really change the board.

### 4. UI/UX inconsistencies

Check every screen against the rules above and against each other. Known leads:
- Menu hero board-size picker uses black for the selected size, not the yellow `.nx-tab` style.
- Feature modal header icon tiles use mixed styles (Missions uses `text-success`/`bg-success/10`
  instead of the mint family).
- Back buttons, close buttons, empty states and confirm dialogs look different on different screens.
- Settings tab bar says "Audio and controls" etc.; check every heading, button and label is
  sentence case and plain English (no "Forge overdrive"-style jargon left).
- Themes: descriptions promise effects ("falling leaf particles", "ice blocks that shatter",
  "animated water") and lock reasons ("VIP Rank 5 Required", "Requires Frost Pass") for things
  that may not exist. Make each true or remove it.
- Ranks/leaderboard: labelled as simulated? Strings like "Your Bracket Rank: #" and "Cycle Grid
  Filter" (pinned by a test) read like jargon.
- Menu "Daily reset" chip: what resets at that time? Say it.
- HUD chips (×1.2 XP, Level, Saved, rank badge): each must be real and explained somewhere.
- Backup has no restore. Ask me before building restore.

### 5. Every screen

Screenshot each at 390×844 and 360×640, check alignment, clipping, sideways scroll, axe, and
fake content: splash, menu (all sections, carousel cards), game modes list and every mode detail,
campaign map, game (each mode's HUD), pause, how to play, game over (each mode), store (Today,
Themes, Power-ups, Token shop, buy dialog), themes, power-ups/loadout, ranks (each tab), missions,
achievements, Forge pass, daily rewards, inbox, profile (each tab), events, tournaments, settings
(each tab, search), privacy page.

## How to test (lessons from last session)

- Use the production build (`npx vite build && npx vite preview --port 4173`). In dev, React
  StrictMode runs the game's load effect twice and the second run finds the saved game gone.
- To reach a game over fast: seed `savedSession_<mode>_8` in localStorage with a checkerboard grid
  and three 3×3 pieces (`rarity: 'common', type: 'standard'`), set `nx_powerup_phoenix` to `0`
  (phoenix auto-rescues), and `nx_seen_how_to_play` to `1`. Daily, weekly and puzzle never resume,
  so drive them with the keyboard (press 1–3 to pick a piece, arrows to move, Enter to place) or
  wait the real 3 minutes for weekly. Playwright's fake clock freezes the overlay animations.
- Measure audio with an AnalyserNode tapped onto the destination if a sound setting is in doubt.
- Keep axe-core and test scripts in the scratchpad, not in the project.

## Before finishing

Run `npx tsc --noEmit`, `npm test` and `npx vite build`, then `npx cap copy android`.
Check the changed screens at 390×844 and 360×640 with Playwright and axe.
Update docs/GAME-PLAN.md (including the content table) and DESIGN.md if a rule changes.
Commit with clear messages, push the branch, fast-forward main, and send me screenshots.
Ask me before deploying anything, building restore, or adding any network feature.
