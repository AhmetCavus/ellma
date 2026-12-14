# Tasks

## 1. Colour rule in shared

- [x] 1.1 Add `focusColors(run, goals, tasks): GoalColor[]` to `shared/src/views.ts` and export it from `shared/src/index.ts` (single focus by `taskId`/`goalId`, multiple focus in `taskIds` order, steps without a goal and unknown goals dropped, colours deduplicated by first appearance, empty list for "apple accent"); verify that `npm run check` passes for `shared`
- [x] 1.2 Cover `focusColors` in `shared/tests/views.test.ts` with the spec scenarios (single step, goal without step, two colours in order, shared colour, steps of one goal, some steps without a goal, five colours, free focus, multiple focus without goals); verify that `npm test` passes in `shared`

## 2. Focus page wiring

- [x] 2.1 In `web/src/pages/FocusPage.tsx`, compute the colours with `focusColors` for the running or paused focus, replace `Outcome.color` with `colors: GoalColor[]` (stored when the session stops), and pick the background colours from the run, else the outcome; verify that the success screen apple still shows the goal apple for a single goal and `AppleMark` otherwise
- [x] 2.2 Render the ambient layer as one wash element plus 6 field slots (8 when there are more than 6 colours), each with an inline `--field` set to `colors[i % n]` (or `var(--apple)` when empty), and set `--focus-tint` to the first colour or the apple accent; verify in the browser that a single, a multiple and a free focus give the expected `--field` values

## 3. Ambient styles

- [x] 3.1 Rewrite the "Focus mode: blurred ambience" section of `web/src/styles.css`: register `--field`, `--focus-tint` and the shade with `@property` (`<color>`, about 1.6 s transition); make each field an oversized `radial-gradient(closest-side, …, transparent)` with its own `color-mix` shade, position and size for slots 1–8, and remove `filter: blur` and the fixed amber and leaf mixes; verify in the browser that a "teal" focus shows only teal shades in light and dark themes
- [x] 3.2 Add the low-opacity conic wash under the fields, turned with `transform: rotate` over 120 s or more; verify in the browser that the gaps between fields are filled without hard edges
- [x] 3.3 Give each field a 3–4 waypoint keyframe path (translate and scale, `ease-in-out`, `alternate`), durations with no common factor and negative delays; verify by watching a running focus for several minutes that there is no visible jump, restart or flicker
- [x] 3.4 Set field opacities per theme (lower in dark mode) and keep the paused state (desaturated, dimmed, animations paused); verify that pausing and resuming continues from the same position and that the panel text stays legible with dark theme and an amber plus leaf mix

## 4. New ticker pieces

- [x] 4.1 Add the eight goal variants (`apple` … `slate`) and the four time-of-day variants (`dawn`, `drift`, `dusk`, `late`) to `VARIANTS` in `docs/sound/compose-ticker.py`, changing only the existing parameters, and update its docstring; verify that the script runs for every variant and rejects an unknown one
- [x] 4.2 Render the 12 pieces, level each to −24 LUFS and save them as `web/public/sounds/ticker-<name>.mp3`; verify with a loudness meter (for example `ffmpeg -af ebur128`) that each is at −24 LUFS ±1
- [x] 4.3 Listen to all 16 pieces and get the user's approval of the 12 new ones (design 8c, distinct from each other); re-render any piece the user rejects

- [x] 4.4 Make the composer calmer (design 8a): add the "ka" syllable and the "ci-ki ka-ki" bar, per-variant key and chord progression with soft chords, the brown-noise bed, and tempos of 60–84 bpm for all 16 variants; verify that every variant renders and that a spectrum check shows nothing significant below 120 Hz
- [x] 4.5 Re-render and level all 16 pieces (replacing the four originals and the 12 new ones) to −24 LUFS ±1; verify with `ebur128`

- [x] 4.6 Rework the composer to design 8b (sparse phrase with rests, clicks below 4 kHz, tuned "ca", minor chords, 58–72 bpm); verify that every variant renders, averages at most about four clicks per bar, and has almost no energy below 120 Hz or above 4 kHz
- [x] 4.7 Re-render and level all 16 pieces to −24 LUFS ±1, and lower `AMBIENCE_LEVEL` to 0.3 in `web/src/lib/sound.ts`; verify with `ebur128` and `npm run check`

- [x] 4.8 Rebuild the composer to design 8c (recorded clocks, drum kit and percussion; sections, fills and swing), add `fetch-samples.sh`, `render-all.sh` and a source list, render all 16 pieces as `clock-<variant>.mp3`; verify levels with `ebur128` and that bars repeat less than in the former pieces
- [x] 4.9 Replace the knocking hits with a soft tik-tak (no clock-case thump, rim clicks or tom fills; softer hand drums) and re-render all 16 pieces; verify that the clocks' 120–900 Hz energy drops by about 10 dB and levels stay at −24 LUFS ±1

## 5. Playlist rule in shared

- [x] 5.1 Create `shared/src/soundtrack.ts` with `FocusTrack`, `tracksForHour`, `openingTrack` (moved from `web/src/lib/sound.ts`, extended with the new time-of-day pieces) and `nextFocusTrack(state, goalColors, hour, random)`, and export it from `shared/src/index.ts`; verify that `npm run check` passes
- [x] 5.2 Add `shared/tests/soundtrack.test.ts` covering the focus-soundtrack scenarios (free focus at night, single goal alternation, two goals in order, shared colour, no repeat across a reshuffle, at least three pieces per time of day) with a seeded `random`; verify that `npm test` passes in `shared`
- [x] 5.3 Add `copy.focus.scenes` labels for the 12 new pieces in `en` and `de`; verify that the locale key test passes

## 6. Goal-aware focus sound

- [x] 6.1 In `web/src/lib/sound.ts`, map every `FocusTrack` to its file, remove the moved functions, and drive `startAmbience(goalColors)` with `nextFocusTrack`, applying changed colours from the next piece; verify that `npm run check` passes for `web`
- [x] 6.2 Pass the session's `focusColors` from `useFocusAmbience` (`web/src/lib/presence.ts`) and its caller; verify in the browser (Network panel) that a "sky" focus loads `clock-sky.mp3` first, then a time-of-day piece, and no other pieces in advance
- [x] 6.4 Make the Focus Mode track label a button that calls a new `skipAmbienceTrack()` in `sound.ts` (fade out, start the next piece, reuse an already scheduled next piece); verify in the browser that clicking it changes the playing piece and the label within a second, and that Enter on the focused label does the same
- [x] 6.5 Update the AGENTS.md focus sound paragraph and the `focus-sound-taste` description in the composer docstring for the calmer style (ka-ki, chords, noise bed) and the skip button; verify the text matches the code
- [x] 6.3 Update the focus sound paragraph in `AGENTS.md` and the comment in `sound.ts` (16 pieces, goal pieces, alternation); verify that the text matches the code

## 7. Integration checks

- [ ] 7.1 Check the focus-ambience scenarios end to end in the browser: picker to start fades from apple to the goal colour; a multiple focus over two goals shows both colours and keeps them on the success screen; with `prefers-reduced-motion: reduce` emulated the background is still and in its colours
- [ ] 7.2 Check the sound end to end: a multiple focus over two goals plays goal pieces and time-of-day pieces alternately with the right label; muting and the "focus sound" switch silence every piece; pause and resume keep the goal piece first
- [x] 7.3 Check performance in Chrome DevTools (Performance panel, a running focus for 30 s): animation runs on the compositor, with no repeated full-screen paints
- [x] 7.4 Run `npm run check`, `npm test` and `npm run build` from the repository root (shared built first) and verify that all three pass
