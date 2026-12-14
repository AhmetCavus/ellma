# Proposal

## Why

The focus sound is not ready for production: its main ticks sound like a noisy walkie-talkie. The watch and alarm clock recordings behind them are faint, so each tick carries its recording's hiss and is cut off with it, like a burst of static. The background has a problem too: its round gradient fields look like unrelated blobs as soon as a multiple focus mixes several goal colours.

## What Changes

**Focus sound**
- The old ticker groove is replaced by three figures that a real wristwatch plays in turn in the foreground: "ci ci ca ca ci ci ca, ce ce, ce ce", "ca ca ci ci ca ca ce, ci ci, ci" and "ce ci ca ca ce ci ca, ca ca, ca". Each plays twice, a one-bar drum break answers, and the next one follows.
- An electric bass and the drums play along in the background.
- The ticks come from a clean recording, instead of the hissing watch and alarm clock. They are short and soft, and not wooden.
- No audible hiss bursts around any tick: recordings must meet a measurable cleanliness limit before they are used.
- Grooves, tempos (now 68–92 bpm) and arrangement are new. Playlist and playback level stay as they are.
- All 16 pieces are rendered again under new file names, so browsers do not keep playing the cached ones.

**Background**
- The radial gradient fields and the turning wash are replaced by an aurora: soft curtains of light that wave slowly across the screen.
- A single goal's aurora shimmers in shades of its colour. With several goals, their colours follow one another along the same curtains and flow into each other, so a mix looks like one aurora.
- Gradual colour changes, pause, the success screen, reduced motion and readability keep working as today.

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `focus-ambience`: the background becomes an aurora, which changes how several colours are combined, how it moves and what stands still.
- `focus-soundtrack`: a watch leads with three figures in turn, bass and drums follow it, and ticks are clean recordings without hiss.

Both capabilities are introduced by the change `enhanced-focus-mode`, which is merged but not archived yet. It has to be archived before this one.

## Impact

- `docs/sound/`: `fetch-samples.sh` (sources), `compose-ticker.py` (clock voices), `render-all.sh` (file names), `README.md` (sources and licences).
- `web/public/sounds/`: 16 replaced MP3 files (about 40 MB; each is loaded only when played). `web/src/lib/sound.ts`: file names.
- `web/src/pages/FocusPage.tsx`, `web/src/styles.css` and a new aurora component in `web/src/components/`.
- `AGENTS.md`: focus sound and background description.
- No API, data, copy or legal-text changes, and no new dependency.
