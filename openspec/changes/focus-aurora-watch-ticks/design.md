# Design

## Context

See proposal.md for the motivation. Findings that shape the approach:

- **Ticks**: `compose-ticker.py` plays "ci" from a single 0.12 s watch recording and "ki", "tik" and "tak" from a faint alarm clock (peak 0.04). Measured between 500 Hz and 12 kHz, their ticks stand only 25 dB and 28 dB above the recording's noise. `cut()` brings every tick to full peak, which lifts the hiss as well, and the 50–120 ms window switches it on and off with each tick. That gating is the walkie-talkie effect.
- **Background**: `FocusAmbience` renders 6–8 `radial-gradient` spans over a conic wash. Each span has one colour, so a mix is a set of coloured discs.
- `ambientStyle()` writes the colours as CSS variables with an `@property` transition. `--focus-tint` also colours the halo and the apple glow.
- The Content Security Policy allows only the app's own scripts. `/sounds/` is cached for a week.
- The specs of `enhanced-focus-mode` are not archived yet, so `openspec/specs/` is empty.

## Goals / Non-Goals

**Goals:**
- A measurable rule for usable tick recordings, checked by the composer.
- One aurora for any number of colours.
- A low, bounded rendering cost during long sessions.

**Non-Goals:**
- No change to playlist, playback level or the skip button.
- No change to the panel, halo, apple, picker layout or goal colours.
- No user setting for the background.

## Decisions

### 1. The watch leads, the band follows
The user shaped this by listening to ten versions; the chosen reference is the "drum break" version of `day`.
- **Figures**, in even eighths; each is played twice (four bars), then a one-bar answer, then the next figure:
  1. `ci ci ca ca | ci ci ca – | ce ce – – | ce ce – –`
  2. `ca ca ci ci | ca ca ce – | ci ci – – | ci – – –`
  3. `ce ci ca ca | ce ci ca – | ca ca – – | ca – – –`
- **Watch**: [Freesound 439638](https://freesound.org/s/439638/) (CC0, 75 dB above its noise). The eight most compact and most similar ticks are used, at three speeds: "ce" as recorded, "ci" a little higher, "ca" lower. A band-pass from 1.2 to 7 kHz removes the body that sounds wooden.
- **Bass**: a fingered electric bass ([Black And Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses), CC0), low and plain, only on steps of the figures. Each note is tuned by measurement.
- **Drums**: kick on steps of the figures, snare on the backbeat. The figures share their rhythm, so the groove stays. The short kick does not ring.
- **Answer**: congas, bongos, kick and bass play three stabs together, then a light snare pick-up.
- All parts share timing, swing and room, with light compression, so they sound like one band.

Rejected while listening: the ci-ki groove on new watches, an even clock over the drums, chords on guitar, piano, harp or vibraphone, saxophone stabs, a leading bass, a double bass (its body hums at 62 Hz under every note), a lower-pitched table clock (wooden) and the synthesised ticks of the first ticker.

### 2. Cleanliness is enforced by the composer
`load_watch` compares the ticks with the level between them and stops with an error below 45 dB, because levelling a faint recording turns its hiss into bursts of static.

The room's echo is made of noise, so the ticks get less of it than the drums.

### 3. New file names
Pieces are saved as `watch-<variant>.mp3`, and `trackFile` follows. *Alternative*: a version query string, which hides in code which set is shipped.

### 4. Aurora as one WebGL fragment shader
A new `web/src/components/FocusAurora.tsx` renders one `<canvas>` with a small hand-written fragment shader:
- Three curtain layers: horizontal bands whose lower edge follows slow, layered noise, with fine vertical rays and a soft fade upwards.
- Colour comes from the horizontal position, shifted by the same noise: the goals' colours are spread along the curtain in order and interpolated smoothly. A single colour gets small lightness and hue shifts, so it does not look flat.
- Two colours blend widely and more colours more narrowly, so each stays visible without hard seams. Part of the saturation lost between opposite hues is put back.
- Interpolation happens in OKLab, so opposite colours such as apple and teal do not pass through grey-brown.

*Why*: curtains need a displaced edge and a colour that varies along it, which CSS gradients cannot express. *Alternatives*: skewed CSS gradient bands with masks (straight, repeating edges; large blurred layers are costly), an SVG turbulence filter (slow, drawn on the processor), a video (fixed colours), a 3D library (a dependency for one quad).

### 5. Bounded cost
The canvas renders at a reduced resolution (at most about 640 pixels on the long side) and is scaled up, which suits soft light. Frames are limited to 30 per second. Drawing stops while the tab is hidden, the focus is paused or reduced motion is on. Time advances only while drawing, with a capped step, so returning causes no jump. This replaces the earlier rule of no per-frame JavaScript: the script only sets a few numbers per frame.

### 6. Colours, states and themes
- Colours are read from the resolved `--goal-*` and `--apple` values and read again when the theme changes. On a change, the component fades from the old to the new colours over about 1.6 s; every colour list is first spread over eight stops, so lists of different lengths fade cleanly.
- Pause keeps the existing CSS (`saturate` and lower opacity on `.focus-ambient`) and freezes time. The success screen passes `outcome.colors` as today.
- Reduced motion draws one still frame, and again only when colours, theme or size change.
- Light themes blend the curtains over the background at lower opacity; dark themes are stronger. The aurora is brightest in the upper part and calm behind the panel, whose frosted surface stays.

### 7. Fallback
`.focus-ambient` keeps a still CSS background: a horizontal `linear-gradient` over the colours, masked to fade out. The canvas covers it once the first frame is drawn. If WebGL is missing, the shader fails or the context is lost, the canvas is removed and the gradient stays.
The conic wash, the field spans, their keyframes and the `--focus-1` … `--focus-8` `@property` rules are removed. `--focus-tint` stays.

### 8. Colour stops are a pure function
Spreading 1–8 colours over the eight stops is logic, so it lives beside `focusColors` in `shared/src/views.ts` with tests.

## Risks / Trade-offs

- [The sound cannot be judged by measurement alone] → The user chose the reference by listening and hears the finished pieces in the app before release (tasks 1.5 and 1.6).
- [Battery use in long sessions] → Reduced resolution, 30 frames per second, no drawing when hidden or paused; check the frame cost in the browser.
- [The aurora distracts or lowers contrast] → Slow motion, low opacity behind the panel; check amber with leaf in the dark theme and the light theme by eye.
- [Freesound previews move or disappear] → The script fails clearly, and `README.md` names the sources; the rendered pieces are in the repository.
- [About 40 MB of new audio in the history] → Accepted; the repository already stores the pieces this way. The previous `clock-*` pieces are removed, since the history keeps them.

## Migration Plan

Rebuild `ellma-web`. To roll back, redeploy the previous image; the old pieces come with it.
