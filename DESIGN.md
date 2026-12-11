# Block Forge design (NumanX system)

Block Forge uses the NumanX design system: white, calm, black type, one yellow.
The full system lives in [Numanx-design-](https://github.com/muhammadnuman340/Numanx-design-)
(`tokens/tokens.json` is the source of truth). This file only records how it applies to this game.
The upgrade plan is in [docs/DESIGN-SYSTEM-PLAN.md](docs/DESIGN-SYSTEM-PLAN.md).

## Syncing tokens from the design repo

`design/numanx-tokens.json` is a copy of the design repo's `tokens/tokens.json` (a copy, so the game
builds offline). `scripts/sync-tokens.mjs` writes it into the block between `tokens:start` and
`tokens:end` in `src/index.css`. Never edit that block by hand.

```bash
npm run tokens                                   # regenerate from the copy
npm run tokens -- ../Numanx-design-/tokens/tokens.json   # pull in a newer tokens.json first
npm run tokens:check                             # fails if index.css is out of date
```

`npm test` fails if the block is out of date, or if any `.ts`/`.tsx` file other than
`ThemesSystem.tsx` (block colours are game content) and `game/scoreCard.ts` (canvas fallbacks)
contains a hex colour.

| Game token (Tailwind) | Design repo token | Value |
| --- | --- | --- |
| `accent` / `accent-strong` / `accent-ink` | `color.sign` / `signDark` / `signInk` | #ffc414 / #e6a800 / #111111 |
| `surface` / `surface-soft` | `color.surface` / `soft` | #ffffff / #fafaf8 |
| `ink` / `ink-muted` / `line` | `color.ink` / `muted` / `line` | #111111 / #5c5c5c / #ececea |
| `rounded-nx-sm` / `btn` / `card` / `panel` / `board` / `pill` | `radius.*` | 6 / 12 / 18 / 22 / 28 / 999 px |
| `shadow-float` / `shadow-sign` | `shadow.float` / `sign` | soft float / 8px yellow offset |
| `p-s1` … `p-s8` (any spacing utility) | `space.s1` … `s8` | 4 – 72 px |
| `text-poster` | `size.poster` | clamp(48px, 9vw, 128px) |
| `ease-nx`, `var(--nx-press / ui / reveal / mask / stagger)` | `motion.*` | curve, 180 / 280 / 550 / 800 / 70 ms |

Names avoid Tailwind's own defaults (`rounded-sm`, `ease-out`) so a sync never silently changes an
existing class. Game-only tokens below (`line-strong`, `accent-soft`, stage, success, danger,
secondary families, legacy `nx-*`) stay hand-written in `src/index.css`.

## Shape and motion scale

| Use | Class | Size |
| --- | --- | --- |
| Buttons, inputs, chips, icon tiles | `rounded-btn` | 12px |
| Cards, list rows, the board frame | `rounded-card` | 18px |
| Modals, sheets, overlays (`rounded-t-panel` for bottom sheets) | `rounded-panel` | 22px |
| Hero stage, big feature cards | `rounded-board` | 28px |
| Small badges and tags | `rounded-nx-sm` | 6px |
| Block cells, confetti, tiny bars (game-only) | `rounded-cell` | 4px |
| Pills, dots, toggles | `rounded-full` | |

Motion: every `transition-*` class uses `--nx-press` (180ms) and the NumanX curve (`--ease-nx`) unless it
says otherwise. Use `duration-(--nx-ui)` (280ms) for panels and tabs, `duration-(--nx-reveal)` (550ms)
for progress fills and layout moves, `duration-(--nx-mask)` (800ms) for slow ambient fades. In
`motion/react` import `NX_DURATION`, `NX_EASE` and `nxStagger` from `src/designTokens.ts`
(generated, like the CSS block). Gameplay effects (stamp, clear wave, confetti, combo shake) keep their
tuned durations but use `NX_EASE`. Use `cn` / `twMerge` from `src/ui/cn.ts`: plain tailwind-merge does not
know the token names. Tests reject Tailwind radius sizes (`rounded-xl` …), one-off radii and numeric
`duration-*` classes.

## Night UI (Settings > Display > Appearance)

Light, Night or Match system, free for everyone (`src/ui/appearance.ts`, saved as `nx_opt_appearance`).
Night sets `<html data-ui="night">` and swaps tokens only, the same way the design repo's themes work:

- Surfaces and text come from the design repo's **luxe** theme (generated `night:start` block): page
  `#12100d`, surface `#1d1a14`, soft `#1a1712`, line `#2b2721`, ink `#f3ede2`, muted `#b3aa9b`. The accent stays
  signboard yellow `#ffc414`.
- Game-only night values are hand-written next to it: secondary `-soft` / `-ink` pairs, success, danger,
  line-strong, accent-soft. Every text pair passes 4.5:1 (`design-night.test.ts` computes them).
