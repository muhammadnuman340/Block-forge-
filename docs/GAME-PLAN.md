# Block Forge: game energy and phone audit, and plan

Audit date: 28 Nov 2026. Measured in Chromium with Playwright at phone sizes (360×640, 360×780,
390×844, 412×915), axe-core 4.10 (WCAG 2.2 AA), and a production build.

## What the research says

Short version of what makes phone block puzzles feel good (sources at the end):

- The reward is the **clear**: multi-line clears and back-to-back combos are the payoff players plan for.
- Feedback must be **instant** (about 50–100 ms) and **short**. Delay feels like lag; long effects get in the way.
- Effects must match the size of the event. A single line gets a small pop; a triple or a full-board clear
  gets the big moment. Constant shaking and particles hide what matters.
- Sound, haptics and visuals should fire together.
- On phones, a dragged piece must sit **above the finger** so the thumb doesn't hide it.
- Accessibility basics: no information by colour alone, high contrast, readable default text size,
  an option to turn off shake and flashing.

## Audit findings

| # | Area | Finding | Severity |
| --- | --- | --- | --- |
| 1 | Fit | On a 360×640 phone the piece tray is off-screen (bottom at 725 px of 640) and the screen can't scroll. The game is unplayable there. | Critical |
| 2 | Fit | The board is sized by width only. Header and "Forge overdrive" bar push it down to 224–289 px from the top on every phone. | High |
| 3 | Energy | Line-clear particles are white on a white board (invisible). The clear flash still uses the old neon cyan glow. Floating score text inherits grey. The restyle removed most of the excitement. | High |
| 4 | Onboarding | No tutorial or "how to play". A new player meets 13 modes, power-ups, Hold and Overdrive with no explanation. | High |
| 5 | Accessibility | Board cells use `role="gridcell"` without rows (64 critical axe violations); screen readers can't navigate the board. | High |
| 6 | Typography | Almost all text on the game screen is 11 px; the menu has 28 text nodes at 11 px. NumanX minimum is 13 px. | Medium |
| 7 | Touch | Menu carousel dots are 8×6 px; "Open vault" link is 17 px tall (minimum 24 px, aim for 44 px). | Medium |
| 8 | Game design | 17 mode entries, 17 power-ups, Overdrive, Hold, Magnetic Snap, ranks, pass, quests, shop. A lot of systems for a casual phone puzzle; names like "Forge overdrive" and "Tactical armory" don't say what they do. | Medium |
| 9 | Performance | 227 KB gzipped JS in total (React 67, motion 41). Fine for a game; no action needed now. | Low |
| 10 | What's good | Drag already lifts the piece 40 px above the finger; vibration exists (light/medium/heavy); reduced-motion and battery-saver settings exist; colour-blind patterns on the default blocks. | n/a |

## Plan

### Phase 1: done (see the status at the end of this list)

1. **Fit every phone.** Size the board by the space left after the header and tray, not only by width,
   so header, board, tools and tray always fit from 360×640 up. Tighten the header.
2. **Bring the energy back, in NumanX style** (flat, ink and yellow, no glow):
   - Placing a piece: a quick "stamp" (pieces land with a small squash), light haptic.
   - Clearing: the line flashes yellow and cells pop out in a fast wave; flat yellow and ink square confetti.
   - Score: "+120" chip flies up from the cleared line (Archivo 900, yellow with an ink outline).
   - Combos and multi-clears: escalating callouts ("Double", "Triple", "Combo ×3", "Board clear")
     that scale with the event, plus stronger haptics. Small shake only on big moments, never with
     reduced motion or battery saver on.
3. **First-run "How to play"**: three short cards (drag a piece onto the board; fill a row or column
   to clear it and score; the game ends when no piece fits). Shown once, reopenable from the pause menu.
4. **Accessibility**: proper `grid > row > gridcell` structure for the board; game-screen text at least
   12–13 px; carousel dots and small links get 24 px+ hit areas.

**Phase 1 status (re-measured after the change):** every phone size fits (360×640: board 278 px, tray
bottom at 619 of 640); axe-core reports 0 violations on menu and game (was 65 critical, 7 serious);
no text below 12 px on the game screen; clear effects, stamp and callout chips restored; first-run
How to play added (untimed modes; reopen from Pause).

### Phase 2: needs your decisions

- **Simplify modes**: lead with 3 (Classic, Daily challenge, Adventure/Campaign) and put the rest under
  "More modes". Rename jargon to plain words (for example "Forge overdrive" → "Power meter",
  "Tactical armory" → "Power-ups").
- **Economy and shop**: the store shows real-money prices ($2.99, $9.99). Decide whether the game has
  in-app purchases; if not, remove the prices.
- **Default player name** "Viper_X" → let the player choose, or "Player".
- **Sound pass**: one consistent sound set matching the calmer look; escalating pitch for combos.
- **iOS haptics**: `navigator.vibrate` doesn't work on iOS; use the Capacitor Haptics plugin.
- **Real-device test** on a low-end Android for frame rate while dragging.

**Phase 2 status (decided 28 Nov 2026, done):**

- Modes: "Start here" shows Classic, Daily and Campaign; the other 10 sit under "More modes". All mode IDs unchanged.
- Plain names: Power meter, Power-ups, Hold, Hint, Board space, This game, Keyboard, Tips.
- Shop: real-money items hidden behind `REAL_MONEY_STORE_ENABLED = false` in `src/PremiumShop.tsx`
  (decision: add in-app purchases and ads when publishing, not now). Flip it once Google Play billing is
  connected. Note: README, the store and tests currently promise "ad-free"; change those when ads arrive.
- Player name: default "Player", editable in Profile and Settings (`src/playerName.ts`).
- Haptics: `@capacitor/haptics` on native (Android now; iPhone once an iOS project is added with
  `npx cap add ios` on a Mac), `navigator.vibrate` on the web.
- Combo sound climbs a G major pentatonic scale, capped at two octaves (was unbounded, shrill by combo 20).
- Other screens: modal titles in sentence case; mode cards flat with honest descriptions; profile shows
  only real numbers from a new on-device stats store (`src/lifetimeStats.ts`), no invented rank, badges
  or counts; events show readable badges and no invented player counts; emoji in the store replaced
  with icons.

**Still open (found during Phase 2):** Settings shows "Account status: logged in / verified" and
"Cloud auto-sync" although the game is offline-only; the leaderboard, tournaments and events use
simulated players and progress ("daily global leaderboards active"); the profile's friend code is a
fixed demo value. Decide whether to label these as simulated or remove them before publishing.

