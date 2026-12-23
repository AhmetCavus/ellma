# Spec Delta

## ADDED Requirements

### Requirement: A watch leads with three figures in turn
Every focus sound piece SHALL be led by a watch that plays three figures in turn, with three clearly different ticks: "ci ci ca ca ci ci ca, ce ce, ce ce", "ca ca ci ci ca ca ce, ci ci, ci" and "ce ci ca ca ce ci ca, ca ca, ca". Each figure SHALL play twice, then a short, funky drum break SHALL answer, and the next figure SHALL follow. After the third figure the first SHALL return.

#### Scenario: One round
- **WHEN** a piece plays one round
- **THEN** one figure is heard twice, followed by one bar of drum break, and then the next figure starts

### Requirement: Bass and drums stay behind the watch
Bass and drums SHALL follow the rhythm of the figures and stay behind the watch. Pieces SHALL NOT contain a chord or melody instrument.

#### Scenario: Band in the background
- **WHEN** bass and drums play together with the watch
- **THEN** the figures stay clearly audible in the foreground and the bass and drums fall on its steps

### Requirement: Ticks are clean recordings of real watches
Every clock tick in a focus sound piece SHALL come from a recording of a real watch or clock whose tick stands at least 45 dB above the recording's own background noise. Ticks SHALL be short, soft and free of audible hiss, static or abrupt cut-offs, and SHALL NOT sound wooden or like knocking.

#### Scenario: Watch playing alone
- **WHEN** a piece plays an opening in which only the watch sounds
- **THEN** each tick is a clear, soft watch tick with silence between the ticks, without a burst of static

#### Scenario: Watch with the drums
- **WHEN** the watch plays over the drum kit
- **THEN** the ticks blend into the groove and do not stand out as sharp or noisy

### Requirement: Updated pieces reach returning users
When the focus sound pieces change, a returning user SHALL hear the new pieces in the next session that loads the updated app, even if the browser still holds the previous ones.

#### Scenario: Returning user
- **WHEN** a user whose browser has stored the previous pieces opens the updated app and starts a focus
- **THEN** the new pieces play