- **Signboard scope:** inside `.nx-stage`, `.bg-accent`, a selected tab and `.nx-light-scope`, the light palette
  comes back, so text on yellow stays black and white cards on the stage stay white.
- Use `text-on-ink` (never `text-white`) on `bg-ink`, `bg-danger` and `bg-*-ink` fills, and `bg-scrim/40` behind
  dialogs. Tests reject `text-white` and `bg-ink/40`.
- Board: the default "NumanX colour" board shows as **Night board** (`themeForUi`). Other block themes stay as
  bought; light-board themes keep their light board (`nx-light-scope`). Block tiles keep ink-black outlines.
- The page background is dark at night whatever the theme's page colour; the theme still shows on the board.

## Signboard moments (src/ui/)

| Piece | Use it for | Rules |
| --- | --- | --- |
| `PosterScore` | Game over on a win: new best, stage cleared, puzzle solved, daily done | One per screen. White card, 2px ink edge, `shadow-sign`, number fills the card (`.nx-poster-number`) |
| `CountUp` | Scores and stats appearing: game over, Profile stats, the reward just claimed | Stats and rewards only, never prices or timers. Screen readers get the final number at once |
| `TabIndicator` | First child of every `.nx-tabbar` | The yellow pill slides between tabs (`--nx-ui`); a test checks every tab bar has one |
| `useFirstOpen` | Lists that stagger in (Game modes, Achievements) | First open per session only; `NX_DURATION.ui` + `nxStagger`, capped at 6 |
| `.nx-mark` | One key phrase, as a full-height rounded pill repeated on each wrapped line: the menu tagline (`.nx-mark-on-stage`, white on yellow), each How to play step | Two or three per screen at most |
| Poster callout (`poster: true`) | A full board clear, a new rank badge | Centred, big first line capped at `min(--text-poster, 11vw)` so it fits a 360px phone; in fast, held, out in 1.3s |

All of them respect Reduce motion, Battery saver and the system setting (`src/ui/motionPrefs.ts`).
Nothing new loops or pulses, and nothing runs while a piece is being dragged.

## Tokens

All colours, fonts and shadows are Tailwind theme tokens in `src/index.css`:

| Token | Value | Use |
| --- | --- | --- |
| `surface` | #ffffff | page, cards, board |
| `surface-soft` | #fafaf8 | empty cells, icon tiles, quiet panels |
| `ink` | #111111 | all text, primary buttons, selected states, block outlines |
| `ink-muted` | #5c5c5c | secondary text |
| `line` / `line-strong` | #ececea / #8c8c86 | hairlines / control borders |
| `accent` | #ffc414 | the hero stage, featured fills, rows about to clear. Never text on white |
| `accent-soft` | #fff8df | soft highlight fields |
| `success` / `danger` | #157a3f / #cc2f24 | status only, always with text or an icon |

### Secondary colours

Taken from the block palette so the screens match the board. Use the `-soft` tint as a
background with the matching `-ink` for the icon or text (every pair is at least 5.6:1).
They mark *kinds* of things; yellow still means "selected", "active" or "the hero".

| Family | Base / soft / ink | Means |
| --- | --- | --- |
| `sky` | #3b82f6 / #e8f0fe / #1d4ed8 | daily things, gems, games played, Ranks |
| `coral` | #ff5a4e / #ffece9 / #b42318 | bonus, combos, Challenge modes |
| `violet` | #8b5cf6 / #f1ecfe / #6d28d9 | Forge pass, level, Competitive modes, Themes |
| `mint` | #22c55e / #e6f7ec / #166534 | always-on, lines cleared, Casual modes, Missions, privacy |
| `tangerine` | #ff9f1c / #fff1dd / #9a4a06 | coins, gifts, Store, time played, gold blocks |

Also fixed: Achievements use `coral`, daily rewards and Events `sky`, the Inbox `tangerine`.
Special blocks on the board: bomb `coral-soft`, gold `tangerine-soft`, ×2 `violet-soft`, each with
its text badge. Power-ups, Game modes and Profile use the neutral `surface-soft` tile.

Selected tabs, chips and options everywhere use `.nx-tab` / yellow with an ink edge, including
the board-size picker.

The stage gradient is `--color-stage-from` / `--color-stage-to`. Canvas drawing (the share card)
reads the tokens with `getComputedStyle`.

Older names (`nx-cyan`, `nx-bg`, `nx-panel`, ...) still exist and resolve to these values.
Use the new names in new code. Never hard-code another colour in UI code.

Fonts: Archivo 700–900 for display (`font-display`), Inter 400–700 for everything else.
Both are self-hosted in `public/fonts/` (SIL OFL) because the game runs offline.

## Game screen

