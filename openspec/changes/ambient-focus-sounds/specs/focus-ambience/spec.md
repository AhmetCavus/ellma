# Spec Delta

## ADDED Requirements

### Requirement: Aurora answers the person

Starting, resuming and finishing a focus SHALL each send one wave of light across the aurora. Ticking a step of a multiple focus SHALL send one shooting star, and one SHALL pass now and then on its own. No reaction SHALL flash.

#### Scenario: Starting a focus

- **WHEN** the user starts a focus
- **THEN** a brighter wave of light crosses the sky within a few seconds

#### Scenario: Ticking a step

- **WHEN** the user ticks a step of a multiple focus
- **THEN** a shooting star crosses the sky; unticking it sends none

### Requirement: Motion switch

Focus Mode SHALL offer a button that turns the background's motion on or off. The choice SHALL be remembered on the device. Until the user chooses, the background SHALL move unless the system asks for reduced motion.

#### Scenario: Motion despite reduced motion

- **WHEN** the system asks for reduced motion and the user turns the motion on
- **THEN** the aurora moves, also after a reload

#### Scenario: Motion turned off

- **WHEN** the user turns the motion off during a focus
- **THEN** the aurora holds still and shows no reactions

### Requirement: Focus Mode is dark

Focus Mode SHALL use the dark theme whatever theme the user chose, and SHALL NOT change that choice.

#### Scenario: Light theme

- **WHEN** a user with the light theme opens Focus Mode and leaves it again
- **THEN** Focus Mode is dark and the other pages are light as before

## MODIFIED Requirements

### Requirement: Background uses the focused goal's colour

When the focus belongs to one goal, the aurora SHALL have that goal's hue at the lower edge of its curtains and MAY turn into a neighbouring hue higher up. Colours of other goals or fixed accent colours SHALL NOT decide any part of it.

#### Scenario: Single step of a goal

- **WHEN** the user focuses on a step whose goal has the colour "teal"
- **THEN** the curtains are teal at their lower edge and turn into a neighbouring hue above it

#### Scenario: Focus on a goal without a step

- **WHEN** the user starts a focus for a goal with the colour "plum" and no step
- **THEN** the curtains are plum at their lower edge

### Requirement: Background moves smoothly and continuously

The background SHALL show folded aurora curtains with vertical rays over a night sky with faint stars. It SHALL visibly move within a second, without jumps, loop seams or flicker. It SHALL draw nothing in a hidden tab. When the device draws it too slowly, its resolution SHALL be lowered.

#### Scenario: Running focus

- **WHEN** a focus has been running for several minutes
- **THEN** the curtains keep flowing without a visible jump or restart

#### Scenario: Hidden tab

- **WHEN** the user returns to Focus Mode after its tab was in the background
- **THEN** the aurora continues from where it was, without a jump

### Requirement: Pause cools and holds the background

While a focus is paused, the background SHALL dim and flow much more slowly. On resume it SHALL return to its full light and pace without a jump.

#### Scenario: Pausing and resuming

- **WHEN** the user pauses a running focus and later resumes it
- **THEN** the aurora dims and slows down, then brightens and flows on from the same position

### Requirement: Reduced motion shows a still background

When the user's system asks for reduced motion and the user has not turned the motion on, the background SHALL show a still aurora in the same colours, without movement, reactions or animated colour change.

#### Scenario: Reduced motion

- **WHEN** the user has `prefers-reduced-motion: reduce` set, has made no choice and opens a focus on a "leaf" goal
- **THEN** the background shows a still "leaf" aurora

### Requirement: Background works without graphics acceleration

When the browser cannot draw the aurora, the background SHALL show a night sky with a soft glow in the focused goals' colours, which drifts slowly while the motion is on. Focus Mode SHALL otherwise work unchanged.

#### Scenario: Graphics acceleration unavailable

- **WHEN** Focus Mode opens in a browser without usable graphics acceleration
- **THEN** the night sky with the glow shows and no error appears

### Requirement: Panel content stays readable

Text in Focus Mode SHALL keep a contrast of at least 4.5:1 over the aurora for every goal colour and every mix, also while a wave of light passes.

#### Scenario: Bright mix

- **WHEN** a multiple focus mixes "amber" and "leaf" and a wave of light passes
- **THEN** the clock, step titles and buttons stay legible
