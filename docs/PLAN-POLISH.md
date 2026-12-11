# Plan: polish round (after Step 5)

Asked on 11 Dec 2026: obstacles that look different from blocks, colours on the popups, smaller
numbers, a much better Campaign map, and whether Settings and Game modes should be their own
screens. The logo is on hold until it is settled (the logo K work is kept in a git stash).

Pictures sent in the chat: `obstacle-designs.png` (A and B), `map-mock.png`, `popups-mock.png`.

## 1. Smaller numbers

Every point value is divided by 10. Coins and XP do not change.

| What | Now | New |
| --- | --- | --- |
| Placing a piece | 10 a square | 1 a square |
| Clearing 1 / 2 / 3 / 4 / 5 / 6 lines | 100 / 250 / 400 / 600 / 800 / 1,000 | 10 / 25 / 40 / 60 / 80 / 100 |
| Each combo step | +50 | +5 |
| Nearly full board, big piece | +300, +200 | +30, +20 |
| Whole board clear | +2,000 | +200 |
| Each obstacle | 120 | 12 |
| Survival virus, Purge cost | 500, 1,000 | 50, 100 |
| Badges (Silver, Gold, Platinum, Diamond, Master, Legend) | 10k, 30k, 60k, 100k, 200k, 500k | 1k, 3k, 6k, 10k, 20k, 50k |
| Classic milestone | every 5,000 | every 500 |
| Campaign score goals | 700 to 6,350 and up | 70 to 635 and up |

Saved scores carry over: on the first start after the update, every saved best, daily score,
recent game and score-based mission or achievement is divided by 10 once. Badges stay the same.

## 2. Coloured popups

Each kind of popup gets its own colour, with no box. A thin outline in the board colour keeps
the text readable over blocks. Colours come from tokens; yellow only for Perfect, the hero moment.

| Popup | Colour |
| --- | --- |
| Good move | sky |
| Great | green |
| Excellent | violet |
| Brilliant | coral |
| Awesome cross | tangerine |
| Perfect | yellow with an ink outline |
| Combo ×N | violet |
| Obstacle points | the obstacle's own colour (stone grey, ice sky, crate tangerine) |
| Coins | tangerine |
| Placing a piece, Milestone | ink |

## 3. Obstacles that never look like blocks

Blocks stay as they are: raised, square, bevelled, bright, with an ink outline.

- **A. Real objects (recommended).** Each obstacle is a thing, not a tile: a rough grey
  boulder, a glassy ice cube (more see-through once cracked), a wooden crate with nails, a round
  bomb with a lit fuse and its count on it (red glow at 3 or fewer), a vine that curls over the
  square. The empty square shows around them, so the outline alone tells you it is not a block.
- **B. Sunk into the board.** Obstacles sit below the board: a dark inner shadow, a flat
  texture, a dashed edge and no ink outline. Blocks look raised; obstacles look like holes.

The same drawing is used on the board, in the goal line, on the map and on the intro card. The
breaking effects stay.

## 4. Campaign map: its own screen

A full screen opened from the Campaign tile (the home card still starts the next stage).

- A winding path of the 10 stages of a world, with a colour band and hills for that world (8
  world colours that repeat, new tokens, with night versions).
- At the top: back arrow, "Campaign", total stars; the world's number and name, a progress bar,
  and the twists found in that world.
- Stages: cleared ones dark with their stars, the next one yellow with a soft pulse (off with
  Reduce motion), locked ones white with a lock, the boss bigger with a crown. A small
  obstacle picture next to a stage shows its twist.
- Swipe or use the arrows to move between worlds; it opens on the world of the next stage.
- A fixed bar at the bottom: "Play stage N" and its goal.
- Tapping a cleared stage shows its card: goal, stars, moves. Whether it can be replayed is a
  choice (see below). Plan A stays: the game still picks the next stage.

## 5. Settings and Game modes screens

- Settings already has its own full screen. Keep it.
- **Game modes: its own full screen too (recommended)**, like Settings: back arrow and title at
  the top, the bottom bar stays, instead of the floating card. More room, and the Android back
  button behaves as expected. The Campaign map moves out of it into the screen in part 4.

## Order

1. Smaller numbers (engine, ranks, goals, the one-time conversion of saved scores; tests).
2. Coloured popups.
3. Obstacles in the chosen style.
4. Game modes screen and the new map.

Each step: tsc, tests, build, cap copy, axe at 390×844 and 360×640 by day and night, docs,
commit, push, screenshots.

## Choices to make

1. Obstacles: A (objects) or B (sunk)?
2. Numbers: divide by 10 (recommended), or keep as they are?
3. Map: may a cleared stage be replayed from the map, for more stars?
4. Game modes as its own full screen: yes (recommended) or keep the card?
