"""
Composes ellma's "ticker" focus pieces: only the ci-ki rhythm, no bass, drums or melody.
Everything is synthesised here (no samples), so the pieces are ours to ship.

    python3 docs/sound/compose-ticker.py out.wav [day|night|bright|deep]

Variants: day (96 bpm), night (84 bpm, softer, more room), bright (104 bpm, crisper clicks
and a pickup ci) and deep (88 bpm, lower, rounder clicks).

The rhythm is a two-bar figure on sixteenths, written as it sounds:
    bar 1  ci-ki ci-ki ci-ki cik
    bar 2  ci-ki-cik  cik  cik  ci-ki-cik
"""

import sys
import wave

import numpy as np

RATE = 44100
VARIANT = next((arg.lstrip("-") for arg in sys.argv[2:]), "day")
VARIANTS = {
    "day": dict(bpm=96, seed=7, ci=9000, ki=4600, cik=7600, ticker=1.0, room=0.16, pickup=False),
    "night": dict(bpm=84, seed=23, ci=9000, ki=4600, cik=7600, ticker=0.8, room=0.22, pickup=False),
    "bright": dict(bpm=104, seed=11, ci=10200, ki=5200, cik=8400, ticker=1.0, room=0.14, pickup=True),
    "deep": dict(bpm=88, seed=31, ci=8400, ki=3800, cik=6400, ticker=0.9, room=0.2, pickup=False),
}
if VARIANT not in VARIANTS:
    raise SystemExit(f"unknown variant {VARIANT!r}; use one of {', '.join(VARIANTS)}")
V = VARIANTS[VARIANT]
BPM = V["bpm"]
BEAT = 60 / BPM
STEP = BEAT / 4
BAR = BEAT * 4
BARS = 32
SWING = 0.03 * STEP  # every second sixteenth comes a touch late
rng = np.random.default_rng(V["seed"])

length = int((BARS * BAR + 4) * RATE)
left = np.zeros(length)
right = np.zeros(length)


def place(sound: np.ndarray, at: float, gain: float, pan: float = 0.0) -> None:
    """Adds a mono sound at a time in seconds, panned -1 (left) … 1 (right)."""
    start = max(0, int(at * RATE))
    end = min(length, start + len(sound))
    if start >= length or end <= start:
        return
    piece = sound[: end - start] * gain
    left[start:end] += piece * np.sqrt((1 - pan) / 2)
    right[start:end] += piece * np.sqrt((1 + pan) / 2)


def times(seconds: float) -> np.ndarray:
    return np.arange(int(seconds * RATE)) / RATE


def band(signal: np.ndarray, low: float, high: float) -> np.ndarray:
    spectrum = np.fft.rfft(signal)
    freqs = np.fft.rfftfreq(len(signal), 1 / RATE)
    shape = np.exp(-0.5 * ((np.log(np.maximum(freqs, 1)) - np.log(np.sqrt(low * high))) / 0.35) ** 2)
    shape[(freqs < low * 0.5) | (freqs > high * 2)] = 0
    return np.fft.irfft(spectrum * shape, len(signal))


# ── The three syllables ──────────────────────────────────────────────────────────────
def hit(centre: float, decay: float, tone: float, tone_level: float, seconds: float) -> np.ndarray:
    t = times(seconds)
    noise = band(rng.standard_normal(len(t)), centre * 0.7, centre * 1.4)
    envelope = np.exp(-t / decay) * (1 - np.exp(-t / 0.0007))
    body = np.sin(2 * np.pi * tone * t) * np.exp(-t / (decay * 0.6)) * tone_level
    sound = noise / (np.abs(noise).max() + 1e-9) * envelope + body
    return sound / np.abs(sound).max()


CI = hit(centre=V["ci"], decay=0.018, tone=6200, tone_level=0.15, seconds=0.12)  # bright, airy
KI = hit(centre=V["ki"], decay=0.022, tone=2350, tone_level=0.45, seconds=0.12)  # woody, lower
CIK = hit(centre=V["cik"], decay=0.05, tone=3100, tone_level=0.35, seconds=0.25)  # the accent

# step → (sound, level, pan)
BAR_ONE = {0: "ci", 1: "ki", 4: "ci", 5: "ki", 8: "ci", 9: "ki", 12: "cik"}
BAR_TWO = {0: "ci", 1: "ki", 2: "cik", 5: "cik", 8: "cik", 12: "ci", 13: "ki", 14: "cik"}
SOUNDS = {"ci": (CI, 0.8, 0.35), "ki": (KI, 0.72, -0.3), "cik": (CIK, 1.0, 0.05)}


def ticker(bar: int, level: float) -> None:
    pattern = BAR_ONE if bar % 2 == 0 else BAR_TWO
    if V["pickup"] and bar % 4 == 3:
        pattern = {**pattern, 15: "ci"}  # a little lead-in to the next phrase
    for step, name in pattern.items():
        sound, gain, pan = SOUNDS[name]
        late = SWING if step % 2 else 0.0
        jitter = rng.normal(0, 0.003)
        velocity = gain * rng.uniform(0.85, 1.05) * (1.08 if step == 0 else 1.0)
        place(sound, bar * BAR + step * STEP + late + jitter, velocity * level, pan)


for bar in range(BARS):
    # The ci-ki all through, a little softer at the very start and end.
    ticker(bar, min(1.0, (bar + 1) / 2, (BARS - bar) / 2) * V["ticker"])


# ── A small room: a decaying-noise reverb, then gentle level ────────────────────────
def reverb(signal: np.ndarray, seconds: float, seed: int) -> np.ndarray:
    t = times(seconds)
    impulse = np.random.default_rng(seed).standard_normal(len(t)) * np.exp(-t / (seconds / 5))
    impulse = band(impulse, 400, 6000)
    impulse /= np.sqrt((impulse**2).sum())
    size = 1 << int(np.ceil(np.log2(len(signal) + len(impulse))))
    wet = np.fft.irfft(np.fft.rfft(signal, size) * np.fft.rfft(impulse, size), size)[: len(signal)]
    return wet


wet_left = reverb(left, 1.6, 1)
wet_right = reverb(right, 1.6, 2)
mix = V["room"]
left_out = left * (1 - mix) + wet_left * mix
right_out = right * (1 - mix) + wet_right * mix

# Remove any DC/rumble, then a soft limiter and a normalised peak.
stereo = np.stack([left_out, right_out], axis=1)
stereo -= stereo.mean(axis=0)
stereo = np.tanh(stereo * 1.4) / 1.4
stereo *= 0.89 / np.abs(stereo).max()

# Trim the tail once it has rung out.
quiet = np.where(np.abs(stereo).max(axis=1) > 0.002)[0]
stereo = stereo[: quiet[-1] + RATE // 4]
fade = np.linspace(1, 0, RATE // 4) ** 2
stereo[-len(fade) :] *= fade[:, None]

with wave.open(sys.argv[1], "wb") as out:
    out.setnchannels(2)
    out.setsampwidth(2)
    out.setframerate(RATE)
    out.writeframes((stereo * 32767).astype("<i2").tobytes())
print(sys.argv[1], VARIANT, f"{len(stereo) / RATE:.1f} s", f"{BPM} bpm")
