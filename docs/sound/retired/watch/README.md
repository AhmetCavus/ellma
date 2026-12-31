# Watch pieces (retired)

The 16 former focus pieces in this folder were arranged by `compose-ticker.py` from recordings of a real wristwatch, an electric bass and drums.

The watch leads with three figures in turn. Each plays twice, a short drum break answers, and the next one follows; after the third it starts again. Bass and drums play along in the background.

1. ci ci ca ca ci ci ca, ce ce, ce ce
2. ca ca ci ci ca ca ce, ci ci, ci
3. ce ci ca ca ce ci ca, ca ca, ca

```bash
docs/sound/retired/watch/fetch-samples.sh <folder>   # once: downloads the recordings (curl, ffmpeg)
docs/sound/retired/watch/render-all.sh <folder>      # renders, levels to −24 LUFS and writes the MP3 files (python3 with numpy, ffmpeg)
```

## Recordings

None of them needs attribution; they are listed so the licences can be checked.

| Sound                     | Source                                                                                     | Licence |
| ------------------------- | ------------------------------------------------------------------------------------------ | ------- |
| Watch                     | [Watch Ticking, Freesound 439638](https://freesound.org/s/439638/)                         | CC0     |
| Electric bass             | [Black And Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses) | CC0     |
| Drum kit, hand percussion | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums)                     | CC0     |

The watch recording is Freesound's public MP3 preview, because the original needs a login.

A tick is brought to full level, and the hiss of its recording with it. Hiss that switches on and off with every tick sounds like a walkie-talkie, so `compose-ticker.py` stops when a watch recording's ticks stand less than 45 dB above its noise.