- Top bar (changed 10 Dec 2026, 1.3.0): no boxes around text or numbers. One row of plain icons
  (Pause and Mute on the left, Settings on the right, swapped for left-handed play; no frame, each
  with a 44 px touch area), with Best, the score and the rank as text in the exact centre. Under it,
  full width, the mode's details as text with thin bars that have no outline: the Campaign goal and
  moves, then the stage and the Power meter on one line; the Puzzle lab puzzle, moves and lines;
  the Blitz clock; Survival pressure; the Hardcore meter and drain level. The mode note (Zen, Daily,
  Weekly, rival, ×2) and the save tick are text with an icon under Settings. On phones the Power
  meter is part of the top bar; on desktop it stays in the left panel. Settings shows on every
  phone. Fits 360 × 640 without wrapping.
- Board: white with a 1px `line` border. Empty cells are `surface-soft` with a hairline.
- Blocks (default "NumanX colour" theme): six colours, each with a 2px ink outline: yellow,
  coral, blue, green with a thin ink grid (`.nx-block-grid`), violet with light stripes
  (`.nx-block-stripes-light`) and tangerine with thin ink lines the other way (`.nx-block-lines`).
  The patterns cover the pairs that look alike to colour-blind players (yellow/tangerine,
  blue/violet, coral/green). "NumanX mono" uses yellow, ink and white with grid and stripe patterns.
  No dot textures anywhere (decided 3 Dec 2026): the yellow stage is a plain gradient.
  Settings → Block patterns adds a pattern to every colour in every theme.
  Block depth (changed 7 Dec 2026, players found flat tiles too flat): every block, on the board, in
  the tray, while dragged and in Hold, carries `.nx-tile`: a mitred bevel frame (light top and left,
  dark bottom and right, drawn with borders), a glossy face inside it and a drop under the tile. The
  bevel is 7px on board cells (9px from 640px wide), 5px in the tray and 2px in Hold. The ink outline
  is the theme's 2px border only. Patterns stay visible through both layers. High contrast and Simple
  UI switch the depth off (flat tiles with the old ink ring). Still no glow. "Night board" is the same
  blocks on a dark board.
  Dark-board themes set `cellWell` so empty squares are dark too.
- Campaign obstacles (changed 10 Dec 2026, players found them flat): stone and ice carry the same
  `.nx-tile` bevel, gloss and drop as blocks, so they stand up off the board, but have their own
  colour and surface so neither looks like a piece. Stone (`.nx-stone`): a warm brown rock,
  `tangerine-ink` mixed half and half with `line-strong`, ink outline, a crack drawn on it (mirrored
  on every other square). Ice (`.nx-ice`): a pale blue crystal, `sky` 35% into `sky-soft`, `sky-ink`
  outline, two white frost streaks and a `sky-ink` snowflake. Both carry `.nx-light-scope`, so they
  look the same at night, and stay apart without colour (crack against snowflake). Ice that has been
  cleared once is broken (it counts for the goal and scored then) and stays as cracked ice
  (`.nx-ice-cracked`, value 96): paler, no frost, a `sky-ink` fracture instead of the snowflake; it
  clears like a block (it used to turn into a yellow block). When an obstacle breaks, six chips of
  stone or shards of ice fly off the square and fade (`.nx-shard`, 550 ms); not drawn with Reduce
  motion, battery saver or the system setting. The Campaign map's stage picture uses the same classes.
- Obstacles that feel good (changed 11 Dec 2026, 1.3.0). Stone now looks carved: a lighter
  chiselled face top left, darker grains and a shadowed lower edge, all mixed from tokens. Ice
  catches the light now and then (`.nx-sparkle`, one square at a time, off with Reduce motion,
  Battery saver and the system setting). Each type has its own sound (`AudioEngine.playObstacleBreak`:
  heavy crack for stone, glassy crack for ice, shatter for cracked ice going, splinters and coins for
  a crate, a snap for a vine, a fizzle for a defused bomb) and one short vibration that follows the
  Haptic intensity setting. "+120" (the points each obstacle scores, `OBSTACLE_POINTS`; 75 from a bomb
  piece, none from power-ups) rises from each broken square as plain outlined text (`.nx-pop
  .nx-callout`, 15px, kept inside the board; still with Reduce motion). Bigger breaks (changed 11
  Dec 2026, players still found a break flat): each broken square flashes in its own colour
  (`.nx-burst-flash`), sends out a shockwave ring (`.nx-burst-ring`), throws 10 chips that arc and
  fall (`.nx-shard-fall`) and 8 sparks (`.nx-burst-spark`); every break shakes the board, harder
  the more go at once, and 3 or more show "Smash ×N". A low hit plays under every break and two or
  more vibrate heavily. A bomb that bursts sends a red ring as wide as the 3x3 it turns to stone
  (`.nx-burst-blast`), a bigger shake and a double rumble. Bombs breathe (faster at 3 or fewer) and
  vines sway (`.nx-bomb-live`, `.nx-vine-live`). None of the motion runs with Reduce motion,
  Battery saver or the system setting. The goal line of a break-everything stage lists
  what is left by type as a small swatch of each and its number, no names ("▣ 3 · ▣ 4"; screen
  readers hear the names); with vines on the
  board a line under the bar says "Vines grow in N moves".