### Phase 3: done (28 Nov 2026)

- Honesty: Ranks, Tournaments, Events and Friends show an "Offline practice" notice; no more "global",
  "online" or invented player counts. Settings has no fake login, cloud sync or dead buttons: it says
  progress is saved on this device, and offers a real backup file and a real reset (with confirmation).
- Game over: count-up score, "New best" moment on the yellow stage, three short stats, one big
  "Play again" (it was black text on black), "Share score".
- Share card: 1200×630 PNG in the NumanX link-preview style. Native apps use the system share sheet
  (`@capacitor/share` + `@capacitor/filesystem`); browsers use Web Share or download. The same helper
  makes the Settings backup work inside the app.
- Daily streak: real 48-hour streak rule (it never reset before), rewards that match their labels
  (several gave 1 gem while promising chests or shards), a clear screen with today's reward, Claim,
  a 7-day strip and "How streaks work". The menu card and header show the real streak (the menu read
  the wrong storage key and always said "Ready").
- Campaign map: 50 stages, 10 per page: cleared, selected, next, locked, with the real target score.
  Replaces buttons that let you jump to unreached stages.
- Also fixed: menu level badge defaulted to 12, leaderboard podium covered the tabs.

### Phase 4: done (28 Nov 2026), publishing prep

- App icon and splash in NumanX style (ink tile, yellow L-piece, white next block) at the correct size
  for every Android density, plus web icons; adaptive icon background is NumanX ink.
- Privacy policy (`public/privacy.html`), accurate to the code: no accounts, no network calls, no ads,
  analytics or tracking; linked from Settings and cached for offline use.
- Dead controls removed or wired: support links (privacy policy, contact NumanX Studio), notification
  switches removed (the game sends none), event status labels are no longer buttons, fake friend code
  replaced by "Share your best score".
- Text: 11 px labels raised to 13 px across secondary screens (only in-cell block badges stay small);
  on-screen exclamation marks removed (spoken announcer lines keep their intonation).
- Tests: 5 behaviour tests (streak rule, lifetime stats, player name, campaign targets match the engine,
  store switch) - 81 in total.
- Store assets in `store-assets/`: 1024×500 feature graphic and five 1080×1920 screenshots.
- Small phones: menu header and hero chips no longer wrap or clip at 360 px.

**Still for you:** test on a real phone (vibration, share sheet, backup, smoothness), build a signed
release (AAB), host the privacy policy at a public URL, and pull this version into AI Studio before
editing there.

### Fairness and records (28 Nov 2026)

- Best scores are kept per mode (`nx_best_<mode>_<size>`). Before, every mode shared one record per
  board size, so a no-fail Zen run or a ×2 Hardcore game set the "best" that Classic and Blitz were
  measured against. The old record moves to Endless once; the overall best per board stays for the
  profile.
- Fair deals: in normal play a new tray always has at least one piece that fits while the board has
  room. A simulation of 400 games with the real engine found 10 games (2.5%) ending on such a deal;
  now 0. Seeded runs are unchanged.
- Profile → Matches shows the last 20 real games (it showed five invented ones).

- Gentle start: a new player's first 3 games in Classic, Endless and Zen open with 4 trays of simpler
  pieces (up to 4 blocks, at most 3×3), then the normal mix. Not in timed, competitive or seeded modes.
  In simulation a simple bot lasts about 19% longer (25 moves vs 21 on average).

### Alignment and visual pass (28 Nov 2026)

- One tab and filter style on every screen (Store, Themes, Ranks, Missions, Profile, Achievements, Events,
  Settings): selected is yellow with an ink edge, the same as an active tool in the game. The active tab
  scrolls into view and a fade at the edge shows there are more.
- Settings: sentence-case titles and headings, visible switches (off is grey, on is yellow), visible
  slider tracks and selected options (several choices showed no selection at all), small controls on the
  same row as their label, "Done" instead of "Save & Return", and the "Low battery" tip only appears when
  the device really reports a low, unplugged battery (it showed all the time).
- Mode details show your real best for that mode and board, and your recent games; the invented best score
  and "68% win rate" are gone. Plain section names and one black Play button.
- Duplicate titles removed (Missions, Events, Store themes); Achievements header no longer clips; Ranks
  podium names fit and the steps are coloured; tray badges read "Rare" and "No fit" inside the slot.
- Menu: the splash is removed after it fades (it stayed hidden on top, with old "Neon Glass" text) and
  uses the app icon; content and nav respect the phone's safe area.

Checked at 390×844, 360×640 and 1280×800: no sideways scroll or clipped text, axe-core clean on menu, game,
modes, store, profile, events and all five settings tabs; 86 tests pass.

### Real content, settings, privacy and colour (28 Nov 2026)

- Settings: 9 rows that saved a value nothing used are gone (theme mode, brightness, FPS target,
  animation level, swipe tolerance, hold-to-place time, hearing cue sync, difficulty assist, tutorial
  reminders). Made real: drag response (Smooth / Fast / Instant), continue on launch, hint when stuck
  (after 15 s idle, Classic/Endless/Zen, off by default), left-handed now also swaps the tool row,
  full screen only where the browser supports it. Settings search now filters every tab.
- Daily missions track real play (`src/dailyMissions.ts`): lines, games, power-ups and best combo are
  counted when a game ends and reset at midnight UTC; streak counts days with all 3 claimed. They
  used to start at 14/20 with a 4-day streak and "Skip" added free progress.
- Achievements measure real stats (best score, combo, lines, longest game, campaign, level, themes);
  ones the game cannot measure (friends, events, DNA, midnight) are removed. Nothing is pre-unlocked.
- Forge pass shows your real tier from XP (it said tier 42) and says exactly what it adds.
- Events are the real timed modes: Daily challenge, Weekly tournament (1 ticket) and Token hunt,
  with UTC timers. The invented festivals and community goals are gone.
- Inbox: a real 250-coin welcome gift and a privacy note; the fake "event ended" message is gone.
- Privacy: policy updated (missions, achievements, recent games, battery level read locally only),
  linked from the menu footer, the inbox and Settings; Play Console answers in
  `store-assets/data-safety.md`.
- Colour: five secondary colours from the block palette (sky, coral, violet, mint, tangerine) for
  categories, rewards and stats; yellow still means selected or active. See DESIGN.md.

### Store, events, game over and audio audit (29 Nov 2026)

