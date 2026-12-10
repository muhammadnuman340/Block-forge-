# Block Forge: plan for the next round

**Status:** waiting for approval. Nothing in this plan is built yet.
Written 10 Dec 2026, on branch `claude/upgrade-dynamic` (1.2.0). The work below would ship as
1.3.0 (versionCode 5).

## What you asked, and what I understood

| You wrote | What I will do |
| --- | --- |
| "i still dont feel the obstacles good" | Make breaking obstacles feel good: their own sounds, vibration, score pops, richer art. Add new obstacle types that do something (section 4) |
| "add more levels … add more levels to each" | Campaign 200 → 400 stages. Puzzle lab 30 → 100 puzzles (section 3) |
| "upgrade all modes" | One clear upgrade for each of the 6 modes on the Play screen (section 5) |
| "give voiceover text to generate voiceovers" | Done now: `docs/VOICEOVER-SCRIPT.md` has every line ready to paste into a voice generator, plus 22 new lines (section 6) |
| "settings dont come on screen of top bar" | The Settings button is hidden on phones today (it shows only on screens 640 px wide or more). Show it on every phone (section 1) |
| "text or numbers should not come within box, avoid box" | Take the boxes away from the top bar: score, Best, rank, goal, moves and Power meter become plain text on the background (section 1) |
| "upgrade the logo" | Draw 3 new logo ideas as pictures first, you pick one, then I make every icon and splash from it (section 7) |
| "campaign and lab levels should be picked by the game logic not the user" | Take the stage picker and the puzzle picker away. The game chooses what you play next (section 2) |
| "make a plan then" | This page. I build after you say go |

## 1. Top bar: Settings on phones, no boxes

**Now:** Pause and Mute sit in bordered squares on the left, and stack on top of each other on
narrow phones. Settings is hidden below 640 px. The score, Best, rank pill, goal and moves sit
inside one bordered card, and the Power meter is a second card under it.

**Plan (one row of icons, then plain text):**

```text
 ‖   🔊            Best 12,400            ⚙
                     1,250
                    Bronze
 🎯 Score 1,250 / 1,550                12 moves
 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━──────────────
 Stage 58 · Glacier            ⚡ Power 40%  ━━━──
```

- Pause and Mute on the left, Settings on the right (swapped for left-handed play). Plain icons
  with no frame; each still has a 44 px touch area.
- The centre holds only Best, the score and the rank, as text. The rank pill becomes the word.
- The goal, moves, stage name and Power meter run across the full width under the icons, as text
  with a thin bar. The bars stay (a bar is not a box), but lose their outline.
- The small chips (×2 points, Time frozen, Zen, Daily, Weekly) become text with an icon.
- Checked at 360 × 640 and 390 × 844, day and night, so nothing overlaps or wraps, and the text
  is readable on the background (contrast check with axe).

## 2. Levels are picked by the game

**Now:** the Campaign map lets you tap any stage you have opened, and Puzzle lab has a grid of
puzzles to choose from.

**Plan A (recommended): the game picks, in order, and helps when you are stuck.**

- **Play** always starts what the game chooses. There is no stage or puzzle picker any more.
- The game chooses the first stage (or puzzle) you have not cleared yet.
- Lose the same stage 3 times and the game rebuilds it a little easier (about 20% more moves and
  fewer obstacles). The stage card says "Easier version".
- In Puzzle lab, after 2 failed tries the game shows where the first piece goes.
- When every stage is cleared, the game picks the stages where you have the fewest stars, so you
  can still earn 3 stars everywhere.
