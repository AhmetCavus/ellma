# Spec Delta

## MODIFIED Requirements

### Requirement: Background uses the focused goal's colour
When the focus belongs to one goal, the whole Focus Mode aurora SHALL be drawn from that goal's colour (lighter, darker and slightly shifted shades of it allowed). Colours of other goals or fixed accent colours SHALL NOT appear in the background.

#### Scenario: Single step of a goal
- **WHEN** the user focuses on a step whose goal has the colour "teal"
- **THEN** the aurora shows only shades of the goal colour "teal"

#### Scenario: Focus on a goal without a step
- **WHEN** the user starts a focus for a goal with the colour "plum" and no step
- **THEN** the aurora shows only shades of the goal colour "plum"

### Requirement: Multiple focus mixes its goals' colours
When a multiple focus covers steps from more than one goal, the goals' distinct colours SHALL follow one another along the same aurora curtains and flow into each other without hard edges, separate blobs or grey, muddy transitions. Colours SHALL NOT be averaged into a single colour. The colours SHALL appear in the order the steps are focused, and every one of them SHALL be visible on screen.

#### Scenario: Two goals with different colours
- **WHEN** the user runs a multiple focus with one step of an "apple" goal and one step of a "sky" goal
- **THEN** the background shows one aurora that flows from "apple" into "sky"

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
- **THEN** every one of the five colours appears in the aurora

### Requirement: Background moves smoothly and continuously
While a focus is running, the background SHALL show soft aurora curtains that wave and drift slowly and continuously. It SHALL NOT show round gradient fields. The motion SHALL have no visible jumps, loop seams or flicker, and SHALL stay slow enough not to draw attention away from the panel.

#### Scenario: Running focus
- **WHEN** a focus has been running for several minutes
- **THEN** the curtains keep waving without a visible jump or restart

#### Scenario: Hidden tab
- **WHEN** the user returns to Focus Mode after its tab was in the background
- **THEN** the aurora continues from where it was, without a jump

### Requirement: Finished focus keeps its colours
The success screen after stopping a focus SHALL keep the colours the focus had, including the mix of a multiple focus.

#### Scenario: Finishing a multiple focus
- **WHEN** the user stops a multiple focus over an "apple" goal and a "teal" goal
- **THEN** the success screen's aurora still flows through "apple" and "teal"

### Requirement: Reduced motion shows a still background
When the user's system asks for reduced motion, the background SHALL show a still aurora in the same colours, without any movement or animated colour change.

#### Scenario: Reduced motion
- **WHEN** the user has `prefers-reduced-motion: reduce` set and opens a focus on a "leaf" goal
- **THEN** the background shows a still "leaf" aurora

## ADDED Requirements

### Requirement: Background works without graphics acceleration
When the browser cannot draw the animated aurora, the background SHALL show a still, soft gradient in the focused goals' colours, and Focus Mode SHALL otherwise work unchanged.

#### Scenario: Graphics acceleration unavailable
- **WHEN** Focus Mode opens in a browser without usable graphics acceleration
- **THEN** the background shows a still gradient in the goals' colours and no error appears
