# Big-impact round (1.4.0)

Asked for: "make all more best, add things to the map, add more obstacles, more tiny things that
make it far better and richer, optimized, big impact". Built in three steps, each checked and
pushed on its own.

## 1. Two new obstacles: balloon and steel

- **Balloon** (world 15 on, cell 90). It pops when a piece is placed on a square next to it
  (above, below, left or right, not diagonally), or when a line clears it. It fills its square,
  so it still counts towards a full line; balloons pop after the line check.
- **Steel** (world 19 on, cells 93, 92, 91). It takes 3 clears. Each clear dents it and turns off
  one of its three lamps; a row and a column through it at once count as two clears.
- New twists: **Balloon party** (about half the obstacles are balloons, at least 3 on 8x8 and
  10x10) and **Steel yard** (about 40% steel). From world 15 every mixed stage also has some
  balloons, and from world 19 a little steel.
- Stages 1 to 140 do not change (checked against the 1.3.0 engine). A game saved mid-stage with
  the 1.3.0 stage design still loads below stage 141; later stages start again.
- 3D pictures from Blender, a one-time card for each, a pop sound and a metal clang, violet and
  grey break effects, the goal line, and the Campaign rules text (which also now says the real
  12 points an obstacle scores, not 120).

## 2. A richer map

- 3D scenery for each land in place of the flat rocks and plants.
- A boss gate with a flag at every 10th stage.
- Clouds that drift across the map (none with reduced motion or battery saver).

## 3. Small touches and speed

- Preload the 3D pictures a screen will need, so nothing pops in late: a stage's obstacles and what
  they turn into, the win screen's trophy and stars, and the worlds either side on the map.
- While a piece is dragged, a balloon it would pop wobbles with a violet ring.
- The map's "Next" goal wraps to two lines on small phones instead of being cut short.
- Version 1.4.0 (versionCode 6), with Play release notes in docs/RELEASE.md.
