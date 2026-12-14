# Proposal

## Why

Focus Mode's background is three soft colour fields drifting behind a frosted panel. Only the first field takes the goal's colour; the other two are always mixed with amber and leaf. A multiple focus (two or more steps, often from different goals) gets no goal colour at all and falls back to the apple accent. The screen should feel like the goal you are working on, and a parallel focus should show every goal it serves.

The focus sound has the same gap. Four ticker pieces rotate by time of day for every session, whatever goal is being worked on, so long sessions repeat quickly and the sound says nothing about the goal.

## What Changes

**Background**
- The focus background becomes a richer, smoothly animated gradient: more layered colour fields, slow continuous motion with no visible loop seams, and gentle colour transitions when the focus changes (start, pause, resume, finish).
- The background takes its colours only from the focused goals' colours (`GOAL_COLORS`), in place of the fixed amber and leaf mixes.
- A multiple focus whose steps belong to different goals shows a mix: each distinct goal colour flows through the background as its own field, blending where the fields meet (not one averaged colour, which would turn muddy).
- A focus with no goal (free focus, or a multiple focus whose steps have no goal) keeps the apple accent as today.
- The success screen after a session keeps the same colours, so a finished multiple focus also ends in its goals' mix.
- Paused focus keeps its current behaviour: the light cools (desaturates) and the motion holds still.
- Reduced motion stays respected: with `prefers-reduced-motion` the gradient is shown still, with the same colours.

**Focus sound**
- Eight new ticker pieces, one per goal colour, each with its own character (key, tempo, click tone, room).
- All 16 pieces (the four existing ones included) become funky but relaxed: the ci-ki groove on recorded clocks over a recorded drum kit, arranged in sections so it does not get monotonous. No synthesised sounds, chords, bass or melody.
- Four more time-of-day pieces, so free focus rotates through eight pieces instead of four.
- A focus on a goal opens with that goal's piece, and goal pieces then alternate with time-of-day pieces. A multiple focus over several goals takes their pieces in turn, in the same order as the background colours. Free focus keeps the time-of-day rotation.
- The track label in Focus Mode names every new piece in English and German, and clicking it switches to the next piece at once, with a short fade.

## Capabilities

### New Capabilities
- `focus-ambience`: how Focus Mode's background looks and moves: which colours it uses for single, multiple and free focus, how it animates, and how it reacts to pause, finishing and reduced motion.
- `focus-soundtrack`: which focus sound pieces exist and in which order a session plays them, for goal, multiple and free focus.

### Modified Capabilities
<!-- None: there are no specs yet. -->

## Impact

- `shared/src/`: a small pure function that derives the ordered, deduplicated list of goal colours for a focus, and the playlist rule (moved from `web/src/lib/sound.ts`) that uses these colours, both with tests in `shared/tests/`. Copy: new `copy.focus.scenes` labels in `en` and `de`.
- `web/src/pages/FocusPage.tsx`: passes the colour list to the background (CSS custom properties) instead of one `--focus-tint`; keeps the colours for the success screen of a multiple focus.
- `web/src/styles.css`: the "Focus mode: blurred ambience" section is rewritten (fields, gradients, keyframes, colour transitions); the halo and apple glow keep using a primary tint.
- `web/src/lib/sound.ts`, `web/src/lib/presence.ts`: the focus sound receives the session's goal colours and follows the new playlist.
- `docs/sound/compose-ticker.py`: 12 new variants. `web/public/sounds/`: 12 new MP3 files (about 1 MB each, loaded only when played). AGENTS.md's description of the focus sound is updated.
- No API, data model or legal-text changes (the pieces are composed for the app and served from it). No new dependencies.