- New obstacles (11 Dec 2026), on the squares stone had, so boards keep their shape: crates from
  world 3 (`.nx-crate`, value 95: wood in the tangerine coin family, planks and a brace; one clear
  opens it and drops 10 coins), bombs from world 7 (`.nx-bomb`, values 101 to 109 = 100 + moves left:
  a dark charge with its number in white, red `.nx-bomb-hot` at 3 or fewer; each placed piece takes a
  move off, at 0 it bursts and the 8 squares around it turn to stone, never game over), vines from
  world 11 (`.nx-vine`, value 94: leafy green with a curl; after 3 moves in a row without clearing a
  vine one grows into an empty square next to it). A bomb or vine stage gets 2 or 3 more expected
  moves per bomb or vine (on 8x8) in its move limit and star bar. Each new type gets a one-time card
  the first time it is on the board (`ObstacleIntroModal`, "New: crates. Break them for coins. ...",
  keys `nx_seen_obstacle_crate|bomb|vine`).
- Dragging (changed 8 Dec 2026): the floating piece is drawn at the board's own square size and
  floats `dragLift` px (48, moved by Drag sensitivity) above the finger; the landing square comes
  from the same measured board, so the piece lands exactly under where it is drawn. The landing
  preview is the piece's own colour at 60% opacity (red tint if it does not fit). State fills
  (preview, no-fit, about-to-clear, hint) replace the white `.cell-well`, which would cover them.
- No full-screen tints during normal play. Survival mode keeps its red pressure cue.
- A row or column about to clear gets a 3px `accent` inset ring; hint cells pulse between
  ink and accent rings (static when motion is reduced).
- Overlays (pause, game over, how to play) sit on an `ink/40` scrim over the board.
- Fit: the board is a size container and takes `min(width, height left, 420px)`, so header, board,
  tools and tray fit every phone from 360×640 up without scrolling. Tray pieces scale to the tray height.

## Game feel (energy without neon)

- Placing: 180ms "stamp" (`.nx-stamp`: scale 1.16 → 0.94 → 1) and a light haptic.
- Clearing: yellow flash on the line, flat confetti (yellow squares with an ink outline and solid ink
  squares), score and callout text in Archivo 900 with no box around it (changed 11 Dec 2026),
  outlined in the page colour (`.nx-callout`) so it reads over any block; errors in red.
- Size matches the event: screen shake only for 2+ lines at once, and never with reduced motion or
  battery saver on. Errors are red text.

## Menu

One yellow stage per screen (`.nx-stage`), in the hero: title, one line of what the game is,
and a white floating card (`.nx-float`) with the board size and the single primary action.

## Rules

- Sentence case for headings, buttons and labels. No exclamation marks.
- One back button (chevron + "All …", plain, 44px) and one close button (plain X, 44px).
  Confirmations are in-app (never `window.confirm`): Cancel is secondary, the action is black
  (red only for erasing progress).
- Block patterns (Settings): `nx-cb-1..6` give every block colour its own pattern on top of any
  theme; `getBlockColor` adds the class.
- Exception: the tiny non-colour block badges (`BOMB`, `GOLD`, `NO FIT`) stay in capitals for
  legibility at 11px; tests check them.
- Game modes screen (7 Dec 2026): six modes in three colour groups of two, as compact tiles in a
  2-column grid (`MENU_MODE_GROUPS` in `GameModesSystem.tsx`): Relax (Classic, Zen) in fresh leaf
  green `#2e7d32`, Challenge (Blitz, Campaign) in cafe tangerine `#f2662f`, Daily and puzzles (Daily
  challenge, Puzzle lab) in clinic teal `#0b7a84`, all from the design repo's theme accents
  (`--color-grp-*`, lighter at night). A tile shows its group colour on the icon and as its offset
  shadow. The other seven modes stay in `ALL_MODES` (saves, leaderboard, Events) but are not listed.
  Tapping a tile starts the mode at once (board size: the last one picked on a detail screen, 8×8 at
  first; Campaign and Puzzle lab at the stage the game picks, see "Level picking"). The ⓘ button on a tile opens its detail
  screen, which has Play at the top. The daily, once played, opens its details instead.
