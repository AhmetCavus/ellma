# Tasks

## 1. Clean watch ticks

- [x] 1.1 In `docs/sound/fetch-samples.sh`, fetch the watch, the electric bass and the drums, and list sources and licences in `docs/sound/README.md`; verify that a fresh fetch into an empty folder succeeds and that each source states CC0
- [x] 1.2 In `docs/sound/compose-ticker.py`, play the three figures in turn on the watch with bass and drums following and a one-bar drum break as the answer (design 1); verify by measurement that the rendered ticks match the figures and that "ci", "ce" and "ca" differ clearly
- [x] 1.3 Make the composer measure the watch recording and stop below 45 dB (design 2); verify that it accepts the new recording and rejects the old alarm clock
- [x] 1.4 Let the user listen and choose the reference piece; verify that the user names it
- [x] 1.5 Render all 16 pieces as `web/public/sounds/watch-<variant>.mp3`, remove the `clock-*` files, and update `render-all.sh`, `trackFile` in `web/src/lib/sound.ts` and the sound paragraph in `AGENTS.md`; verify −24 LUFS ±1 with `ebur128`, that every `FocusTrack` has a file, and that `npm run check` passes
- [ ] 1.6 Let the user hear the finished pieces in the app; verify that the user accepts them

## 2. Aurora background

- [x] 2.1 Add a function to `shared/src/views.ts` that spreads 1–8 focus colours in order over eight stops (an empty list means the apple accent), with tests in `shared/tests/views.test.ts` for one, two, five and eight colours; verify that `npm test` passes
- [x] 2.2 Create `web/src/components/FocusAurora.tsx` with the WebGL curtains, colour flow and OKLab interpolation (design 4); verify in the browser that a single goal shows only its shades, and that two and five goals show every colour in one aurora without blobs or grey transitions
- [x] 2.3 Add colour fades, theme changes, pause, hidden tab and reduced motion (design 5 and 6); verify in the browser that start fades from apple to the goal's colour, pause holds still and resume continues without a jump, and emulated reduced motion draws no further frames
- [x] 2.4 Add the still gradient fallback (design 7); verify in the browser with WebGL disabled that the gradient shows and the console has no error
- [x] 2.5 Use the component in `web/src/pages/FocusPage.tsx`, remove the old fields, wash, keyframes and unused `@property` rules from `web/src/styles.css`, and describe the aurora in `AGENTS.md`; verify that no unused selectors or variables remain and that the halo and apple glow still take the first colour

## 3. Integration checks

- [ ] 3.1 Check readability in the light and dark themes on desktop and phone sizes, with amber and leaf mixed as the hardest case; verify with screenshots that the clock and buttons stay legible
- [ ] 3.2 Run a multiple focus over two goals from start to success screen, including pause, resume, skip and mute; verify that sound order, labels and colours match the specs
- [ ] 3.3 Record a 30 s performance profile of a running focus; verify at most about 30 frames per second, no long tasks, and no drawing while paused or hidden
- [x] 3.4 Run `npm run check`, `npm test`, `npm run build` and `npm run verify:infrastructure`; verify that all pass

## Workflow follow-up

- Archive `enhanced-focus-mode` before archiving this change, because this change modifies its specs.
