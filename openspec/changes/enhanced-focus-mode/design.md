# Design

## Context

Focus Mode (`web/src/pages/FocusPage.tsx`) sets one custom property, `--focus-tint`, from the single goal's colour (or `var(--apple)`), and renders `.focus-ambient` with three `<span>` fields. In `web/src/styles.css` ("Focus mode: blurred ambience"), field 1 is the tint, while fields 2 and 3 are fixed mixes with `--goal-amber` and `--leaf`. Each field is a circle with `filter: blur(90px)` that moves with a single `to` keyframe (`alternate`, 26–38 s). A multiple focus sets `goal` to `undefined`, so it always shows the apple accent, and `Outcome.color` is `null` for it. Pause desaturates the layer and pauses the animations. A global `prefers-reduced-motion` rule turns off all animations and transitions. Goal colours are the eight `--goal-*` variables, which have separate light and dark values.

The focus sound (`web/src/lib/sound.ts`) plays four ticker pieces from `web/public/sounds`, rendered by `docs/sound/compose-ticker.py` (`day`, `night`, `bright`, `deep`; about 80 s each). `startAmbience()` opens with `openingTrack(hour)` and then shuffles `tracksForHour(hour)`. It is started by `useFocusAmbience` (`lib/presence.ts`) on any page while a session runs, and knows nothing about goals. `copy.focus.scenes` names each piece for the label in Focus Mode.

## Goals / Non-Goals

**Goals:**
- One pure, tested rule for which colours a focus shows (see specs/focus-ambience).
- A richer background that stays cheap: compositor-only motion, no per-frame JavaScript.
- Colour changes that fade instead of jumping.

**Non-Goals:**
- No change to the panel, the apple emblem's fill logic, the halo shape, the action and notification sounds or the sidebar `FocusBar`.
- No change to the sound's character: only new parameter sets for the existing ci-ki composer.
- No user setting for the background (no new storage, so no legal-text change).
- No new goal colours or changes to their values.

## Decisions

### 1. Colour rule in `shared`: `focusColors`
Add `focusColors(run, goals, tasks): GoalColor[]` to `shared/src/views.ts` (beside the other goal view helpers) and cover it in `shared/tests/views.test.ts`. It takes the goal of each focused step in `taskIds` order (or `taskId`/`goalId` for a single focus), drops steps without a goal and unknown goals, and deduplicates colours while keeping their first appearance. An empty list means "apple accent".
*Why*: the spec's ordering and deduplication rules are logic, and the project keeps such rules in `shared` with tests. *Alternative*: compute inline in `FocusPage`, which would leave the rule untested.

### 2. A fixed number of fields, filled cyclically
Render a fixed number of field slots: 6, or 8 when there are more than 6 colours (`GOAL_COLORS` has 8, so 8 slots are always enough). Slot *i* gets colour `colors[i % n]` through an inline `--field` custom property. Each slot also has a fixed shade in CSS (`color-mix` with white or with `--bg`, at different percentages), so one colour still gives light and dark variation, and every colour of a mix appears at least once.
*Why*: the layout (positions, sizes, motion paths) stays in CSS and stays stable when colours change, so a change only fades colours and the fields do not jump. *Alternative*: one span per colour, which gives too few fields for a single goal and moves the layout whenever the count changes.

### 3. Soft edges from gradients, not `filter: blur`
Each field becomes `radial-gradient(closest-side, var(--field-shade), transparent)` on an oversized element, instead of a solid circle with `blur(90px)`. A slowly rotating, very low-opacity wash (an oversized `conic-gradient` over the same colours, turned with `transform: rotate`) sits underneath and fills the gaps between fields, giving "more gradients" without hard edges.
*Why*: large blur filters are expensive to repaint, especially when colours transition. Gradients with transparent falloff look the same and only transforms animate. *Alternative*: animating gradient positions or angles through `@property`, which repaints every frame.

### 4. Smooth, seamless motion
Every field gets its own keyframe path with 3–4 waypoints (translate and scale), `ease-in-out`, `alternate`, and durations in seconds that share no factor (for example 23, 29, 31, 37, 41, 43, plus a 120 s+ rotation for the wash). `alternate` removes loop seams, and the unrelated durations keep the combined pattern from visibly repeating. Negative `animation-delay`s spread the fields out from the first frame.