- Campaign: 400 stages in 40 named worlds of 10 (`CAMPAIGN_WORLDS`; 200 in 20 before 1.3.0).
  Stage design 2 (changed 11 Dec 2026, players said each stage felt like a bigger copy of the last
  and too easy to cross; `CAMPAIGN_DESIGN`): every stage has its own obstacle shape from
  `CAMPAIGN_PATTERNS` (34 shapes such as hooks in the corners, an X, pillars, a pinwheel, a diamond,
  a cup, chevrons; turned or mirrored), never twice in a world nor twice in a row, and its own
  twist (`CAMPAIGN_TWISTS`): Cluttered (plain blocks on some squares at the start), Frozen (all
  ice), Crate hoard (all crates), Stone fort (all stone), Bomb rush (several bombs 2 moves apart),
  Overgrown (vines grow every 2 moves) or plain; at least two plain stages a world. World 1 teaches
  the goals in a fixed order; later worlds shuffle them. Goals, obstacles and the tightness of move
  limits rise over all 400 stages, and from world 2 every goal but lines in a row has a move limit.
  The top bar and the Campaign card name the twist (a plain stage shows the world), and as a stage
  with a twist starts its name and one sentence show over the board for about 2.6s
  (`.nx-stage-intro`, `data-stage-intro`). A game saved mid-stage under the old design starts that
  stage again; cleared stages and stars are kept. Stage 10 of each world is a
  boss (more obstacles, a move limit, double coins). Each stage has one goal: a score, a number of
  lines, lines in a row, or breaking every obstacle, and some have a move limit. Stars: 3 at or under
  `starMoves[0]` moves (measured per stage and board size by the test bot, `src/campaignStarTable.ts`),
  2 at or under `starMoves[1]`, else 1; the best is kept. The map shows a world
  at a time, each stage's goal tag or stars, and a small picture of the next stage's board; the
  next stage breathes (`.nx-stage-next`, off with reduced motion and battery saver). It is a progress
  view: the stage tiles cannot be tapped, the arrows only page through the worlds. The top bar shows
  the goal's progress and the moves left (red at 3 or fewer). Numbers are tuned with the greedy bot in
  `src/__tests__/campaignBot.ts`; `campaign.test.ts` checks every stage on all three board sizes.
- Puzzle lab: 100 puzzles in five tiers (`PUZZLE_TIERS` in `GameEngine.ts`): Starter 1-10, Tricky
  11-20 and Expert 21-30 are hand-made with names; Master 31-65 and Genius 66-100 come from
  `scripts/puzzles/generate.ts` (`npm run puzzles`, writes `src/puzzleData.ts`). They have no made-up
  names: the top bar says "Puzzle 41 of 100: Master". Their text says how many of the 6 orders of the
  pieces can win on this board size (Master: at least one fails; Genius: at most two work), counted
  by the solver. The detail screen is a progress view: the next puzzle, then each tier with its
  range, solved count and a thin bar. Nothing to pick. Every puzzle gives exactly 3 pieces; tests
  solve all 100 on all three board sizes and play every winning order through the real rules.
  Undo (free, one move back) sits beside "Only these 3 pieces", and "Undo last move" is the first
  button on the "Puzzle not solved" screen.
- Mode extras (1.3.0): Classic shows a "Milestone" callout every 500 points (`CLASSIC_MILESTONE`).
  Blitz adds 2 seconds for a 2-line clear and 3 for a cross (`BLITZ_DOUBLE_BONUS`,
  `BLITZ_CROSS_BONUS`); the clock turns red and ticks from 0:10. Zen shows "Time played" in place of
  the score, and a full board fades out and back (`.nx-zen-wipe`, off with Reduce motion). Daily:
  the detail screen shows "Your last 7 days" (today outlined), and the top bar shows "To beat" with
  yesterday's score, green once passed.
- Points (1.3.0): a tenth of the old values (`POINT_SCALE` = 10). One line 10, a clear board 200,
  badges from Silver 1,000 to Legend 50,000. Saved scores were divided by 10 once
  (`migratePointScale`).
- Popup colours (1.3.0): one colour per line, from the -ink tokens (`popupLineTone` in
  `src/game/popupTone.ts`), no box, page-colour outline (`.nx-callout`). Yellow only for "Board
  clear", with a dark outline (`.nx-callout-hero`). Obstacle points use the obstacle's colour
  (`obstacleTone`). A popup is held for most of its second (`POPUP_SECONDS`).
- Obstacles (1.3.0): natural objects on an empty square (`ObstacleObject`), so the shape alone
  says "not a block": a mossy boulder, a clear block of ice with a top and side face, a wooden crate
  with grain and iron corners, an iron bomb with a rope fuse and its count, a leafy vine with veins,
  curls and berries. Lit from the top left (gradients), a soft shadow under each, outlined in a
  darker shade of itself, not black. Fills from `--color-ob-*` (a plain `:root` block, as no class
  uses them). The fuse spark flickers and a hot bomb's glow pulses, off with Reduce motion.
- Game modes screen (1.3.0): full screen (`data-modes-screen`, z-40 under the bottom bar at z-50),
  back arrow and an h1. Content scrolls inside and keeps room at the bottom for the bar.