- **Event tokens are spendable.** New *Token shop* tab in the Store (`src/storeCatalog.ts`):
  tournament ticket 30, 3 hammers 40, 3 shuffles 40, 250 coins 50, phoenix save 100. Token hunt
  pays 5 tokens per marked square cleared (the screens said "per zone"), at most 50 a game, so
  each item is one or two good games. Game over in Token hunt shows the tokens earned.
- **Store:** *Today* has a free box (150 coins + 1 hammer) and a deal of the day (one power-up
  pack at exactly half price), each once per UTC day with a real countdown (the timer was a
  fixed "11h 42m 09s"). Themes come straight from the Themes screen, same names and prices
  (the store had different names and up to 10× the price). Removed: Gold Rush skin and the
  vault items (took coins, gave nothing), wishlist, Restore purchases, and the hidden mock
  real-money screens (VIP club, season pass, coin packs). Power-up names now say what they do.
- **Tournaments:** real time to the Monday 00:00 UTC reset, your real best and tickets. Removed
  an invented standing (#42,105), "Top 12%", "Gold III", rival names (one was a real esports
  player's handle) and payouts that were never paid. The weekly seed now really changes at
  Monday 00:00 UTC (it rolled over on Sunday, local time).
- **Removed:** Friends (invented friends "In match", fake account linking) and Lucky spin
  (no way to open it).
- **Modes:** rules and features rewritten from the engine; removed static "Ends in" timers,
  fake modifiers and audience chips, and a tip about a "next queue" the game does not have. **"Needs level 20" was never real**: no mode was ever
  locked, so the badge could not appear; the dead lock code is gone. Daily and weekly show a
  real "New pieces in" countdown.
- **Menu:** Featured cards point at real things (they advertised a "Weekend Boss" event and
  "Rival Clash"). "Open vault" is "Power-ups". The bottom nav says Store.
- **Bugs fixed:** Blitz and the weekly tournament ended on the first frame (the clock started at
  0:00). The menu checked for a saved Endless game with a function that deletes it, so
  *Resume game* and *Continue on launch* always started a new game. Special + rare tray pieces
  showed two badges on top of each other.
- **Game over** (checked in the 12 modes that can end, Zen cannot, at 390×844 and 360×640, axe clean; compact on short screens): "Time's up" for timed
  modes, time played instead of time left, no Continue in Hardcore or after time runs out, tips
  only suggest Hold where it exists, no "New best" banner on a failed puzzle or stage, the
  daily shows when the next one starts. Continue is a secondary button (was green).
- **Audio:** every setting measured with an analyser on the game's output in Chromium.
  Kept (measurable change): bass boost (+5.6 dB bass), night mode EQ (−15 dB treble),
  lower bass (−9 dB, now restored at start-up and overrides bass boost), spatial sound (now a
  real slow left-right sweep; it only moved during danger music), streamer safe (−6 dB music,
  no voice), calm music, faster music, music style, ambience, low distraction, soft sensory,
  music follows the game. Removed (no measurable change): mono audio (listed twice),
  headphone enhancement, low battery audio, shuffle soundtrack, reduce intense frequencies.
  Music style lists the 6 styles that sound different (3 were identical).
- **Docs:** `docs/RELEASE.md` has the signed AAB steps for Android Studio, privacy-policy
  hosting options, the real-phone checklist and the ads / purchases checklist.
- Tests: 97 pass (phase12 covers token buys, daily limits, theme prices, the weekly seed,
  saved-game peeking, removed audio settings and the timed-mode clock).

**Still for you:** pick where to host the privacy policy (see `docs/RELEASE.md`), build the AAB
in Android Studio, run the phone checklist. Backup has no restore yet: decide before 1.0.

### Quality pass: content, mechanics, colour and screens (29 Nov – 3 Dec 2026)

#### Playable content per mode (counted from the code)

| Mode | What makes one game different from the next | Distinct levels / layouts | Can be beaten | Best score saved |
| --- | --- | --- | --- | --- |
| Classic | Random pieces (gentle start for the first 3 games) | Endless, 1 board per size (6, 8, 10) | No, ends when no piece fits | Yes, per board size |
| Endless | Random standard pieces only | Endless | No | Yes, per board size |
| Zen | Random standard pieces; board empties when stuck | Endless, no game over | No | Yes, per board size |
| Blitz | Random pieces, 3-minute clock | Endless within 3 minutes | No, ends at 0:00 or no fit | Yes, per board size |
| Survival | Random pieces, rising pressure, virus blocks | Endless | No, ends at 100% pressure or no fit | Yes, per board size |
| Campaign | Fixed stage layouts of ice and stone, rising target | **50 stages** (one formula: target 800 + 450 per stage); 200 stages in 20 worlds since Campaign 2.0 (see DESIGN.md) | Yes, each stage (bot clears stage 1, 25 and 50 on 8×8) | Yes (mode `level`), per board size |
| Ghost rival | Random pieces; a formula rival (points per second and per move) | Endless | You can pass the rival; game ends on no fit | Yes, per board size |
| Token hunt | Random pieces; 4 marked squares that move after each clear | Endless | No | Yes, per board size |
| Weekly tournament | One seed per week (Monday 00:00 UTC), 3-minute clock | **1 seeded game per week** | No | Yes, per board size |
| Daily challenge | One seed per UTC day, one try | **1 seeded game per day** | No | Yes, per board size |
| Puzzle lab | Hand-made board + 3 fixed pieces | **30 puzzles** in 3 tiers (Starter, Tricky, Expert; was 10 until 10 Dec 2026), each on every board size | Yes, each puzzle (test solves all 90 board layouts) | Score saved (Ranks), solved puzzles saved |
| DNA lab | Random pieces + 1 of **3 rule changes** | Endless | No | Yes, one best per board size for all 3 rules |
| Hardcore | Random pieces, ×2 points, draining meter | Endless | No, ends on no fit or empty meter | Yes, per board size |

After the last stage or puzzle the game says it was the last one; every cleared stage and solved
puzzle can be replayed from its map or picker (no coins the second time).

#### What changed

- **Puzzle lab:** the layout only depended on `stage % 3`, so 3 puzzles repeated. Now 10 hand-made
  puzzles (Three rows, Square and bar, Three columns, Patch the gap, Cross, Corner, Five rows,
  Five columns, Mirror, Triple cross); several need the right order. `phase13` solves every
  puzzle on 6×6, 8×8 and 10×10 and checks no line starts full. The picker unlocks them in order
  (it offered 1–5 only, all open). XP is paid only on the first solve (it paid every replay).
  Power-ups and hints are off in Puzzle lab (Shuffle dealt random pieces into a fixed puzzle).
- **Daily and weekly:** the deal depended on the board and momentum, so after the first tray two
  players got different pieces. Seeded deals now ignore both: the same pieces in the same order
  for everyone (verified in the browser: the score shown equals the engine's score for the same
  moves). The daily try starts with the first move; leaving or restarting no longer gives a second
  try (Pause has no Restart in the daily, and Quit says the try is used).
- **Campaign:** a stronger bot clears stage 1, 25 and 50 on 8×8 (10/10 each), and on 6×6 and
  10×10 sometimes. Map shows the first-clear coins; texts say ice needs two clears. "Play again"
  replays the same stage, "Play next stage" goes to stage + 1 (both jumped to your furthest stage).
- **Mode screens** rewritten from the engine: Hardcore's draining meter (it ends the game) and
  ×2, Survival's 100% game over, virus blocks above 40%, Purge −50% for 100 points, Zen's
  fade every 15 s, coins at the end (1 per 10 points + 10, Blitz and weekly + 15), Campaign
  coins. Invented play times ("10m" for a 3-minute run) removed. DNA "Explosive combos" now
  removes blocks next to the cleared line (it removed the top-left blocks); "Volatile gravity"
  is called "Falling blocks".
- **Fair deals:** the simulation now runs for all 10 random-deal modes (180 games each): 0 trays
  that cannot fit while the board has room.
- **Scoring:** the drag preview chip used a rough formula; it now calls the real scoring function.
  A test checks 100 / 250 / 400 for 1 / 2 / 3 lines, +10 per square, +50 per combo step and
  +2,000 for a board clear. How to play has a fourth card for points and badges.
- **Power-ups:** plain names, descriptions checked by a test against the engine (Line blaster
  clears a row and a column, Shuffle deals 3 new pieces, Clone copies the smallest piece...).
  Store packs cost up to 25× the single price; now 10% less than buying singles (test). Charms
  that are never used up cannot be bought (they cost 150 for nothing).
- **Rewards:** achievements promised a "Legend frame", a title, badges and a "Surprise theme" that
  did not exist; they now pay coins or gems. Mission "1 hammer" says "1 hammer + 1 gem" (what it
  pays). Profile showed a fixed "84%" achievement progress; now the real count.
- **HUD:** removed the fake "×1.2 XP" chip; "Level" (a score band) only in Hardcore as
  "Drain level"; power meter only in modes where it boosts the score; caps labels to sentence
  case; Token hunt resume keeps the marked squares (they jumped on reload).
- **Menu:** board size uses the yellow selected style; "Daily reset" is now "New day in …" and
  opens Events, which lists what resets; the inbox dot shows only while the gift is unclaimed;
  one badge table everywhere (the menu used different thresholds from the game).
- **Ranks:** the leaderboard listed invented players (1.4 M scores), Friends, Country and Guild
  tabs, a frozen timer and chest rewards. It now shows only your records: badge progress, best
  score per mode and board, and top games.
- **Themes:** descriptions say what each theme shows (no leaves, snow, animated water or
  galaxies); "VIP Rank 5" and "Frost pass" locks replaced by prices (1,500 gems, 4,000 coins);
  invented designer credits removed; Creator Studio removed because it loaded images from
  typed URLs, a network request in an offline game.
- **Colour:** no raw colours left in UI code (themes' block colours excepted); special blocks use
  coral / tangerine / violet; full-screen score tints and pulsing borders removed; modal
  header tiles follow the families. Colour-blind presets only hue-rotated the page: replaced by
  **Block patterns**, a distinct pattern per block colour. High contrast measurably changes the
  board.
- **Consistency:** one back button, one close button, one confirm style (Settings reset no longer
  uses the browser dialog), 13 px minimum text everywhere, sentence case.

Checked: every mode to game over or win at 390×844 and 360×640 (main button visible), all 10
puzzles solved in the browser, save and resume in the 10 saving modes, every screen and every
mode's HUD and pause with axe-core (0 violations), no console errors. 105 tests pass.

**Follow-up (3 Dec 2026, your decisions):**

- The menu's Play button starts **Classic** (it started Endless), and says so: "Play Classic 8×8".
  Resume, the best score on the hero and *Continue on launch* follow Classic. An old Endless save
  still resumes from the Endless mode card.
- **Restore from backup** (Settings → Progress and privacy): pick a backup file; the game checks it
  is a Block Forge backup, shows its date and coins, and asks before replacing everything. Backups
  now include saved games (`savedSession_*`) as well as `nx_*`. The file is read on the device;
  nothing is sent anywhere. Code in `src/backupRestore.ts`, tested in `phase13` (round trip, wrong
  files, only progress keys restored) and in the browser (coins and a saved game came back).

**New themes and ad space (3 Dec 2026, your decisions):**

- **Night board** (free): the six NumanX block colours and patterns on a dark board with dark
  empty squares, still flat. **Soft raised** (free): the same colours with a lighter top edge and
  a soft bottom shade. The dark-board themes (Retro arcade, Forest, Deep ocean, Neon, Terminal,
  Obsidian and gold, Frost, Nebula) now have dark empty squares too; they showed white squares
  on a dark board.
- **Ad space prepared, ads off.** `src/ads.ts` (`ADS_ENABLED = false`) and `<AdSlot>` at the
  bottom of the game screen; no SDK, no network code (a test checks). With a banner reserved,
  nothing overlaps in any mode at 360×640 or 390×844. On a 360×640 phone the board is 226–322 px
  in most modes and 192 px in Survival (its top panel is taller); on 390×844 it stays 325–352 px.
  The plan said ads never during play; a bottom banner during play is now your choice. Steps to
  switch ads on are in `docs/RELEASE.md` section 4.

**Ads through LevelPlay (3 Dec 2026):** the native ad plugin uses Unity LevelPlay with the Unity Ads
network, not the direct Unity Ads SDK (Unity says direct integrations may earn less from April 2026).
Still off: `bfAds=false` in `android/gradle.properties` and `ADS_ENABLED = false` in `src/ads.ts`.
Research behind it: `docs/MARKET-RESEARCH.md`.

**Target audience: 13+ (decided 3 Dec 2026).** Play Console target audience stays 13 and older, as
the ads privacy policy says; no Families / child-directed ad setup.

**Alignment pass (3 Dec 2026):** every screen re-checked at 360×640 and 390×844 with an automatic
check for overlapping tap targets, cut-off text, uneven rows and off-centre labels, plus a visual
review. Fixed: all feature windows now the same height so headers line up; menu reward card and
footer no longer wrap raggedly; mode-card rewards chip follows the other chips; Missions "New in"
on one line; Daily rewards strip fits 360 px; Profile "Level 1" badge on one line; Achievements
header fits (and "Prestige" is now "Points"); Inbox button on one line; two nested scroll areas
removed (keyboard users could not reach them); two Settings descriptions without jargon.

**Game screens and dots (3 Dec 2026):** the score panel was off centre in most modes (up to ~45 px at
360 px wide); the top bar is now three columns, so the score panel and the board sit exactly in the
centre in all 13 modes at 360, 390 and 430 px, also left-handed. Pause and mute stack on phones under
420 px so the panel never overlaps them. Survival's pressure and time share one line (board 210 →
232 px at 360×640). Ghost chip says "Simulated rival". **No dots:** the dot texture on the yellow
areas (home hero, daily rewards, Forge pass, game over, profile, share image) is gone; blocks that
had dots now have a thin grid (still a colour-blind pattern); page indicators are short bars.

**Banners: menu and game over only, only online (decided 3 Dec 2026).** No banner during play. A
banner is requested only when the phone is online and its space appears only after an ad has loaded,
so the offline game looks unchanged. Keep banners only if they earn well in LevelPlay's reports;
otherwise `BANNER_PLACEMENTS = []` in `src/ads.ts`. The game screen gets its full board size back.

**Recorded announcer (3 Dec 2026).** The announcer ("Good move!", "Excellent!" and 16 more lines)
was text-to-speech only, which the Android WebView probably lacks. It now plays recorded clips from
`src/assets/voice/` first, then text-to-speech, then a tone. No clips are recorded yet; the owner
will record them. List, recording tips and the preparation script: `docs/VOICE-LINES.md`.

### Earning money: decisions (29 Nov 2026)

- **AdMob and AdSense are not available** (both accounts banned). Do not suggest them, do not add
  AdMob to any mediation, and never create new Google ad accounts (that would risk the Play
  developer account). The Play account itself is fine.
- Order: publish 1.0 with no ads → after approval add **Unity Ads** (rewarded: continue, hint,
  double coins; one interstitial every 2–3 games, never during play) → optional **AppLovin MAX**
  with Pangle / Mintegral / Meta → **Google Play billing** for "Remove ads" and theme packs
  (flip `REAL_MONEY_STORE_ENABLED`) → web build on **CrazyGames** (their SDK handles ads).
- Unity Ads has no Capacitor plugin: write a small native Android bridge; the user builds the
  AAB in Android Studio. EU/UK consent: Unity's consent API or a third-party CMP (Google UMP is
  part of AdMob, so not available).