### 5. Gradual colour changes through `@property`
Register `--field` (and the shade derived from it) with `@property { syntax: "<color>"; inherits: false }` and transition it over about 1.6 s. The primary tint `--focus-tint` (used by the halo and apple glow) becomes `colors[0]` or the apple accent and is registered the same way. Browsers without `@property` switch colours at once, which is an acceptable fallback.

### 6. Success screen keeps the colours
`Outcome` stores `colors: GoalColor[]` in place of `color`. The apple on the success screen keeps today's behaviour (the goal apple for a single goal, otherwise `AppleMark`); only the background uses the full list.

### 7. Pause, reduced motion and themes
Pause keeps today's mechanism (`saturate` and lower opacity on the layer, `animation-play-state: paused`), so resume continues from the same position. Reduced motion is covered by the existing global rule: fields rest at their first waypoint, still and in their colours. Field opacities are set per theme (lower in dark mode, where the `--goal-*` values are brighter), and the frosted panel stays as it is to keep contrast.

### 8. Twelve new ticker variants in the existing composer
Add 12 entries to `VARIANTS` in `docs/sound/compose-ticker.py`: eight goal variants named after the colours (`apple`, `amber`, `leaf`, `teal`, `sky`, `indigo`, `plum`, `slate`) and four time-of-day variants (`dawn` for morning, `drift` for afternoon, `dusk` for evening and `late` for night). They change only the existing parameters (`bpm` within about 80–106, `ci`/`ki`/`cik` click tones, `room`, `ticker` level, `pickup`, `seed`), so every piece keeps the ci-ki rhythm and nothing else. Each colour's character follows its look: warm, mid-tempo apple; light, quick sky; low and slow indigo and plum; dry slate. Render each piece, level it to −24 LUFS and save it as `web/public/sounds/ticker-<name>.mp3`, like the existing four.
*Why*: the composer already produces the approved sound; new parameter sets are the smallest step that cannot drift from it. *Alternative*: new instruments or textures per goal, which the user has turned down before.

### 9. Playlist rule moves to `shared`
Move `tracksForHour` and `openingTrack` from `web/src/lib/sound.ts` to a new `shared/src/soundtrack.ts` and add `nextFocusTrack(state, goalColors, hour, random)`. It returns the next piece and the new state (queue, previous piece, position in the goal colours, whether a goal piece is due). Tests in `shared/tests/soundtrack.test.ts` cover the spec scenarios with a seeded `random`. `FocusTrack` becomes the union of the time-of-day pieces and the goal colours. `sound.ts` keeps file names, loading and scheduling.
*Why*: the alternation and ordering rules are logic, and the project keeps such logic in `shared` with tests (as with `reminder.ts`). The web app has no test runner. *Alternative*: add the rule inside `startAmbience`, which leaves it untested.

Time of day after the change: morning `bright`, `dawn`, `ticker`; afternoon `ticker`, `drift`, `bright`, `deep`; evening and night `night`, `dusk`, `late`, `deep`. The opening pieces stay `bright`, `ticker` and `night`.

### 10. Goal colours reach the focus sound
`useFocusAmbience` gets the session's goal colours (from `focusColors`, decision 1) and passes them to `startAmbience`. If the colours change while the sound is playing (for example on resume), the new colours apply from the next piece, with no restart. Pieces still load lazily through the existing `recording()` cache.

## Risks / Trade-offs

- [Eight bright colours can look busy] → Shades are muted through `color-mix`, opacity is capped, and the panel's frosted glass sits between the background and the text. Check the worst cases (dark theme with amber, leaf and sky) by eye.
- [GPU cost on low-end devices from many large layers] → Only `transform` and `opacity` animate, use `will-change: transform`, keep the count at 6–8 fields plus one wash, and do not use `filter: blur`.
- [Mixed colours fading in different browsers] → Without `@property`, colours switch at once. No functional impact.
- [Colour-only meaning] → The background is decorative (`aria-hidden`); goal identity is still shown by the panel's goal tags.
- [Twelve pieces from one composer may sound too alike, or one may not match the approved taste] → Listen to each rendered piece before shipping. The user approves the set, and any piece can be re-rendered with new parameters without code changes.
- [About 12 MB more in the image] → Pieces load only when played and are cached by the browser. Size is acceptable for a self-hosted app.
- [Hearing the same goal piece every other slot in a long single-goal session] → Pieces are about 80 s with pauses between, so the goal piece returns roughly every three minutes, broken up by a rotating time-of-day piece.
