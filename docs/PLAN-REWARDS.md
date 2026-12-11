# Rewards round (1.5.0)

Asked for: "Continue" after the big-impact round. This round gives the Campaign more to aim for and
more to feel when you get there. Three steps, each checked and pushed on its own.

## 1. A star chest in every world

- A 3D chest stands at the end of each world's road, just past the boss (the road runs on to it).
- It opens with **20 of the world's 30 stars** (2 stars on every stage). Until then it shows
  "14/20 ★"; when it can be opened it rocks, glows yellow and says "Open".
- Tapping it opens a card: what is inside, how many stars the world has, and **Open chest** when it
  is ready. Inside: 200 coins plus 20 for each world number (220 in world 1, 1000 in world 40) and
  one tool, in turn: Hammer, Line blaster, Shuffle, Undo.
- Each chest opens once (`nx_campaign_chest_<world>`, part of backups like all `nx_` keys).
- Closed and open chests are made in Blender (`scripts/blender/props.py`, 8 KB and 12 KB).

## 2. A "world cleared" moment after each boss

- Winning a boss stage (10, 20, ... 400) titles the win screen **World N cleared** ("Boss beaten.
  Goal done: ...").
- Under the stars: the next world's 3D landmark rises in, with "Now open, world 7", its name, and
  what is new there the first time (crates in world 3, bombs 7, vines 11, balloons 15, steel 19).
- Then the world's star chest: "ready, open it on the map", or "Star chest: 18/20 ★, replay stages
  for more stars". Not shown once the chest is open, nor on short screens (the map shows it).
- These pictures load with the boss stage, so they are there when the win screen opens.

## 3. Small touches

- **Home points to a ready chest.** Under the Campaign card, "Star chest ready in world 1 and 5
  more" with a rocking chest. One tap opens the Campaign map at that world, scrolled down to the
  chest. Back goes to Game modes, as from any map.
- The chest helpers live in a small module (`src/game/chestState.ts`), so Home does not load the
  chest card or the power-up list.
- Version 1.5.0 (versionCode 7), with Play release notes in docs/RELEASE.md.

## More (asked after 1.5.0: "do all")

### 4. Opening a chest feels like a reward, and a world clear sounds like one

- The chest card shows your coins in a pill at the top. Opening a chest pops it with a yellow
  burst, throws confetti out of it, and sends 10 coins in an arc into that pill, which counts up
  from your old total to the new one as they land, with a run of coin clinks.
- No coins or confetti with reduced motion or battery saver; the total just changes.
- Beating a boss plays a rising fanfare on top of the stage-clear sound.

### 5. A gold chest at 30 stars

- Every world now has two chests side by side at the end of its road: the star chest (20 stars)
  and a 3D **gold chest** that opens with all 30 stars (3 on every stage).
- Gold chest: 420 coins plus 40 for each world number (460 in world 1, 2020 in world 40) and 5 gems.
  Saved apart from the star chest (`nx_campaign_gold_chest_<world>`).
- The chest card is now "Chests": a row for each, with what it holds, a star bar and its own
  **Open** button. Home's hint says "Chest ready in world N" for either chest; the world-cleared
  screen shows the first chest still shut.

### 6. The map moves on to the new world

- The first time the map opens after a boss win, it starts on the world just cleared, scrolls to
  its end, and a yellow line draws the road on from the boss to the chests. Then the map slides on
  to the new world and the "you are here" pin drops onto the next stage with a bounce.
- It plays once per new world (`nx_map_world_seen` keeps the highest world the map has shown).
  Not on a first visit, nor when the map opens from Home's chest hint, nor with reduced motion or
  battery saver: then the map simply opens on the new world. The world arrows or a swipe stop it.

## Towards 10 (asked: "upgrade all to 10")

### 7. Speed on slow phones

Measured in Chromium with the CPU slowed 6 times (like a budget phone), 390x844 at 2.75x, motion
on, frame times from `requestAnimationFrame`. Most of the cost is the browser drawing, not game code.

| Moment | fps | frames over 50 ms |
|---|---|---|
| Board idle, Home idle | 60 | 0 |
| Dragging a piece over the board | 55 to 57 | 0 |
| Map open / scroll | 47 / 55 | 4 to 5 / 1 to 2 (first paint of the screen) |
| Chest opening | 51 to 54 | 2 |
| Boss win (line clear, burst, win screen) | 50 | 4 to 5 (the win screen appearing) |

Fixes: the next stage's yellow pulse is a ring that changes only opacity and scale (it animated
`box-shadow`, which repaints every frame); map landmarks and chests decode their pictures off the
main thread (`decoding="async"`). The drag already re-renders only when the hovered square changes.
