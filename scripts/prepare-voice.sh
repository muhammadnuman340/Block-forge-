#!/usr/bin/env bash
# Turn raw announcer recordings into game-ready clips.
#
#   scripts/prepare-voice.sh <folder with raw recordings>
#
# Each raw file must be named after its line id (good-move.m4a, great.wav, ...; any format ffmpeg
# reads). Output goes to src/assets/voice/<id>.mp3: mono, 44.1 kHz, 96 kbps, silence trimmed from
# both ends, loudness evened out so every line plays at the same volume. Needs ffmpeg.
set -euo pipefail

in_dir="${1:?usage: scripts/prepare-voice.sh <folder with raw recordings>}"
out_dir="$(cd "$(dirname "$0")/.." && pwd)/src/assets/voice"
mkdir -p "$out_dir"

ids="good-move great excellent brilliant awesome-cross nice-combo unbelievable-combo perfect
nice-comeback legendary-clear combo-rising unstoppable legendary game-over victory
achievement-unlocked daily-mission-complete voice-active
stage-clear three-stars new-world boss-stage out-of-moves puzzle-solved try-again times-up
ten-seconds time-bonus new-best power-full ice-cracked stone-smashed all-obstacles crate-opened
bomb-warning vines-growing daily-streak welcome-back take-your-time milestone"

trim='silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03'
filter="highpass=f=80,${trim},areverse,${trim},areverse,loudnorm=I=-16:TP=-1.5:LRA=7,afade=t=in:d=0.005"

done_count=0
for id in $ids; do
  src="$(find "$in_dir" -maxdepth 1 -type f -name "${id}.*" | head -n 1)"
  if [ -z "$src" ]; then
    echo "missing  $id"
    continue
  fi
  ffmpeg -hide_banner -loglevel error -y -i "$src" -af "$filter" -ac 1 -ar 44100 -b:a 96k "$out_dir/${id}.mp3"
  secs="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out_dir/${id}.mp3")"
  printf 'ok       %-24s %.2fs\n' "$id" "$secs"
  done_count=$((done_count + 1))
done
echo "$done_count clips written to src/assets/voice"
