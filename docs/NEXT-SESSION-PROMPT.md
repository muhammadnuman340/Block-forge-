# Prompt for the next session

Copy everything below the line into a new chat. Change the choices under "My choices" first if
you want something other than the recommended ones.

---

Continue work on Block Forge (NumanX Edition) in the GitHub repo muhammadnuman340/Block-forge-.
Do NOT touch the numanx-experiments repo.

Start from the branch `claude/upgrade-dynamic` (1.2.0, open as PR #5, not merged). It has all the
work so far. Stack: React 19 + Vite 6 + Tailwind 4 + Capacitor 8 (Android), an offline-only
block puzzle game.

Read these first:
- `docs/PLAN-NEXT-ROUND.md`: the plan to build in this session. I approve it.
- `docs/VOICEOVER-SCRIPT.md`: the voice lines (18 used now, 22 new ones to wire in).
- `DESIGN.md` and `docs/GAME-PLAN.md`: the rules and everything done so far.

## My choices

1. Level picking: Plan A. The game picks the next stage or puzzle in order, and there is no
   picker. After 3 losses on a stage the game makes an easier version. Puzzle lab shows a hint
   after 2 failed tries. When everything is cleared, the game picks the stages with the fewest
   stars. The Campaign map is a progress view only.
2. New obstacles: Crate, Bomb and Vine. A bomb at 0 turns the 8 squares around it to stone; it is
   not game over. Crates come from world 3, bombs from world 7, vines from world 11.
3. Levels: Campaign 400 stages (40 worlds), Puzzle lab 100 puzzles (new tiers Master 31–65 and
   Genius 66–100). Puzzles 1–30 and stages 1–200 keep their numbers, so progress stays valid.
4. Logo: draw 3 ideas as pictures first (bolder blocks, block anvil, block letter B), send them to
   me, and wait for my pick before rebuilding the icons.

## Build in this order

Make a task list first. Check, commit and push after each step, and send me screenshots, so I can
stop you after any step.

1. Top bar: Settings visible on phones (it is `hidden sm:flex` in `src/game/TopHud.tsx` today).
   Pause and Mute on the left, Settings on the right. No boxes around text or numbers: score,
   Best, rank, goal, moves and the Power meter (`OverdriveMeterBar` in `src/game/GameVfx.tsx`,
   used in `src/GameBoard.tsx`) become plain text with thin bars. Must fit 360 × 640.
2. The game picks the levels: `CampaignMap` (`src/game/CampaignMap.tsx`) loses `onSelect`, the
   puzzle picker in `src/GameModesSystem.tsx` goes, the end screen in `src/game/GameOverlays.tsx`
   offers Next stage and Try again only.
3. Obstacles: feel first (own sounds in `src/AudioEngine.ts`, haptics, "+120" pops, a shake for 3+
   breaks that stops with Reduce motion and Battery saver, richer art in `src/index.css`, goal line
   counts by type), then Crate, Bomb and Vine in `src/GameEngine.ts` (cell values next to
   STONE 97, ICE 98, CRACKED_ICE 96; update `checkLines`, `findBrokenObstacles`,
   `countObstacles`, `sanitizeSessionGrid` and saved games). Show a one-time card when each new
   type first appears.
4. More levels: `CAMPAIGN_STAGE_COUNT` 400 with 20 new world names (listed in the plan); stages
   1–200 keep their goals and difficulty. Puzzle lab to 100 with a generator script plus the
   solver; every puzzle solvable on 6, 8 and 10, and piece order must matter in the hard tiers.
   `src/__tests__/campaign.test.ts` (bot plays every stage) and the puzzle test must cover all.
5. Mode upgrades from the plan's table (Classic milestones and mid-game new best, Zen without a
   score, Blitz time bonus and 10-second warning, Campaign world and boss cards, Daily last-7
   row, Puzzle lab Undo), and the 22 new voice lines added to `src/voiceClips.ts` and
   `docs/VOICE-LINES.md`.
6. Logo: 3 pictures, then after my pick rebuild everything with `docs/LOGO.md`'s command.

Ship it as 1.3.0, versionCode 5.

## Rules (NumanX)

- Colours only from the tokens in `src/index.css`; never hard-code hex in .ts or .tsx files (a
  test checks). The secondary families sky, coral, violet, mint and tangerine each have a fixed
  meaning (DESIGN.md); yellow means selected, active or hero only.
- Sentence case, no exclamation marks in UI text (voice lines may have them).
- Text at least 13px, touch targets at least 44px.
- Rounded corners only with the token classes (rounded-cell, nx-sm, btn, card, panel, board,
  pill, full). No Tailwind `duration-*` classes; use the motion tokens.
- Every label must match what the code does. No invented numbers, no fake online features.
- Keep my progress: cleared stages, solved puzzles, stars and best scores stay. Saved games must
  still load.

## How to test (lessons from earlier sessions)

- Use the production build: `npx vite build && npx vite preview --port 4173`. Do not run two
  Vite dev servers at once; they share `node_modules/.vite` and break with invalid hook calls.
- Playwright pages need `bypassCSP: true` to inject axe-core (the app's CSP blocks inline
  scripts). Keep axe-core and test scripts in the scratchpad, not in the project.
- The How to play card covers the board in a new game: click "Skip".
- Night UI: set localStorage `nx_opt_appearance` to `night`.
- Campaign progress keys: `nx_campaign_stage`, `nx_campaign_completed_N`; Puzzle lab:
  `nx_puzzle_stage`, `nx_puzzle_solved_N`; a saved campaign game: `savedSession_level_8`.
- Screenshots for me at deviceScaleFactor 2.
- Use the Read and Grep tools to read files, not `head` or `cat` in Bash.
- `gh api` (REST) works for PRs; GraphQL does not.

## Before finishing each step

Run `npx tsc --noEmit`, `npm test` and `npx vite build`, then `npx cap copy android`.
Check the changed screens at 390 × 844 and 360 × 640, day and night, with Playwright and axe.
Update `DESIGN.md` and `docs/GAME-PLAN.md` when a rule or the content changes.
Commit with clear messages and push the branch. Update the PR description.
Ask me before merging into main, deploying anything, building restore, or adding any network
feature.