- Campaign map (1.3.0, `src/game/CampaignMap.tsx`): its own screen, opened from the Campaign tile.
  Header: back arrow, "Campaign", star total, ‹ › world arrows (swipe works too), world N of 40 and
  name, a progress bar, and the world's twists with their object pictures. Below, a winding road on
  the world's band colour (`--color-world-1..8`, light in `:root`, night in `html[data-ui="night"]`
  so the night token test still reads its own block). Nodes: cleared ink with stars, next yellow
  (the one hero), locked surface with a lock; bosses 68 px with a crown. A fixed play bar above the
  bottom bar says the next goal. Tapping a node opens its card; a cleared stage offers "Play again",
  which sets `nx_campaign_replay` once and starts that stage with a "Replay: stage N" intro. The
  world arrows hover in surface-soft, not yellow. The scroll area is focusable for keyboards.
- In-game tools (1.3.0 clean-up, `src/game/ToolButton.tsx`): no boxes. Hold, power-ups, Hint or
  Purge and the Puzzle lab Undo are an icon with its name under it (13px) and the count beside the
  icon; 52px touch targets. Only the tool in use gets the yellow disc; a tool that can't be used is
  greyed. Pieces carry no labels: no Rare / Epic tags, no "No fit" caption (the piece is dimmed and
  its name says so to screen readers), and a bomb, gold or ×2 piece shows its mark inside the
  square. The line above the tray no longer shows the piece count or "% full"; it only speaks
  while dragging or when a hint is shown. The tray is a hairline above the pieces, not a box.
  On wide screens the side panels follow: plain sections with a small heading and a hairline
  between them (no cards), the same Hold and tool buttons, and no "Board space" box.
- Icon colours (colour pass, `src/game/toolTone.ts`): every in-game icon and its name has its own
  -ink colour, readable by day and at night. Top bar: Pause sky, Sound violet (red when muted),
  Settings tangerine. Tools: Hold sky, Hammer coral, Undo violet, Shuffle mint, Hint tangerine,
  Purge red; other power-ups follow the same five. On the yellow disc (the tool in use) the icon is
  ink; a tool that can't be used is grey. Goal-line icons too: target coral, timer sky, puzzle
  violet, trophy tangerine, power tangerine (coral when full). The hint line is tangerine, "lines
  ready to clear" mint, "+N points if placed here" sky.
- Board position (phones): spare height goes mostly above the board (4 parts above, 1 below),
  so the board sits just above the tools and pieces and drags are shorter. One-hand mode puts all
  of it above. Wide screens keep the board centred.
- Tray pieces: squares up to 32px (24px for 5-long pieces, 18px for bigger), capped by the tray
  height (`clamp(92px, 15dvh, 150px)`) and by a third of the tray width. The tray sits 28px above
  the bottom edge.
- Campaign map, richer (after 1.3.0): each land has a big landmark left of the road between stops
  2 and 3 (cottage, lighthouse, mountains, snowy peaks, pyramid, volcano, floating island). The
  ground has soft lighter and darker patches, a faint speckle and a worn verge along the road;
  scenery is denser and keeps clear of the landmark. Stops are raised buttons (5px lower edge,
  soft ground shadow) and always show their number; a locked stop adds a small lock badge. A
  "you are here" pin bobs beside the next stop, tilted towards it (still with reduce motion).
- 3D landmarks: each land's landmark is a small 3D diorama rendered in Blender
  (`scripts/blender/landmarks.py`, then `scripts/blender/to-webp.py`), shown at 136px from
  `public/3d/landmark-<land>.webp` (384px, 10-19 KB each, transparent with a soft shadow). Simple
  rounded shapes, one sun from the top left, the game's palette. If a picture can't load, the flat
  SVG drawing shows instead. To change one: edit the script, run
  `blender -b -P scripts/blender/landmarks.py -- <land>` and `python3 scripts/blender/to-webp.py`.
- 3D obstacles: stone, ice, cracked ice, crate, bomb (and a red-hot bomb for the last 3 moves) and
  vine are Blender renders too (`scripts/blender/obstacles.py`, 192px webp, 4-11 KB), drawn inside
  the same 100 x 100 SVG as before, so every place that shows an obstacle (board, goal line, map,
  stage preview, new-type card) gets them. The bomb's count, its fuse spark and the hot glow stay
  live SVG on top, lined up with the fuse tip and body centre the script prints. Light from the top
  left and more overhead than on the map, so shadows stay inside the square; only the vine is
  mirrored on alternate squares. The flat drawings remain as the fallback.
- 3D trophy and stars (`scripts/blender/trophy.py`): every win screen (stage cleared, puzzle
  solved, new best, daily done) opens with a gold trophy (112px, 80px on short screens) that
  springs in above the title. Campaign stars are 3D: gold when earned, stone grey when not, the
  middle one larger. No ground shadow on the trophy, so it sits cleanly on day and night cards.
  The stars keep their "N of 3 stars" label; a picture that can't load falls back (no trophy, flat stars).
