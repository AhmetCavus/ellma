# Spec Delta

## ADDED Requirements

### Requirement: Ambient sounds

Focus Mode SHALL offer these ambient sounds: waterfall, snowfall, monsoon, light rain, spring birds, relaxing waves, forest stream, wind in the trees, campfire, summer night, calm tones and singing bowls. None SHALL contain a beat, a clock or drums.

#### Scenario: Choosing from the list

- **WHEN** the user opens the list of sounds during a focus
- **THEN** all twelve sounds are listed by name in the user's language

### Requirement: The person chooses the sound

The chosen sound SHALL be remembered on the device and play in every later focus, whatever its goals and the time of day. Before any choice it SHALL be the waterfall.

#### Scenario: Choice is kept

- **WHEN** the user chooses "Campfire", ends the focus, reloads and starts a focus on another goal
- **THEN** the campfire plays

### Requirement: Sound follows the session

The sound SHALL fade in when a focus starts or resumes and fade out when it is paused or ends. It SHALL loop without an audible gap and go on in a hidden tab and on ellma's other pages while the focus runs.

#### Scenario: Pause and resume

- **WHEN** the user pauses a focus and resumes it
- **THEN** the sound fades out and the same sound fades in again

### Requirement: Sounds come without downloads

The ambient sounds SHALL play without loading audio files from ellma or another service.

#### Scenario: Starting a focus

- **WHEN** a focus starts with any sound
- **THEN** the browser requests no audio file

## MODIFIED Requirements

### Requirement: Focus sound plays softly

The focus sound SHALL stay in the background: all sounds SHALL play at a similar, low level, no louder on average than the former pieces, and without sudden loud peaks.

#### Scenario: Starting a focus

- **WHEN** the focus sound starts
- **THEN** it fades in to the low level, and the starting sound stays audible over it

### Requirement: Existing sound switches still apply

The focus sound SHALL keep obeying the per-device "focus sound" switch and the mute button in Focus Mode, for every sound.

#### Scenario: Focus sound switched off

- **WHEN** the focus sound switch is off and the user starts a focus on a goal
- **THEN** no ambient sound plays

### Requirement: Clicking the track label switches the piece

While the focus sound plays, Focus Mode SHALL offer a button for the next sound beside the list. Going to the next sound or choosing one SHALL blend from the current sound into the new one. After the last sound the first SHALL follow.

#### Scenario: Next sound

- **WHEN** the waterfall plays and the user presses "next sound"
- **THEN** it blends into the snowfall and the list shows "Snowfall"

#### Scenario: Keyboard

- **WHEN** the user tabs to the button and presses Enter
- **THEN** the next sound starts as with a click

## REMOVED Requirements

### Requirement: Pieces are funky, relaxed and made of real recordings

**Reason**: Generated ambient sounds replace the pieces.
**Migration**: None; the pieces are kept in `docs/sound/retired`.

### Requirement: One piece per goal colour

**Reason**: The person chooses the sound.
**Migration**: None.

### Requirement: Eight time-of-day pieces

**Reason**: The person chooses the sound.
**Migration**: None.

### Requirement: Free focus plays the time-of-day rotation

**Reason**: There is no playlist any more; the chosen sound plays on.
**Migration**: None.

### Requirement: Goal focus opens with the goal's piece and alternates

**Reason**: There is no playlist any more; the chosen sound plays on.
**Migration**: None.

### Requirement: Track label names every piece

**Reason**: The list of sounds names the current one.
**Migration**: None.

### Requirement: Pieces load only when played

**Reason**: Nothing is downloaded.
**Migration**: None.

### Requirement: A watch leads with three figures in turn

**Reason**: Ambient sounds have no rhythm.
**Migration**: None.

### Requirement: Bass and drums stay behind the watch

**Reason**: Ambient sounds have no instruments playing along.
**Migration**: None.

### Requirement: Ticks are clean recordings of real watches

**Reason**: There are no ticks any more.
**Migration**: None.

### Requirement: Updated pieces reach returning users

**Reason**: There are no cached audio files any more.
**Migration**: None.
