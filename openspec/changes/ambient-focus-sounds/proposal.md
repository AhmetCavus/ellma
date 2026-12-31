# Proposal

## Why

Rhythmic pieces keep asking for attention; for long, quiet work a steady natural sound is easier to forget about. llmon's Focus already has generated ambient sounds and a livelier aurora, and ellma should feel the same. ellma's aurora moves so slowly that it reads as a still picture and does not answer what the person does.

## What Changes

**Sound**

- The 16 watch, bass and drum pieces are replaced by twelve ambient sounds: waterfall, snowfall, monsoon, light rain, spring birds, relaxing waves, forest stream, wind in the trees, campfire, summer night, calm tones and singing bowls.
- As in llmon, the sounds are generated in the browser and loop without a gap: no downloads, no licences.
- The person chooses the sound in Focus Mode or goes to the next one. The choice is remembered on the device and applies to every focus. Goals and the time of day no longer decide what plays.

**Background**

- llmon's aurora replaces the current one: folded curtains with vertical rays and depth over a night sky with stars. It flows visibly and starts in the goals' colours.
- It answers the person: starting, resuming and finishing a focus send a wave of light across the sky, and a step ticked in a multiple focus sends a shooting star.
- While paused it dims and slows down instead of freezing.
- A button turns the motion on or off. Until it is used, the system's reduced motion setting decides.
- Focus Mode is always dark; the chosen theme stays as it is everywhere else.

Out of scope: a volume control, mixing several sounds, recorded sounds, and changes to the action and notification sounds.

## Capabilities

### New Capabilities

<!-- None. -->

### Modified Capabilities

- `focus-ambience`: look and pace of the aurora, reactions, pause, motion switch, dark stage.
- `focus-soundtrack`: ambient sounds chosen by the person replace the pieces and their playlist.

Both capabilities come from `enhanced-focus-mode` and `focus-aurora-watch-ticks`, which are merged but not archived. Archive those two first, in that order.

## Impact

- `shared/src/`: `soundtrack.ts` becomes the list of sounds and their order; EN/DE copy including the storage texts; tests.
- `web/src/`: `FocusAurora`, `FocusPage`, `AccountPage` copy, `lib/sound.ts`, `lib/presence.ts`, `lib/settings.ts`, `lib/preferences.tsx`, new sound modules, styles.
- `web/public/sounds/` and `docs/sound/`: the pieces and the composer move to `docs/sound/retired/`; the web image gets about 38 MB smaller. `docker/nginx.conf` loses the `/sounds/` rule.
- `AGENTS.md`, `README.md`.
- No API or data change and no new dependency.
