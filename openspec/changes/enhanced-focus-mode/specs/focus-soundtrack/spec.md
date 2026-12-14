# Spec Delta

## Purpose

Defines which pieces make up Focus Mode's background sound and the order a session plays them, so the sound follows the goals being worked on and long sessions stay varied.

## ADDED Requirements

### Requirement: Pieces are funky, relaxed and made of real recordings
Every piece SHALL play a "ci-ki" groove on recorded clocks over a recorded drum kit, with hand percussion as colour. No piece SHALL contain synthesised sounds, chords, bass, melody or a noise bed. Tempos SHALL stay between 76 and 102 bpm. All pieces SHALL be levelled alike (−24 LUFS).

#### Scenario: A piece is rendered
- **WHEN** a focus sound piece is rendered from the ticker composer
- **THEN** every sound in it comes from a CC0 or public-domain recording, little energy lies above 4 kHz, and it is levelled to −24 LUFS

#### Scenario: Not monotonous
- **WHEN** any piece plays from start to end
- **THEN** it moves through sections with different grooves, clock figures and instruments, with a fill or break between them, and no two-bar pattern loops through the whole piece

#### Scenario: Soft tik-tak
- **WHEN** a clock or the backbeat sounds in any piece
- **THEN** it is a soft "tik" or "tak" without a low, wooden knock

#### Scenario: All pieces share the style
- **WHEN** the user hears any of the 16 pieces
- **THEN** it has the same style, with its own tempo, swing, grooves and clock pitch

### Requirement: Focus sound plays softly
The focus sound SHALL play noticeably softer than the action and notification sounds' peak level, about 3.5 dB below the previous focus sound level.

#### Scenario: Starting a focus
- **WHEN** the focus sound starts
- **THEN** it fades in to the lowered focus sound level

### Requirement: One piece per goal colour
There SHALL be one goal piece for each goal colour, so each of the eight colours has its own distinct piece.

#### Scenario: Every colour has a piece
- **WHEN** a focus runs on a goal of any of the eight colours
- **THEN** a piece made for that colour is available

### Requirement: Eight time-of-day pieces
There SHALL be eight time-of-day pieces: today's four plus four new ones. Morning, afternoon and evening/night SHALL each have at least three pieces.

#### Scenario: Free focus in the afternoon
- **WHEN** a free focus runs in the afternoon for long enough to play several pieces
- **THEN** it rotates through at least three different afternoon pieces

### Requirement: Free focus plays the time-of-day rotation
A focus without goal colours SHALL open with the opening piece for its hour and then play that time of day's pieces in shuffled order, never the same piece twice in a row.

#### Scenario: Free focus at night
- **WHEN** the user starts a free focus at 22:00
- **THEN** the session opens with the night opening piece and continues with night pieces

### Requirement: Goal focus opens with the goal's piece and alternates
A focus with goal colours SHALL open with the piece of its first colour. After that, goal pieces and time-of-day pieces SHALL alternate. Goal pieces SHALL follow the colours in the same order as the background, starting again after the last.

#### Scenario: Single goal focus
- **WHEN** the user focuses on a step of a "teal" goal in the afternoon
- **THEN** the pieces play as: teal, an afternoon piece, teal, an afternoon piece, and so on

#### Scenario: Multiple focus over two goals
- **WHEN** the user runs a multiple focus over an "apple" goal and a "sky" goal, in that order
- **THEN** the pieces play as: apple, a time-of-day piece, sky, a time-of-day piece, apple, and so on

#### Scenario: Goals sharing a colour
- **WHEN** the user runs a multiple focus over two goals that are both "leaf"
- **THEN** the pieces play as for a single "leaf" goal

### Requirement: Track label names every piece
While the focus sound plays, Focus Mode SHALL show the name of the current piece, in the user's language, for every piece.

#### Scenario: Goal piece in German
- **WHEN** the German interface plays the "plum" goal piece
- **THEN** the track label shows that piece's German name

### Requirement: Clicking the track label switches the piece
While the focus sound plays, the track label in Focus Mode SHALL be a button. Activating it (by click, tap or keyboard) SHALL fade out the current piece within about half a second and start the next piece of the playlist, and the label SHALL name the new piece.

#### Scenario: Skipping a piece
- **WHEN** the "teal" goal piece is playing and the user clicks the track label
- **THEN** the piece fades out, the next piece of the playlist (a time-of-day piece) starts, and the label names it

#### Scenario: Skipping with the keyboard
- **WHEN** the user tabs to the track label and presses Enter
- **THEN** the next piece starts as with a click

### Requirement: Pieces load only when played
A piece SHALL be downloaded only when a session is about to play it, so adding pieces does not slow down opening the app or Focus Mode.

#### Scenario: Opening Focus Mode
- **WHEN** the user opens Focus Mode and starts a "sky" focus
- **THEN** only the pieces the session plays are downloaded, not all of them

### Requirement: Existing sound switches still apply
The focus sound SHALL keep obeying the per-device "focus sound" switch and the mute button in Focus Mode, for every piece.

#### Scenario: Focus sound switched off
- **WHEN** the focus sound switch is off and the user starts a focus on a goal
- **THEN** no piece plays
