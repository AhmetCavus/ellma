# Spec Delta

## Purpose

Defines how Focus Mode's background looks and moves, so the screen carries the colours of the goals being worked on and stays calm, smooth and accessible.

## ADDED Requirements

### Requirement: Background uses the focused goal's colour
When the focus belongs to one goal, every colour field of the Focus Mode background SHALL be drawn from that goal's colour (lighter and darker shades of it allowed). Colours of other goals or fixed accent colours SHALL NOT appear in the background.

#### Scenario: Single step of a goal
- **WHEN** the user focuses on a step whose goal has the colour "teal"
- **THEN** the background shows only shades of the goal colour "teal"

#### Scenario: Focus on a goal without a step
- **WHEN** the user starts a focus for a goal with the colour "plum" and no step
- **THEN** the background shows only shades of the goal colour "plum"

### Requirement: Multiple focus mixes its goals' colours
When a multiple focus covers steps from more than one goal, the background SHALL show each distinct goal colour as its own colour field, and the fields SHALL blend into each other where they meet. Colours SHALL NOT be averaged into a single colour. Each distinct colour SHALL appear once, in the order the steps are focused.

#### Scenario: Two goals with different colours
- **WHEN** the user runs a multiple focus with one step of an "apple" goal and one step of a "sky" goal
- **THEN** the background shows an "apple" field and a "sky" field that blend where they meet

#### Scenario: Goals sharing a colour
- **WHEN** the user runs a multiple focus with steps from two different goals that both have the colour "leaf"
- **THEN** the background looks the same as a single focus on a "leaf" goal

#### Scenario: Steps of one goal
- **WHEN** the user runs a multiple focus with three steps of the same "amber" goal
- **THEN** the background looks the same as a single focus on that "amber" goal

#### Scenario: Some steps without a goal
- **WHEN** the user runs a multiple focus with one step of an "indigo" goal and one step without a goal
- **THEN** the background shows only shades of the goal colour "indigo"

#### Scenario: Many goals
- **WHEN** the user runs a multiple focus with steps from five goals that each have a different colour
- **THEN** every one of the five colours appears in the background

### Requirement: Focus without a goal keeps the apple accent
When no focused step belongs to a goal, the background SHALL use Ellma's apple accent colour.

#### Scenario: Free focus
- **WHEN** the user starts a free focus without a step or goal
- **THEN** the background shows shades of the apple accent colour

#### Scenario: Multiple focus without goals
- **WHEN** the user runs a multiple focus whose steps all have no goal
- **THEN** the background shows shades of the apple accent colour

### Requirement: Background moves smoothly and continuously
While a focus is running, the background SHALL be made of several layered gradient fields that drift slowly and continuously. The motion SHALL have no visible jumps, loop seams or flicker, and SHALL stay slow enough not to draw attention away from the panel.

#### Scenario: Running focus
- **WHEN** a focus has been running for several minutes
- **THEN** the gradient fields keep drifting without a visible jump or restart

### Requirement: Colour changes are gradual
When the background's colours change while Focus Mode is open, they SHALL fade from the old colours to the new ones instead of switching at once.

#### Scenario: Starting a focus from the picker
- **WHEN** the user picks a "sky" step on the Focus Mode start screen and starts the focus
- **THEN** the background fades from the apple accent to "sky"

### Requirement: Pause cools and holds the background
While a focus is paused, the background SHALL stay in its colours but desaturated and dimmed, and its motion SHALL hold still. On resume it SHALL return to full colour and continue moving from where it stopped.

#### Scenario: Pausing and resuming
- **WHEN** the user pauses a running focus and later resumes it
- **THEN** the background dims and stops while paused, then brightens and moves on from the same position after resuming

### Requirement: Finished focus keeps its colours
The success screen after stopping a focus SHALL keep the colours the focus had, including the mix of a multiple focus.

#### Scenario: Finishing a multiple focus
- **WHEN** the user stops a multiple focus over an "apple" goal and a "teal" goal
- **THEN** the success screen's background still shows the "apple" and "teal" fields

### Requirement: Reduced motion shows a still background
When the user's system asks for reduced motion, the background SHALL show the same colours and gradients without any movement or animated colour change.

#### Scenario: Reduced motion
- **WHEN** the user has `prefers-reduced-motion: reduce` set and opens a focus on a "leaf" goal
- **THEN** the background shows still "leaf" gradients

### Requirement: Panel content stays readable
The background SHALL NOT reduce the readability of the focus panel: the clock, step titles and buttons SHALL keep sufficient contrast in light and dark themes for every goal colour and every mix.

#### Scenario: Dark theme with a bright mix
- **WHEN** the dark theme is active and a multiple focus mixes "amber" and "leaf"
- **THEN** the clock and buttons on the panel remain as legible as on a single "slate" focus
