# Block Forge: notes for the next round (not started)

Reported from the phone on 1.2.0. Nothing below has been changed yet.

## 1. Music volume is not consistent
Sometimes it seems muted, sometimes it's too loud.

What the code shows (`src/AudioEngine.ts`):
- **Music stops and doesn't come back.** Leaving the app, pulling down the notification shade, or anything else that takes focus calls `suspendForBackground()`, which stops the music. `resumeFromBackground()` never starts it again. Unmuting with the speaker button doesn't restart it either. Going back to Home after a game leaves it silent, because the menu music only starts on the very first tap.
- **Loudness jumps.** The game music adds layers as the board fills or combos build: bass only, then a loud kick (gain 0.6), then a harsh square-wave snare, then an arpeggio, then a tension pulse. The square and sawtooth themes are much louder than the sine ones. The intensity level is never reset when the music restarts.
- **Pumping.** The master compressor (threshold -24 dB, ratio 12) pushes the music down hard on every sound effect, then lets it back up.

Planned fix:
- Remember which music should be playing, and start it again after focus returns, after unmuting, and on Home.
- Lower and even out the layer volumes, and quieten the square and sawtooth themes.
- Reset the intensity when the music starts.
- Use a gentler compressor.

## 2. Text overlaps
- On a tray piece, the "Rare" label and the "No fit" label sit on top of each other.
- The top-right "Fast play ×1.5" box wraps onto three lines at 360dp wide.

## 3. Store appears twice
Store is already in the bottom bar. Remove the Store tile from Home's Quick actions, and move the weekly "New stock" dot onto the Store tab in the bottom bar.