- When ads go in: remove "100% Ad-Free" / "No ads" texts (menu footer, Settings, inbox, store),
  update `public/privacy.html`, `store-assets/data-safety.md`, the Play "Contains ads" answer and
  the tests that check "ad-free". Use test ads during development.

### Security audit (5 Dec 2026)

Grade A: no critical or high findings in the app. Fixed on branch `security-hardening`:

- `npm audit fix` (cross-spawn 7.0.6 → 7.1.2, minimatch → 11.0.10); `@capacitor/cli` moved to
  devDependencies. Left: tar (pinned to 7.x by Capacitor CLI, build-time only) and esbuild (dev server).
- `npm run dev` no longer listens on the whole network. For phone testing on a trusted network:
  `npm run dev -- --host`.
- Content-Security-Policy meta tag in `index.html` (`'self'` only; ads come through the native
  LevelPlay SDK, not the WebView). If a new feature loads anything from another origin, add it there.
- FileProvider limited to the cache folder (the score share image is written to `Directory.Cache`).
- `index.html` title and description replaced (were AI Studio leftovers: "Block Forge UI", "AAA Mobile
  Game Main Menu…").

Still to check on a phone: share score opens the share sheet with the image.
When Play billing goes in: grant paid items from Play's purchase records, never from localStorage.

### Notes round from the phone (10 Dec 2026, 1.2.0)

The three items in `NEXT-FIXES.md`, plus 20 more puzzles and colourful obstacles.

- **Music stays on.** The engine remembers which track the screen wants (`wantedMusicType`), even
  while muted, at volume 0 or in the background, and starts it again when the app comes back, on
  unmute, when the music slider goes up and on Home (Home plays at once once sound is allowed).
  A tap also brings the sound back, for phones that send "blur" for the notification shade but never
  "focus". Only `stopMusic()` (game over, for example) forgets the track. Every start resets the
  intensity to calm. The Settings mute switch saves before it unmutes (it read the old value).
- **Music levels.** Layer levels (`MUSIC_LAYER_LEVEL`), a trim per theme (`MUSIC_THEME_TRIM`) and a
  level per waveform (`waveLevel`: square 0.45, sawtooth 0.5, triangle 0.9, sine 1) were set by
  rendering every theme at intensity 0, 1, 2, 3 and 5 offline and measuring it with a phone-speaker
  weighting (lows a phone cannot play dropped, presence range lifted). The calm level now has a
  quiet arpeggio bed and a bass overtone, because the bass alone (52–110 Hz) is silent on a phone
  speaker; the old square snare is a filtered noise burst; the kick is lower; square and sawtooth
  are low-passed at 2.6 kHz. Compressor: threshold −14 dB, ratio 3, knee 10 (was −24, 12, 30), so
  sound effects no longer pump the music.

  | | Before | After |
  | --- | --- | --- |
  | Calm level (intensity 0), by theme | −52.6 to −34.4 dB | −40.9 to −40.3 dB |
  | Jump from calm to full (intensity 5) | 4–19 dB | 3.0–3.9 dB |
  | Spread between themes when calm | 18.3 dB | 0.6 dB |
  | Range over every theme and level | 22.4 dB | 4.1 dB |

- **Labels.** "No fit" moved under the tray piece (the rarity label stays at the top), and only
  the piece's cells are dimmed, not its labels. The Fast play / High pressure chip shows "×1.5" on
  one line under 400 px wide; the words stay for screen readers.
- **Store once.** The Store tile left Home's Quick actions (three tiles now); the weekly "New stock"
  dot sits on the Store tab of the bottom bar, which also says it to screen readers.
- **Puzzle lab: 30 puzzles.** Twenty new ones in two tiers. Tricky (11–20): Big square, Lid,
  Deep well, Staircase, Zigzag, Two hooks, U-turn, Make room, Pair of Ts, Comb. Expert (21–30): Last
  bar, Domino effect, Overhang, Hash, Squeeze, Tower and floor, Elbow, Window, Frame, Hook. Expert
  puzzles need the right order: clearing one line breaks another, or a row must be cleared to make
  room. Each was checked with an exhaustive solver on 6×6, 8×8 and 10×10 (`phase13` does it for
  all 30), no line starts full, and no layout repeats. The picker groups them by tier with a solved
  count each; saved progress went past 10 (it was capped there).
- **Obstacles.** Stone was a white square that looked empty and ice a black one with an invisible
  icon. Both now have the block bevel and their own colour: stone a warm brown rock with a crack,
  ice a pale blue crystal with frost streaks and a snowflake (DESIGN.md "Game screen"). The Campaign
  map picture uses the same colours.
- **Obstacles, second pass.** Broken ice now stays on the board as cracked ice (value 96) instead of
  turning into a yellow block, so you can see it still needs one more clear. The rules did not
  change: cracking counts as breaking for the goal and scores the 120, as before (the campaign bot's
  results on every obstacle stage are identical before and after: 77% / 66% / 61% on 6×6 / 8×8 /
  10×10). Saved Campaign games keep cracked ice. When stone or ice breaks (line clear, bomb block or
  power-up), chips or shards fly off it; off with Reduce motion and battery saver. The callout says
  "obstacles broken" and the Campaign rules spell out how ice works.

Checked: 165 tests pass (the Android bundle check no longer skips once `cap copy` has run), the production build at 390×844 and 360×640
(board with obstacles by day and at night, Puzzle lab picker, Campaign map, Home). axe-core shows
no new problems; the ones it lists were there before (board-size and power-up buttons whose labels
do not start with their visible text, one heading level on the mode details).

### Next round (10 Dec 2026, building 1.3.0 from `docs/PLAN-NEXT-ROUND.md`)

Choices: Plan A (the game picks the levels), Crate + Bomb + Vine, Campaign 400 stages, Puzzle lab
100 puzzles, logo picked from 3 pictures.

- **Step 1, top bar.** Settings was hidden on phones (`hidden sm:flex`); it now shows on every phone,
  on the right, with Pause and Mute on the left (swapped for left-handed play). The icons lost their
  bordered squares. The score panel card, the rank pill and the Power meter card are gone: Best,
  score and rank are plain text, and the goal, moves, stage, timers and Power meter run under the
  icons as text with thin bars. The phone Power meter moved from above the board into the top bar,
  so the board is bigger (at 360 × 640 the top area went from about 215 px to about 130 px in a
  Campaign game). Checked at 360 × 640 and 390 × 844, day and night, left-handed, with axe (no
  violations on Classic, Campaign, Puzzle lab, Blitz and Zen).

- **Step 2, the game picks the levels (Plan A).** `src/levelPicker.ts` chooses: the first stage or
  puzzle not cleared; the easier version of a stage after 3 losses in a row (about 20% more moves,
  about a third fewer obstacles, the same star bar); the Puzzle lab hint after 2 failed tries (the
  first move of a solution found by `solvePuzzleDefinition`); the fewest-stars stages once all 200
  are cleared. The Campaign map and the Puzzle lab screen are progress views with nothing to pick.
  The end screen offers Next stage / Next puzzle and Try again. Saved Campaign games now store their
  stage, so a resumed game always matches its board; saves from 1.2.0 still load. Progress keys are
  unchanged; new keys `nx_campaign_losses_N` and `nx_puzzle_fails_N`. Tests: 10 in
  `next-round.test.ts` (picking, easier versions on all 200 stages and 3 sizes, hints on all 30
  puzzles and 3 sizes, saved games).
- **Step 3, obstacles that feel good, then crates, bombs and vines.** Stone and ice get their own
  sounds, a vibration, "+120" pops from each square, a small shake for 3 or more breaks (not with
  Reduce motion or Battery saver), richer art (carved stone, ice that sparkles now and then) and a
  goal line that counts what is left by type. New types replace some stone on the same squares:
  crates from world 3 (one clear, 10 coins), bombs from world 7 (count down by 1 each placed piece;
  at 0 the 8 squares around turn to stone), vines from world 11 (one grows after 3 moves without
  clearing a vine). Worlds 1 and 2 are unchanged; cleared stages keep their stars. Bombs are stored
  in the board itself (100 + moves left) and the vine count in the saved game and Undo, so saves
  and Undo bring them back exactly. A one-time card shows each new type. The test bot now defuses
  bombs and cuts vines; it still clears every sampled stage. Tests: 7 more in `next-round.test.ts`.
- **Step 4, Campaign 400 stages and Puzzle lab 100 puzzles.** Twenty new worlds (Aurora, Basalt,
  Coral, Delta, Ember, Fjord, Geyser, Hollow, Isles, Jungle, Kiln, Lumen, Mesa, Nimbus, Oasis, Prism,
  Quartz, Rift, Steppe, Zenith). Stages 1-200 are exactly as before (a fingerprint test). Stages
  201-400 mix ice, stone, crates, bombs and vines in every world, ask for more (score up to 6,000 on
  8×8, up to 20 lines), give fewer spare moves (never below the two-star bar), and end each world
  with a boss. First-clear coins go up by 5 a stage after 200. Players who cleared all 200 get stage
  201 next. Fairness fix: on boards with obstacles the dealer no longer gives a piece that fits
  nowhere (a 4×4 on a striped 10×10 ended games for no reason); other modes deal as before. With it
  the bot clears about 70% of stages 201-400 on 6×6, 66% on 8×8 and 75% on 10×10 (101-200: 60%, 72%,
  79%), and every one of them at least once. Puzzle lab: 70 new puzzles from a generator that builds
  each one backwards from a solution on a 6×6 core, then a fast solver (`puzzleOrdersThatWork`)
  checks it on 6×6, 8×8 and 10×10 and counts the orders that win: Master 31-65 (at least one order
  fails), Genius 66-100 (at most two work, 4-6 lines). The hint now uses the fast solver too. Tests:
  a fingerprint of stages 1-200, the late-stage mix, every new puzzle on every size (each winning
  order replayed through the real rules, and the solver checked against a full search), and 1.2
  saves carrying on.
- **Step 5a and 5b, stages that each feel different, and bigger breaks** (asked after Step 4: "every
  level must not be the upgraded copy of the last one", "should not be easy enough to cross",
  obstacles "still feel too flat"). All 400 stages are rebuilt (stage design 2): each has its own
  obstacle shape (34 shapes, turned or mirrored, none twice in a world or twice in a row) and a
  twist (Cluttered, Frozen, Crate hoard, Stone fort, Bomb rush, Overgrown, or plain), and worlds
  after the first shuffle their goals. Difficulty now rises over all 400 stages: more obstacles,
  bigger goals and tighter move limits, with a limit on every goal but lines in a row from world 2.
  The test bot (no hold, hints or power-ups) clears about 90% of stages 1-50 and 50-60% of
  351-400; every sampled stage was cleared at least once. Stage numbers, stars and first-clear
  coins are kept; a game saved mid-stage before the change starts that stage again. Breaks now
  flash, ring, throw falling chips and sparks, shake the board every time, show "Smash ×N" for 3 or
  more, and hit harder in sound and vibration; a bursting bomb sends a wide red ring. Bombs breathe
  and vines sway.
- **Step 5c, mode upgrades and 22 new voice lines** (`docs/PLAN-NEXT-ROUND.md` section 5 and 6).
  Classic: a "Milestone" callout every 500 points and "New best score" once you pass your best.
  Blitz: +2 seconds for a 2-line clear, +3 for a cross, a tick in the last 10 seconds and a red
  clock from 0:10. Zen: the top bar shows time played instead of the score, a full board fades away
  calmly instead of a sudden reset, and clears play a softer chime. Daily: the detail screen shows
  your last 7 days, the top bar shows yesterday's score to beat, and playing on a new day in a row
  says "Daily streak". Puzzle lab: a free Undo for the last move, also on the "Puzzle not solved"
  screen. The 22 Part B lines of `docs/VOICEOVER-SCRIPT.md` are now said by the game (stage clear,
  three stars, new world, boss stage, out of moves, puzzle solved, try again, time's up, ten
  seconds left, time bonus, new best score, power meter full, ice cracked, stone smashed, all
  obstacles broken, crate opened, watch the bomb, the vines are growing, daily streak, welcome
  back, take your time, milestone). A second line waits for the first instead of cutting it off.

### Polish round (11 Dec 2026, building 1.3.0 from `docs/PLAN-POLISH.md`)

Choices: obstacles as real objects (design A), all points divided by 10, replay cleared stages
from the map, Game modes as its own full screen. Logo settled later.

- **Polish 1, smaller numbers.** Every point value is a tenth of before (`POINT_SCALE`,
  `scalePoints` in `src/GameEngine.ts`): 1 a square placed, lines 10/25/40/60/80/100, +5 for each
  clear in a row, 200 for a clear board, 12 an obstacle, Purge 100. Badges: Silver 1,000, Gold
  3,000, Platinum 6,000, Diamond 10,000, Master 20,000, Legend 50,000. Classic milestone every 500,
  campaign score goals 70 to about 650, coins 1 per 10 points + 10, XP 10 for each point (same XP as
  before). Saved best scores, daily scores, recent games and saved games are divided by 10 once on
  the first open (`migratePointScale`, flag `nx_point_scale`), so old bests still compare fairly.
- **Polish 2, coloured popups.** Each line of a popup has the colour of what it says
  (`src/game/popupTone.ts`): Clear sky, Double clear green, Triple clear violet, Mega clear coral,
  a cross tangerine, Combo violet, coins tangerine, seconds sky, Board clear yellow with a dark
  outline (the one hero moment), points and Milestone ink, errors red. Points over a broken
  obstacle take the obstacle's colour (stone grey, ice blue, crate orange, bomb red, vine green).
  A clear now shows its points too ("+48"). Fixed: a normal popup used to fade in for 0.65 s and
  vanish at 0.75 s, so it was never fully visible; now it is in at once, held, then out over 1 s.
  Fixed: "Milestone" waits for the move's own popups instead of landing on "Board clear", and a
  resumed game does not repeat a milestone already passed.
- **Polish 3, obstacles as real objects** (design A). Each obstacle is a thing on an empty
  square, never a block tile: a grey boulder with facets and a crack, a glassy ice cube (paler and
  cracked after its first clear), a wooden crate with planks, a brace and nails, a round bomb with a
  lit fuse and its count (red with a pulsing glow at 3 or fewer), a vine with leaves and a berry
  that curls across the square. One drawing (`ObstacleObject` in `src/game/ObstacleArt.tsx`) is used
  on the board, in the goal line, on the map preview and on the new-type card. Colours are the
  `--color-ob-*` tokens; they stay the same at night. Breaking effects are unchanged.
- **Polish 4a, Game modes screen.** Game modes is a full screen like Settings: a back arrow and
  "Game modes" at the top, the modes below, and the menu's bottom bar still showing (Play is
  lit). The phone's back button closes it as before. It used to be a floating card.