- Map scenery in 3D (1.4.0, `scripts/blender/props.py`): trees, bushes, snowy pines, palms,
  cactuses, rocks, crystals, reeds, flowers and dead trees beside the road are small Blender
  renders (128px, shown 1.4 times the old drawing's size, the far ones drawn first). Ground marks
  (waves, tufts, dunes, lava pools, drifts, lilies, sparks) stay flat. A stone castle tower with a
  red roof and a yellow flag stands beside every world's boss stage, across from the road. Three
  clouds per world drift across the map with `transform` only (70 to 120 s each) and stand still
  with reduced motion or battery saver. Picture edges fade to clear (`to-webp.py`), so no shadow
  ends in a hard line. Each prop falls back to its flat drawing if its picture can't load.
- A balloon the dragged piece would pop (a piece square right beside it) swells and wobbles with
  a violet inset ring (`.nx-balloon-soon`); with reduced motion only the ring shows.
- Pictures load ahead (`src/ui/preload.ts`): a Campaign stage starts loading its obstacles' 3D
  pictures, what they can turn into, and the win screen's trophy and stars; the map loads the
  worlds on either side. The map's "Next" goal wraps to two lines instead of being cut short.
- Balloon and steel (1.4.0, `scripts/blender/obstacles.py`): a glossy pink balloon on a string,
  tied to a small weight, floats gently on its square (`.nx-balloon-live`, off with reduced motion
  and battery saver). Steel is a bolted metal block with three green lamps on its front: one lamp
  goes dark and a dent appears with each clear (whole, dented, cracked). Balloon breaks use violet
  (`nx-burst-balloon`, `nx-shard-balloon`); steel uses grey line colours. Tokens
  `--color-ob-balloon`, `--color-ob-balloon-dark` and `--color-ob-lamp` are for the flat fallback.
- Star chest (1.5.0, `src/game/WorldChest.tsx`, `scripts/blender/props.py`): a wooden 3D chest
  with gold bands stands at the end of each world's road (76px), with a pill under it: "14/20 ★"
  on the surface, then "Open" in yellow when it can be opened (yellow is for this hero moment
  only), then "Opened" under the open chest full of coins. A ready chest rocks every 2.6 s and
  glows yellow on the ground (`.nx-chest-ready`, `.nx-chest-glow`); opening it pops the picture with
  a yellow burst (`.nx-chest-pop`, `.nx-chest-burst`). All of it is still with reduced motion or
  battery saver. Its card is a bottom sheet like the stage card: a 112px chest, "Inside: 320 coins
  and 1 Line blaster.", a star bar, and a yellow **Open chest** button with an ink border.
- World cleared (1.5.0, `src/game/WorldCleared.tsx`): after a boss win, a band between hairlines
  under the stars, no box: the next land's 64px landmark (48px on short screens) rises in once
  (`.nx-world-next`, 0.5 s after 0.35 s, still with reduced motion), "Now open, world 7" in muted
  13px, the world name in 18px display, and "New there: bombs" with the obstacle. A second row with
  the chest picture says how the world's star chest stands; it hides on screens under 700px tall.
- Hourglass, dynamite, lock and key (`scripts/blender/obstacles.py`): a wooden hourglass with glass
  bulbs and sand; a bundle of red dynamite sticks tied with grey bands and a lit fuse; a gold padlock;
  a gold key standing on a small grey base. Popups: hourglass "+3 moves" in sky ink, dynamite in
  coral ink (with bombs), lock and key in tangerine ink. Their flat fallbacks use only `ob-*` tokens.
  On the board they are campaign cells like the others, so theme textures never cover them. The
  goal line under the score wraps with a gap between kinds and no dot separators, so a wrapped line
  never starts with a dot. How to play shows all ten obstacles in a 5 by 2 grid, each labelled
  "World" over its number in 13px.
- Gold chest (`prop-chest-gold`): the same chest in polished gold with dark bands and a red gem in
  front; open, it holds more gems. On the map it stands beside the star chest (70px), on the open
  side of the road's end, with the same pill. The card lists both chests as rows (88px picture,
  72px on short screens), each with a star bar and a 44px yellow **Open** button at its end.
