# Focus sound

The 16 focus pieces in `web/public/sounds` are arranged by `compose-ticker.py` from recordings of real clocks and drums.

```bash
docs/sound/fetch-samples.sh <folder>   # once: downloads the recordings (curl, ffmpeg)
docs/sound/render-all.sh <folder>      # renders, levels to −24 LUFS and writes the MP3 files (python3 with numpy, ffmpeg)
```

Browsers keep the files for a week. When the pieces change noticeably, give them new file names (`trackFile` in `web/src/lib/sound.ts` and `render-all.sh`).

## Recordings

None of them needs attribution; they are listed so the licences can be checked.

| Sound | Source | Licence |
| --- | --- | --- |
| Mantel clock | [Clock ticking.ogg](https://commons.wikimedia.org/wiki/File:Clock_ticking.ogg) | Public domain |
| Alarm clock | [Alarm clock ticking.ogg](https://commons.wikimedia.org/wiki/File:Alarm_clock_ticking.ogg) | Public domain |
| Watch | [Watch tick.ogg](https://commons.wikimedia.org/wiki/File:Watch_tick.ogg) | CC0 |
| Winding (a ratchet) | [Versilian Community Sample Library](https://github.com/sgossner/VCSL) | CC0 |
| Drum kit, hand percussion | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) | CC0 |

`retired/` keeps the earlier pendulum pieces.