- **Polish 4b, Campaign map screen.** The Campaign tile opens a full map: 40 worlds, one per page
  (arrows or swipe), each with its own colour, name, stars and the twists you will meet, shown as
  their objects. The 10 stages wind down a road, cleared ones solid with their stars, the next one
  yellow, the rest locked; every 10th is a boss with a crown. A bar at the bottom says the next
  goal and plays it. Tap a stage for its card: goal, star moves, your best. A cleared stage can be
  played again for more stars (it does not move your progress; Next stays the first stage not
  cleared). A replay starts with "Replay: stage N" instead of the world or twist intro.

- **Clean 1, no boxes.** The tools under the board are icons with names, not boxes; only the one in
  use is yellow. No tags on pieces (Rare, Epic, No fit), and a special piece shows its mark inside
  it. The piece count and "% full" line is gone. The tray is open, with a thin line above it.

- **Clean 2, numbers that count.** The score counts up after each move in the colour of what you
  gained (small sky, a line green, a double violet, big coral), and the "+48" popup counts too.
  When you pass your best, "New best" shows in orange and counts along. The black combo pill that
  covered the score is gone.

- **Clean 3, natural obstacles and map.** The obstacles look like real things: a mossy boulder, a
  clear ice block, a wooden crate with grain and iron corners, an iron bomb with a rope fuse, a
  leafy vine with berries, each with a soft shadow and no black outline. On the map, every world is
  a land of its own (grass, water, rock, snow, sand, fire or sky) with its ground colour and things
  beside a dirt road: trees and flowers, reeds and waves, rocks and crystals, snowy pines, cactuses
  and palms, lava and sparks.

