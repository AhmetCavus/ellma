#!/usr/bin/env bash
# Downloads the recordings that compose-ticker.py plays and converts them to 44.1 kHz WAV.
# All of them are CC0, so the finished pieces are free to ship (see README.md).
#
#     docs/sound/retired/watch/fetch-samples.sh <folder>
#
# Needs curl and ffmpeg. The folder is not part of the repository; about 90 MB.
set -euo pipefail

out=${1:?usage: fetch-samples.sh <folder>}
mkdir -p "$out/raw" "$out/wav"
out=$(cd "$out" && pwd)

kit=https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples
bass=https://raw.githubusercontent.com/sfzinstruments/karoryfer.black-and-blue-basses/6e7d674cdb41be7a54dbccb15472401ad01099b9/Samples/darkblack/reg
freesound=https://cdn.freesound.org/previews

list=$(mktemp)
add() { printf '%s %s\n' "$1" "$2" >>"$list"; } # name in our set, address

# The watch: Freesound's public preview, because the original needs a login. Same licence.
add watch.mp3 "$freesound/439/439638_4535165-hq.mp3"

# Electric bass, held notes. Its file names sound an octave lower: number 40 plays MIDI 28.
notes=(c db d eb e f gb g ab a bb b)
for number in $(seq 40 72); do for r in 1 2 3; do
  add "ebass_${number}_r$r.wav" "$bass/darkblack_${notes[number % 12]}$((number / 12 - 1))_mf_rr$r.wav"
done; done

# Drum kit, middle microphone (and the kick's own microphone)
for v in 1 2 3; do for r in 1 2 3 4; do
  add "kick_v${v}_r$r.flac" "$kit/mid/kick/mid_kick_snoff_vl${v}_rr$r.flac"
  add "kickclose_v${v}_r$r.flac" "$kit/kickmic/kick/kickmic_kick_snoff_vl${v}_rr$r.flac"
done; done
for v in 1 2 3 4 5 6 8 9 10 11 12 13 14 15 16; do
  add "snare_v${v}_r1.flac" "$kit/mid/snare/mid_snare_center_vl$v.flac"
done

# Hand percussion, middle microphone
for r in 1 2 3 4 5 6; do
  add "conga_v1_r$r.wav" "$kit/perc/mid/conga/Conga_22_HitN_1_50_rr${r}_Mid.wav"
  add "conga_v2_r$r.wav" "$kit/perc/mid/conga/Conga_22_HitN_51_100_rr${r}_Mid.wav"
  add "congamute_v1_r$r.wav" "$kit/perc/mid/conga/Conga_17_HitHM1_1_70_rr${r}_Mid.wav"
  add "tumba_v1_r$r.wav" "$kit/perc/mid/tumba/Tumba_24_HitN_41_70_rr${r}_Mid.wav"
  add "bongohigh_v1_r$r.wav" "$kit/perc/mid/bongoh/BongoH_Hit1_v1_rr${r}_Mid.wav"
  add "bongolow_v1_r$r.wav" "$kit/perc/mid/bongol/BongoL_Hit1_v1_rr${r}_Mid.wav"
  add "shakedown_v1_r$r.wav" "$kit/perc/mid/shaker/LShaker_Shake1D_rr${r}_Mid.wav"
  add "shakeup_v1_r$r.wav" "$kit/perc/mid/shaker/LShaker_Shake1U_rr${r}_Mid.wav"
done

while read -r name address; do
  [ -s "$out/raw/$name" ] || printf 'url = "%s"\noutput = "%s"\n' "$address" "$out/raw/$name"
done <"$list" >"$list.curl"
if [ -s "$list.curl" ]; then
  curl --fail --silent --show-error --location --retry 3 --parallel --parallel-max 6 \
    --user-agent "audio-fetch/1.0" --config "$list.curl"
fi
rm -f "$list" "$list.curl"

for file in "$out"/raw/*; do
  name=$(basename "${file%.*}")
  [ -s "$out/wav/$name.wav" ] ||
    ffmpeg -nostdin -v error -i "$file" -ar 44100 -ac 2 -c:a pcm_s16le "$out/wav/$name.wav"
done
echo "$(ls "$out/wav" | wc -l) recordings in $out/wav"