- The Campaign map stays as a progress view (worlds, stars, where you are) with nothing to tap.
- The end screen offers **Next stage** (the game's pick) and **Try again**. The line "Any stage
  can be replayed from the map" goes.

**Plan B (bigger change): endless levels made by the game.** After the fixed stages, the game makes
new stages without end, and their difficulty follows how well you play (win easily → harder; lose
→ easier). It is more work, and stages are no longer the same for everyone.

## 3. More levels

- **Campaign: 200 → 400 stages, 40 worlds.** 20 new world names (Aurora, Basalt, Coral, Delta,
  Ember, Fjord, Geyser, Hollow, Isles, Jungle, Kiln, Lumen, Mesa, Nimbus, Oasis, Prism, Quartz,
  Rift, Steppe, Zenith). Stages 1 to 200 keep their goals and difficulty. Stages 201 to 400 mix
  all obstacle types, have bigger goals and tighter move limits, and every tenth stage is a boss.
- **Puzzle lab: 30 → 100 puzzles, 5 tiers.** Starter 1–10, Tricky 11–20 and Expert 21–30 stay as
  they are, so your solved puzzles stay solved. New: Master 31–65 and Genius 66–100. A script
  builds candidate boards, a solver checks that each one has a solution on all three board sizes
  and that the order of the pieces matters in the harder tiers, and I name and check each one.
- **Checks:** the existing test plays every campaign stage with a bot to prove it can be cleared
  inside its move limit; it will cover all 400. The puzzle test will check all 100.

## 4. Obstacles that feel good

**Why they feel flat now:** they only sit there. Breaking one makes the same sound as any clear,
there is no reward, and nothing about them changes while you play.

**Part 1: feel (for stone and ice, and any new types).**

- Each type gets its own sound: a heavy crack for stone, a glassy crack for ice, a shatter when
  cracked ice goes.
- A short vibration when an obstacle breaks (follows the Haptic intensity setting).
- "+120" rises from each square that breaks.
- 3 or more breaks with one move: a small board shake (off with Reduce motion or Battery saver).
- Richer art: stone looks like carved rock with darker lower edges, ice looks glossy and clear with
  a sparkle now and then. Both stay in the game's own colours.
- The goal line shows what is left by type, with icons: "Stone 3 · Ice 4" instead of "Obstacles
  2 / 9".

**Part 2: new obstacle types (choose which).**

| Type | What it does | Why it is fun |
| --- | --- | --- |
| **Crate** | A wooden crate. One clear opens it and drops 10 coins | A reward every time you break one |
| **Bomb** | Shows a number that drops by 1 each move. Clear it before 0. At 0 it bursts and turns the 8 squares around it to stone (not game over) | Tension: you have to plan for it |
| **Vine** | Every 3 moves, if you cleared no vine, one vine grows into an empty square next to it | The board fights back; clear them early |
| **Gem** | A gem sits in a square. Clear its row or column to collect it. Goal: collect them all | A new goal, not just "break everything" |

I recommend Crate, Bomb and Vine. They would come in early enough for you to see them soon: crates
from world 3, bombs from world 7, vines from world 11, replacing some of the stone in those stages.
Stages you have already cleared stay cleared and keep their stars. Each new type gets a one-time
card the first time it appears ("New: crates. Break them for coins.").

## 5. Every mode upgraded

| Mode | Upgrade |
| --- | --- |
| Classic | A "Milestone" moment every 5,000 points, and a "New best score" moment the moment you pass your best, not only at the end |
| Zen | No score in the top bar, only minutes played. Softer clear sounds, and a calm wipe when the board empties instead of a sudden reset |
| Blitz | Time bonus: +2 seconds for a 2-line clear, +3 for a cross. In the last 10 seconds the clock turns red and ticks, with "Ten seconds left" and "Time's up" voices. Old best scores stay; they will be easier to beat |
| Campaign | The game picks the stage (section 2), the new obstacles (section 4), 400 stages (section 3), a card when a new world starts, a boss intro, and "Stage clear" and "Three stars" voices |
| Daily challenge | A row of your last 7 daily scores on the Daily card, and yesterday's score shown as the target while you play |
| Puzzle lab | The game picks the puzzle, 100 puzzles, the hint after 2 failed tries, and Undo for the last move inside a puzzle |

The other modes (Endless, Survival, Hardcore and the rest) get the new top bar, but no other change.

## 6. Voiceovers

`docs/VOICEOVER-SCRIPT.md` is ready now. It has:

- the voice style to give the generator;
- the 18 lines the game already uses, with the file name for each;
- 22 new lines (stage clear, three stars, new world, boss stage, out of moves, puzzle solved,
  time's up, ten seconds left, new best score, power meter full, ice cracked, crate opened, watch
  the bomb, and more), which the game starts using once this plan is built;
- all 40 texts as a plain list, one per line, for generators that take a list.

Name each file after its id (`good-move.mp3`), send them to me or upload them to
`src/assets/voice/`, and the game plays them. A line without a file falls back to the phone's own
voice. Check that the generator's licence allows use in an app you publish.

## 7. Logo

**Now:** three bevelled blocks and a white block dropping into the gap, on the yellow tile.

I draw 3 ideas as pictures (app icon size and home screen size) and you pick one:

- **A. Bolder blocks:** the same idea, but bigger, glossier blocks with a spark where the last
  block lands. The smallest change, so the brand stays known.
- **B. Block anvil:** an anvil built from blocks, with a block dropping onto it and sparks. It
  says "forge".
- **C. Block B:** a bold letter B built from 5 blocks. Strongest at the small icon size.

Then I rebuild every Android icon, the splash screen, the web icons and the logo in the app from
the chosen one, and refresh the "Block Forge" wordmark to match.

## Order of work

Each step is checked and pushed on its own, with screenshots sent to you, so you can stop me after
any step.

1. Top bar: Settings on phones, no boxes.
2. The game picks the levels (Campaign and Puzzle lab).
3. Obstacles: feel first, then the new types.
4. More levels: Campaign 400, Puzzle lab 100.
5. Mode upgrades, and the new voice lines wired in.
6. Logo: 3 pictures, you pick, then all icons.

Checks for every step: type check, all tests, production build, `npx cap copy android`, screenshots
at 390 × 844 and 360 × 640 in day and night, and an axe accessibility check. Docs (`DESIGN.md`,
`docs/GAME-PLAN.md`) are updated with each step.

## What stays the same

- Your progress: cleared stages and solved puzzles stay cleared, stars and best scores stay.
- Saved games still load.
- No network features, no accounts, no ads are added.

## Choices I need from you

1. **Level picking:** Plan A (the game picks the next level in order and helps when you are stuck)
   or Plan B (endless levels made by the game)? I recommend A.
2. **New obstacles:** which of Crate, Bomb, Vine, Gem? I recommend Crate, Bomb and Vine.
3. **How many levels:** Campaign 400 and Puzzle lab 100, or other numbers?
4. **Logo:** nothing to choose yet. I send the 3 pictures when I reach step 6.

If you say "go" without changes, I build the recommended choices: Plan A, Crate + Bomb + Vine,
Campaign 400 and Puzzle lab 100.
