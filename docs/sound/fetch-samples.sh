#!/usr/bin/env bash
# Downloads the recordings that compose-ticker.py plays and converts them to 44.1 kHz WAV.
# All of them are CC0 or public domain, so the finished pieces are free to ship (see README.md).
#
#     docs/sound/fetch-samples.sh <folder>
#
# Needs curl and ffmpeg. The folder is not part of the repository; about 60 MB.
set -euo pipefail

out=${1:?usage: fetch-samples.sh <folder>}
mkdir -p "$out/raw" "$out/wav"
out=$(cd "$out" && pwd)

kit=https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples
vcsl=https://raw.githubusercontent.com/sgossner/VCSL/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e
commons=https://upload.wikimedia.org/wikipedia/commons

list=$(mktemp)
add() { printf '%s %s\n' "$1" "$2" >>"$list"; } # name in our set, address

# Clocks
add clock_mantel.ogg "$commons/5/56/Clock_ticking.ogg"
add clock_alarm.ogg "$commons/8/8b/Alarm_clock_ticking.ogg"
add clock_watch.ogg "$commons/a/a3/Watch_tick.ogg"
ratchet="$vcsl/Idiophones/Struck%20Idiophones/Ratchet"
add wind_v1_r1.wav "$ratchet/Ratchet2_Crank_v1_rr1_Mid.wav"
add wind_v1_r2.wav "$ratchet/Ratchet2_Crank_v1_rr2_Mid.wav"

# Drum kit, middle microphone (and the kick's own microphone)
for v in 1 2 3; do for r in 1 2 3 4; do
  add "kick_v${v}_r$r.flac" "$kit/mid/kick/mid_kick_snoff_vl${v}_rr$r.flac"
  add "kickclose_v${v}_r$r.flac" "$kit/kickmic/kick/kickmic_kick_snoff_vl${v}_rr$r.flac"
  add "hat_v${v}_r$r.flac" "$kit/mid/hh/mid_hh_closed_vl${v}_rr$r.flac"
done; done
for r in 1 2 3 4; do
  add "half_v1_r$r.flac" "$kit/mid/hh/mid_hh_half_vl1_rr$r.flac"
  add "half_v2_r$r.flac" "$kit/mid/hh/mid_hh_half_vl2_rr$r.flac"
  add "ride_v1_r$r.flac" "$kit/mid/flatride/mid_flatride_ride_vl1_rr$r.flac"
done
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
  add "cowbell_v1_r$r.wav" "$kit/perc/mid/cowbell/Cowbell1_Normal_v1_rr${r}_Mid.wav"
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