- **Clean 4, wide screens too.** On a computer or tablet, the side panels lose their boxes: plain
  sections with small headings, the same tool buttons as on phones, and no board-space box.

- **Version 1.3.0 (versionCode 5)** set in `package.json`, `android/app/build.gradle` and
  `src/AndroidReadiness.ts` (Settings shows it). Play Console release notes are in
  `docs/RELEASE.md`. The app icon stays as it is until the logo is chosen.

- **Colour pass (after 1.3.0).** Icons and their names have colours: Pause blue, Sound violet,
  Settings orange; Hold blue, Hammer red, Undo violet, Shuffle green, Hint orange. The hint line,
  the goal-line icons and the power meter icon are coloured too. The tool in use is still yellow.
- **Board closer to the pieces.** On phones the board sits low, just above the tools and pieces,
  with the spare space above it, so every drag is shorter. One-hand mode moves it all the way down.
- **Bigger pieces, higher up.** The three pieces under the board are bigger (32px squares instead of
  26px) and the tray sits higher off the bottom edge.
- **A richer Campaign map.** A landmark in every world (cottage, lighthouse, mountains, volcano and
  more), textured ground, more scenery, raised stops that show their numbers even when locked, and a
  "you are here" pin by the next stage.
- **3D landmarks (Blender).** The seven landmarks are now 3D dioramas made in Blender: a cottage with
  trees, a lighthouse with a boat, rocky mountains, snowy peaks with pines, a pyramid with a palm, a
  smoking volcano with lava, and a floating island with crystals. The Blender script is in
  `scripts/blender/`, so they can be changed and rendered again.
