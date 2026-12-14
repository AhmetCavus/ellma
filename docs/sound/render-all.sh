#!/usr/bin/env bash
# Renders all 16 focus pieces, levels them to -24 LUFS and writes them as MP3.
#
#     docs/sound/render-all.sh <sample folder> [output folder, default web/public/sounds]
#
# Needs python3 with numpy and ffmpeg. Fetch the samples first with fetch-samples.sh.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
samples=${1:?usage: render-all.sh <sample folder> [output folder]}/wav
out=${2:-$here/../../web/public/sounds}
mkdir -p "$out"

for variant in day bright deep night dawn drift dusk late \
  apple amber leaf teal sky indigo plum slate; do
  name=clock-$variant
  wav=$(dirname "$samples")/$name.wav
  python3 "$here/compose-ticker.py" "$samples" "$wav" "$variant"
  loudness=$(ffmpeg -nostdin -hide_banner -nostats -i "$wav" -af ebur128 -f null - 2>&1 |
    awk '$1 == "I:" { value = $2 } END { print value }')
  gain=$(awk -v value="$loudness" 'BEGIN { print -24 - value }')
  ffmpeg -nostdin -v error -y -i "$wav" -af "volume=${gain}dB" -map_metadata -1 \
    -c:a libmp3lame -b:a 112k -f mp3 - >"$out/$name.mp3"
done
