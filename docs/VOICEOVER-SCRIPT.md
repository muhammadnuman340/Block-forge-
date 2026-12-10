# Voiceover script: text for a voice generator

Copy these lines into a voice generator (an AI voice or text-to-speech tool) to make one audio file
per line. Each file is named after the line's id, for example `good-move.mp3`. How to get the
files into the game is at the end, and in `docs/VOICE-LINES.md`.

**Check the licence first.** The generator's terms must allow its audio to be used in an app you
publish and sell. Some free plans do not.

## Voice settings to give the generator

> Energetic, friendly game announcer. English. Bright and happy, like a sports commentator, but
> not shouting. Short and punchy: each line under 1.5 seconds. No music, no sound effects, no
> echo. The calm lines (game over, out of moves, try again, welcome back, take your time) are
> softer and slower.

Use the same voice and the same settings for every line, so they sound like one person.

## Part A: the 18 lines the game uses now

Make these first. Lines 1 to 9 are heard most.

| # | id (file name) | Text to speak | When the game says it |
| --- | --- | --- | --- |
| 1 | good-move | Good move! | Clear 1 line |
| 2 | great | Great! | Clear 2 lines |
| 3 | excellent | Excellent! | Clear 3 lines |
| 4 | brilliant | Brilliant! | Clear 4 or more lines |
| 5 | awesome-cross | Awesome cross! | Clear a row and a column with one piece |
| 6 | nice-combo | Nice combo! | Clear lines on 2 or 3 moves in a row |
| 7 | unbelievable-combo | Unbelievable combo! | Clear lines on 4 or more moves in a row |
| 8 | perfect | Perfect! | Clear the whole board |
| 9 | nice-comeback | Nice comeback! | Clear a line when the board was nearly full |
| 10 | legendary-clear | Legendary clear! | A power-up clears 4 or more lines |
| 11 | combo-rising | Combo rising! | Combo reaches 5 |
| 12 | unstoppable | Unstoppable! | Combo reaches 10 |
| 13 | legendary | Legendary! | Combo reaches 20 |
| 14 | game-over | Game over. | Game over (calm) |
| 15 | victory | Victory! | Stage or puzzle won |
| 16 | achievement-unlocked | Achievement unlocked! | An achievement unlocks |
| 17 | daily-mission-complete | Daily mission complete. | A daily mission is finished |
| 18 | voice-active | Voice active. | Moving the Voice slider in Settings |

## Part B: new lines (planned)

These go with the plan in `docs/PLAN-NEXT-ROUND.md`. The game starts using them only once that
plan is approved and built. Until then they are not played. You can make them now, so they are
ready. Lines 34 to 36 are needed only if those obstacles are chosen.

| # | id (file name) | Text to speak | When the game would say it |
| --- | --- | --- | --- |
| 19 | stage-clear | Stage clear! | A campaign stage is won |
| 20 | three-stars | Three stars! | A stage is won with 3 stars |
| 21 | new-world | New world! | The first stage of a new world starts |
| 22 | boss-stage | Boss stage. Good luck. | A boss stage starts |
| 23 | out-of-moves | Out of moves. | A stage or puzzle is lost on moves (calm) |
| 24 | puzzle-solved | Puzzle solved! | A puzzle is solved |
| 25 | try-again | Try again. | A puzzle is not solved (calm) |
| 26 | times-up | Time's up! | Blitz clock reaches 0:00 |
| 27 | ten-seconds | Ten seconds left! | Blitz clock reaches 0:10 |
| 28 | time-bonus | Time bonus! | Blitz adds seconds for a big clear |
| 29 | new-best | New best score! | You pass your best score during a game |
| 30 | power-full | Power meter full! | The power meter fills |
| 31 | ice-cracked | Ice cracked! | First ice of a stage cracks |
| 32 | stone-smashed | Stone smashed! | 3 or more obstacles break with one move |
| 33 | all-obstacles | All obstacles broken! | The last obstacle on the board breaks |
| 34 | crate-opened | Crate opened! | A crate breaks and gives its coins |
| 35 | bomb-warning | Watch the bomb! | A bomb has 3 moves left |
| 36 | vines-growing | The vines are growing. | Vines spread for the first time in a stage |
| 37 | daily-streak | Daily streak! | You play the daily challenge on a new day in a row |
| 38 | welcome-back | Welcome back. | The game opens after a day or more away (calm) |
| 39 | take-your-time | Take your time. | A Zen game starts (calm) |
| 40 | milestone | Milestone! | Every 5,000 points in Classic |

## All texts, one per line

For generators that take a plain list. The order is the same as the tables (1 to 40).

```text
Good move!
Great!
Excellent!
Brilliant!
Awesome cross!
Nice combo!
Unbelievable combo!
Perfect!
Nice comeback!
Legendary clear!
Combo rising!
Unstoppable!
Legendary!
Game over.
Victory!
Achievement unlocked!
Daily mission complete.
Voice active.
Stage clear!
Three stars!
New world!
Boss stage. Good luck.
Out of moves.
Puzzle solved!
Try again.
Time's up!
Ten seconds left!
Time bonus!
New best score!
Power meter full!
Ice cracked!
Stone smashed!
All obstacles broken!
Crate opened!
Watch the bomb!
The vines are growing.
Daily streak!
Welcome back.
Take your time.
Milestone!
```

## Getting the files into the game

1. Name each file after its id: `good-move.mp3`, `great.mp3`, and so on. Any format works (mp3,
   m4a, wav, ogg).
2. Send them to me in a session, or upload them to `src/assets/voice/` on GitHub (Add file →
   Upload files).
3. `scripts/prepare-voice.sh <folder>` trims silence and makes every line equally loud.
4. A line without a file uses the phone's text-to-speech, so you can add files a few at a time.
