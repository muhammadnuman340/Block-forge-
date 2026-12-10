# Block Forge: notes from the phone on 1.2.0 (done 10 Dec 2026)

All three items below are fixed, plus two more from the same round: Puzzle lab has 30 puzzles
(was 10) and the Campaign obstacles are no longer flat. Details and measurements are in
`docs/GAME-PLAN.md`, "Notes round from the phone"; `src/__tests__/next-fixes.test.ts` covers each one.

## 1. Music volume is not consistent (done)
Sometimes it seemed muted, sometimes too loud.

What the code showed (`src/AudioEngine.ts`):
- **Music stopped and didn't come back.** Leaving the app or pulling down the notification shade
  stopped the music and nothing started it again; nor did unmuting, or going back to Home.
- **Loudness jumped.** Each intensity layer added a lot (a loud kick, a harsh square snare), the
  square and sawtooth themes were much louder than the sine ones, and the intensity was never reset.
- **Pumping.** The compressor (threshold −24 dB, ratio 12) pushed the music down on every sound.

What changed:
- The engine remembers which music should be playing and starts it again when the app comes back,
  after unmuting, when the music slider goes up, and on Home. A tap also brings it back.
- Layer and theme levels were measured and evened out: from calm to full is now 3–4 dB (was up to
  19 dB) and the themes are within 0.6 dB of each other (were 18 dB apart).
- The intensity resets whenever the music starts.
- A gentler compressor (threshold −14 dB, ratio 3).

## 2. Text overlaps (done)
- "No fit" now sits under the tray piece; the "Rare" label stays at the top.
- The top-right chip shows "×1.5" on one line on narrow phones (the words stay for screen readers).

## 3. Store appears twice (done)
The Store tile left Home's Quick actions. The weekly "New stock" dot is on the Store tab in the
bottom bar.