- **3D obstacles (Blender).** Stone, ice, cracked ice, crate, bomb and vine on the board are 3D now.
  A bomb about to go off turns red-hot; its count and spark are still drawn live on top.
- **3D trophy and stars.** Win screens open with a gold 3D trophy, and Campaign stars are 3D gold
  stars (grey for the ones still to earn).
- **Two new obstacles (1.4.0, docs/PLAN-BIG-IMPACT.md).** Balloons from world 15: place a piece on
  a square next to one (not diagonally) and it pops; a line clear pops it too. Steel from world 19:
  it takes 3 clears, and its lamps show how many are left (a row and a column through it at once
  count as two). New twists: Balloon party and Steel yard. Stages 1 to 140 are exactly as before,
  so games saved mid-stage there still load.
- **A richer map (1.4.0).** The scenery beside the road is 3D now (trees, pines, palms, cactuses,
  rocks, crystals, reeds, flowers), a castle with a flag stands by every boss stage, and clouds
  drift slowly across the map.
- **Small touches (1.4.0).** While you drag a piece, a balloon it would pop wobbles. The 3D
  pictures a stage or the next world needs load ahead, and the map's next goal is never cut short.

### Later

- **Star chests (1.5.0, docs/PLAN-REWARDS.md).** A 3D chest at the end of each world's road opens
  with 20 of the world's 30 stars: coins (200 plus 20 per world) and one tool (Hammer, Line blaster,
  Shuffle or Undo in turn). It rocks and glows when it can be opened; each opens once.
