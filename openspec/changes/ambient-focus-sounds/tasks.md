# Tasks

## 1. Sounds

- [ ] 1.1 Replace the playlist in `shared/src/soundtrack.ts` with the twelve sounds, their order and a check for stored values, with tests; verify that `npm test` passes
- [ ] 1.2 Add the twelve scenes and the loop renderer to `web/src/lib/`; verify in the browser for each: level, peak, loop seam, spectrum and rendering time
- [ ] 1.3 Drive the chosen sound from the session (`lib/presence.ts`), store it in `lib/settings.ts`, and blend on change; verify start, pause, resume, next, choose, mute and reload in the browser, and that no audio file is requested
- [ ] 1.4 Move the pieces, the composer and its scripts to `docs/sound/retired`, drop the `/sounds/` rule from `docker/nginx.conf`, and update `docs/sound/README.md`; verify that nothing refers to the old paths and `npm run verify:infrastructure` passes

## 2. Aurora

- [ ] 2.1 Bring llmon's aurora to `FocusAurora.tsx` with ellma's colours, and the night sky fallback to `styles.css`; verify in the browser one goal, several goals, no goal, no WebGL
- [ ] 2.2 Add the cues, the slow paused state and the motion switch; verify in the browser each cue, pause, motion off, and reduced motion with and without the switch
- [ ] 2.3 Make Focus Mode dark; verify that a light-theme user gets the light theme back on leaving

## 3. Texts

- [ ] 3.1 Update the EN/DE copy with the sound names, controls, account and storage texts; verify that the locale key test passes
- [ ] 3.2 Update `AGENTS.md` and `README.md`; verify that they match the code

## 4. Integration checks

- [ ] 4.1 Verify text contrast of at least 4.5:1 at the peak of a wave of light, on desktop and 360 px wide
- [ ] 4.2 Run `npm run check`, `npm test`, `npm run build` and `npm run verify:infrastructure`; verify that all pass
- [ ] 4.3 Let the user listen to all twelve sounds in the app; verify that the user accepts them

## Workflow follow-up

- Archive `enhanced-focus-mode` and then `focus-aurora-watch-ticks` before this change, because it modifies their specs.
