# Announcer voice lines: what to record

The game plays a recorded clip for each line below when the clip is in `src/assets/voice/`.
A line without a clip uses the device's text-to-speech, and if the device has none (likely in the
Android app) only a short tone plays. You can add clips a few at a time; each one starts working
on its own. A two-part line such as "Great! Nice comeback!" plays two clips one after the other.

## The lines

Record the words exactly as written. The file name is the id plus the file's own ending, for
example `good-move.m4a`.

| # | Say | File name | When the game says it |
| --- | --- | --- | --- |
| 1 | Good move! | good-move. | Clear 1 line |
| 2 | Great! | great. | Clear 2 lines |
| 3 | Excellent! | excellent. | Clear 3 lines |
| 4 | Brilliant! | brilliant. | Clear 4 or more lines |
| 5 | Awesome cross! | awesome-cross. | Clear a row and a column with one piece |
| 6 | Nice combo! | nice-combo. | Clear lines on 2 or 3 moves in a row |
| 7 | Unbelievable combo! | unbelievable-combo. | Clear lines on 4 or more moves in a row |
| 8 | Perfect! | perfect. | Clear the whole board |
| 9 | Nice comeback! | nice-comeback. | Clear a line when the board was nearly full (follows the line above) |
| 10 | Legendary clear! | legendary-clear. | A power-up clears 4 or more lines |
| 11 | Combo rising! | combo-rising. | Combo reaches 5 |
| 12 | Unstoppable! | unstoppable. | Combo reaches 10 |
| 13 | Legendary! | legendary. | Combo reaches 20 |
| 14 | Game over. | game-over. | Game over |
| 15 | Victory! | victory. | Stage or puzzle won |
| 16 | Achievement unlocked! | achievement-unlocked. | An achievement unlocks |
| 17 | Daily mission complete. | daily-mission-complete. | A daily mission is finished |
| 18 | Voice active. | voice-active. | Moving the Voice slider in Settings |

Lines 1 to 9 are heard most; record those first. Menu tab names (Settings → Display and access →
Menu voice cues) change with the menu, so they stay with text-to-speech.

## How to record

- **Room:** a quiet, soft room (a bedroom with curtains is better than a kitchen or bathroom).
  Turn off fans and the air conditioner.
- **Phone:** any voice recorder app. Hold the phone about a hand's width (15–20 cm) from your
  mouth, a little to the side so breath does not hit the microphone. Keep the same distance for
  every line.
- **Voice:** bright and happy, like a sports commentator, but not shouting. Smile while you
  speak; it can be heard. Keep each line short, under 1.5 seconds. "Game over." can be calm.
- **Takes:** say each line 3 times with a short pause between, then keep the best one. One file
  per line, named as in the table.
- **No music or other sounds** in the background: the game adds its own.
- **Your own voice only.** Do not use clips from other games, videos or voice apps unless their
  licence allows use in a published app.

## Getting the clips into the game

1. Put the raw files in one folder (any format: m4a, mp3, wav, ogg).
2. Send them to me in a session, or upload them to the repository folder `src/assets/voice/`
   on GitHub (Add file → Upload files).
3. Run `scripts/prepare-voice.sh <folder>`. It trims the silence at both ends, evens out the
   volume so every line sounds equally loud, and saves `src/assets/voice/<id>.mp3`. It needs
   ffmpeg. Remove the raw files from `src/assets/voice/` afterwards so only the prepared mp3s
   are bundled.
4. Build as usual (`npm run build`, `npx cap copy android`). The clips are packed into the app;
   nothing is downloaded and nothing is recorded on players' phones, so the privacy policy does
   not change.

The Voice slider in Settings → Audio and controls sets the clip volume, and Streamer safe mode
still silences the announcer.
