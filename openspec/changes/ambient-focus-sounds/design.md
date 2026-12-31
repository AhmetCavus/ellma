# Design

## Context

ellma's focus sound is a playlist of MP3 files scheduled ahead (`lib/sound.ts`, `shared/src/soundtrack.ts`); its aurora is an earlier version of the one llmon now has. llmon's approach is described in its changes `focus-aurora` and `focus-atmosphere`. In ellma a session runs across pages, so sound belongs to `EllmaProvider`, not to the Focus page.

## Goals / Non-Goals

**Goals:** the same result as in llmon, fitted to ellma's settings, sessions and multiple focus.

**Non-Goals:** a package shared by both apps. The two copies may drift; a shared one can follow when a third app needs it.

## Decisions

**1. Sounds are generated, not recorded.** Each is rendered once with `OfflineAudioContext` into a one-minute loop whose end is blended into its start, then played by one looping node. Nothing is scheduled while it plays, so hidden tabs with throttled timers are safe. Recordings would sound more natural, birds and fire above all, but need licensed files of several MB; one can replace a generated loop later without touching the rest.

**2. Only the last loop is kept.** A loop takes about 15 MB. Pausing and resuming reuses it, changing the sound renders a new one while the old one plays on.

**3. One sound, chosen by the person.** `settings.focusSound` holds it. The goal- and time-based playlist goes, because an ambient sound is meant to stay. A native select lists the sounds, since twelve are too many to step through; a button goes to the next one.

**4. The mute button stays the only on/off switch.** llmon has play, pause and mute because its timer is separate from its sound. In ellma the session drives the sound and `settings.ambience` already is the switch.

**5. Levels.** Each loop is scaled to its own average and a common peak limit, then played through one low gain, so the result is about as loud as the former pieces.

**6. The aurora is llmon's.** It marches through the height of the curtains, adds light in linear colour, lowers its resolution on slow devices and takes cues. The goal's colour sets the hue; lightness and a minimum of saturation are fixed, so slate still gives light.

**7. Cues come from state, not from buttons.** A changed active session is a start or resume, a saved outcome is the finish, and a higher number of ticked steps is a tick. So a focus controlled by voice gets the same answers.

**8. The motion choice wins over the system's.** `settings.focusMotion` is unset, on or off. Remote desktops and energy settings often ask for reduced motion unasked; everyone else gets a way to stop the movement. Other animations keep following the system.

**9. Dark stage.** The Focus page asks `PreferencesProvider` for the dark theme while it is mounted; the stored choice is untouched.

**10. Denser panel.** llmon's aurora is much brighter than the former one, so the panel covers more of it and muted texts are lighter; otherwise small texts fall below the required contrast during a wave of light.

**11. Nothing is deleted.** The MP3 pieces and the composer move to `docs/sound/retired`.

## Risks / Trade-offs

- [Generated birds, fire and crickets can sound artificial] → Measured for level, seam and spectrum; the user listens before the merge, and single sounds can be swapped.
- [Rendering delays the first sound] → Measured; it runs off the main thread except for the noise buffers.
- [More work for the graphics chip] → Up to 960 pixels on the long side, 30 frames per second, lower when frames come late.
- [Light-theme users get a dark Focus Mode] → Same decision as in llmon.