- **World cleared (1.5.0).** A boss win reads "World N cleared" and shows the next world's 3D landmark,
  its name, what is new there, and how the world's star chest stands.
- **Chest hint on Home (1.5.0).** When a world's chest has its stars, Home says so under the Campaign
  card; a tap opens the map at that world, at the chest. Version 1.5.0 (versionCode 7).
- **Chest moment and boss fanfare.** Opening a chest throws confetti and flies 10 coins into a coin
  counter on its card that counts up; a boss win plays a rising fanfare.
- **Gold chests.** A second, gold chest in every world opens with all 30 stars: 420 coins plus 40 per
  world, and 5 gems.
- **The map moves on.** After a boss, the map's next visit draws the road on to the chests, slides to
  the new world and drops the pin onto the next stage (once per world, not with reduced motion).
- **Fair stars.** The 3-star bar of every stage on every board size comes from a bot playing it 16
  times (its median winning moves), so about half of good wins earn 3 stars in every world, not
  almost all of them in later worlds. Two stars and move limits are as before.
- **Obstacle guide.** "Obstacles" on the Campaign map lists every obstacle with their 3D
  pictures, how each breaks and the world it starts in; How to play shows them in a Campaign game.
- **Three more obstacles.** Hourglasses from world 23: clear one for 3 extra moves. Dynamite from
  world 27: clear it and it blasts the 8 squares around it (blocks go, obstacles take a hit, nearby
  dynamite goes off too). Locks and keys from world 31: line clears can't break a lock; clear the key
  and every lock opens. New twists: Blast zone and Locked; bosses from world 31 have a key and two
  locks. Each has a 3D picture, a first-time card, a guide row and its own sound. The bot measured
  the 3-star bars of stages 221 to 400 again with the new obstacles; no stage needs extra moves. Worlds 1 to 22
  are exactly as before, so games saved mid-stage there still load. Version 1.6.0 (versionCode 8).
- **3D app icon.** The launcher icon, the splash screens and the web app icons show the Block Forge
  logo in 3D (logo A), made in Blender. Version 1.6.0.
- Daily streak and calendar polish, adventure map, share-your-score card (1200×630, NumanX style).

## Sources

- Juice and feedback timing: [itch.io: making a game feel juicy](https://itch.io/blog/1059831/making-a-game-feel-juicy-with-simple-effects),
  [Game Developer: 6 mistakes that drain the juice](https://gamedeveloper.com/design/6-mistakes-that-ll-drain-the-juice-out-of-your-game),
  [Where game feel comes from](https://eastondev.com/blog/en/posts/dev/20260521-game-feedback-feel/),
  [Juice research (arXiv)](https://arxiv.org/pdf/2011.09201)
- Block puzzle rewards: [Deconstructor of Fun: the post-Block Blast playbook](https://deconstructoroffun.com/blog/2026/1/19/from-tetris-to-block-blast-why-block-puzzles-never-stop-printing)
- Drag offset on touch: [Game Developer: porting to a touch interface](https://gamedeveloper.com/design/porting-to-a-mobile-touch-interface),
  [UX Planet: game design UX best practices](https://uxplanet.org/game-design-ux-best-practices-the-ultimate-guide-4a3078c32099)
- Accessibility: [Game Accessibility Guidelines (basic)](https://gameaccessibilityguidelines.com/basic/),
  [Unity: accessibility basics](https://unity.com/blog/video-game-accessibility-basics)