- Map move-on after a boss: a 9px yellow line (the hero colour, for this one moment) draws from
  the boss to the chests over 1.1 s (`.nx-road-draw`, `pathLength` 1 and `stroke-dashoffset`, in a
  pixel-space SVG so it isn't stretched); at 2.3 s the new world slides in from 40px right
  (`.nx-world-enter`, 0.5 s) and the pin drops 140px with two small bounces (`.nx-pin-drop`, 0.9 s).
  All `transform`, `opacity` or dash offset; none of it with reduced motion or battery saver.
- The next stage's pulse is a 6px yellow ring (`.nx-stage-next::after`) that breathes with
  opacity and scale only; looping animations never animate `box-shadow`, filters or layout.
- Chest opening: a coin pill (Coins icon in tangerine ink, 14px bold, line border) sits by the
  card's close button. On open, 18 confetti bits in the token colours (accent, coral, mint, sky,
  violet, tangerine; `rounded-cell`) fly out of the chest over 1.3 s, and 10 coins (16px, accent
  with an ink edge) arc into the pill over 0.75 s each, 70 ms apart (`.nx-coin-fly`, `transform`
  and `opacity` only); the pill counts up with `CountUp` (1.1 s). Fixed positions, no randomness.
  Reduced motion and battery saver hide the coins and confetti.
- Home chest hint (1.5.0): under the Campaign card, a 48px-tall row on `bg-accent-soft` with an ink
  border (a ready reward is a hero moment): a 40px rocking chest, "Star chest ready in world 1" in
  semibold with "and 5 more" muted, and "Open ›" at the end. Only there while a chest is ready.
- Obstacle guide (`src/game/ObstacleGuide.tsx`): a bottom sheet from the map's "Obstacles" button
  (book icon, 14px semibold, 44px tall, next to the title; below 420px wide the star total drops
  its "/ 1200" so the header stays on one line). Seven rows split by `line` dividers: a 96px picture
  column (the 48px 3D object, then a small arrow and what it turns into), the name in 16px display
  extrabold, "World N" or "Opens in world N" in 13px muted, and how it breaks in 14px ink. The list
  scrolls inside the sheet and can take keyboard focus. How to play's Campaign step shows the seven
  pictures in a 4 by 2 grid with "World N" under each.
- Score count-up (1.3.0, `AnimatedCounter`): the score counts up to its new value with ease-out
  cubic, like the design system's `.count`, over 450 ms to 1.1 s (longer for a bigger gain), in
  the colour of the gain (`gainTone`: under 10 sky, under 30 mint, under 80 violet, then coral),
  then lands back in ink. A "+48" popup counts from 0 in the same colour. Once this game beats the
  best, the Best line reads "New best" in tangerine and counts with the score. The score is no
  longer remounted on each change, and the combo pill over it is gone (the popup says Combo ×N).
- Map scenery (1.3.0, `src/game/MapScenery.tsx`): each world belongs to a land (grass, water,
  rock, snow, sand, fire, sky) that picks its ground (`--color-world-N`) and what stands beside the
  road: trees, bushes and flowers; reeds, waves and lilies; rocks, crystals and bare trees; snowy
  pines and drifts; cactuses, dunes and palms; lava pools and sparks. Placed from a fixed seed per
  world, away from the road. The road is a dirt track (`--color-map-road`, edges
  `--color-map-road-edge`, night values in `html[data-ui="night"]`) with a dashed centre ahead and
  a solid ink centre up to the next stop. Scenery is hidden from screen readers.
- Announcer: 40 lines (`VOICE_LINES` in `src/voiceClips.ts`, list in `docs/VOICE-LINES.md`). A line
  said right after another waits for it (`audio.announceNext`).
- Level picking (Plan A, 10 Dec 2026, `src/levelPicker.ts`): the game picks the stage and the
  puzzle; there is no picker. Next is the first stage or puzzle not cleared. 3 losses in a row on a
  stage build its easier version (`EASIER_MOVE_FACTOR` 1.2× moves, `EASIER_OBSTACLE_FACTOR` 0.67×
  obstacles, same star bar), shown as "Easier version" in the top bar, the map and the home card. 2
  failed tries on a puzzle mark where the first piece of a real solution goes (yellow squares, the
  piece ringed, "Hint: piece N goes on the marked squares") until it is placed. A loss counts when
  the player leaves the end screen without winning; a Continue is not a loss; a clear resets it.
  When every stage is cleared, the game picks the stages with the fewest stars, starting after the
  last one played; Puzzle lab plays the puzzles again in order. A saved Campaign game stores its
  stage and resumes it (older saves keep the stored stage). The end screen offers Next stage (or
  Next puzzle) and Try again (outlined when Next is there), plus Share and Main menu.
- Raised cards: `.nx-raise` gives home cards the NumanX ink offset shadow (3px down-right, pressed
  in on tap). At night the edge is `line-strong` and the shadow a warm grey side.
- Flat UI otherwise (blocks are the exception, see Block depth above). Only floating things get
  `shadow-float`. No glows, gradients (except the stage and the block shine),
  particles, blurred blobs or pulsing.
- Motion: 150ms hover and focus transitions; gameplay feedback (placing, clearing, combos) may
  animate transform and opacity only. Respect reduced motion and the in-game battery saver.
- Purchasable themes in `ThemesSystem.tsx` (`ALL_THEMES`) keep their own block colours: they are
  game content the player chooses. The UI around them stays NumanX.
