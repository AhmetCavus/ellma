"""
Composes ellma's "ticker" focus pieces. A soft tik-tak leads with three figures in turn:

    ci ci ca ca ci ci ca, ce ce, ce ce
    ca ca ci ci ca ca ce, ci ci, ci
    ce ci ca ca ce ci ca, ca ca, ca

Each plays twice (four bars), then a short, funky drum break answers (one bar) and the next one
follows. An electric bass and a relaxed, funky drum kit play along in the background. Nothing is
synthesised: every sound is a recording (all CC0, see README.md), and the tik-tak is a wristwatch.

    docs/sound/retired/watch/fetch-samples.sh <folder>                       # once
    python3 docs/sound/retired/watch/compose-ticker.py <folder>/wav out.wav [variant]

Set TICKER_STEMS=<dir> to also write every part as separate WAV files.
docs/sound/retired/watch/render-all.sh levels all 16 and saves them as web/public/sounds/watch-<variant>.mp3.

The figures share their rhythm, so the band keeps its groove under all of them: the kick and the
bass play on steps of the figures, the snare on the backbeat, all low and plain. Everyone shares
timing, swing and room, so the piece sounds like one band. A tick must be soft and round, never
sharp. What keeps a piece from getting monotonous:
  - Every round of five bars has its own line-up: tik-tak alone, with drums, with percussion, with
    the other groove and chords, without drums, and back.
  - The answer alternates between two rhythms and two harmonies.
  - Ghost notes, kicks and hits vary by chance, and no recording plays twice in a row.

Patterns are written per bar as 16 sixteenths. Drums: X strong, x normal, o ghost, . rest.
Nothing may sound like knocking on a door (no sticks on the rim, no toms) and the ticks must not
sound wooden (a watch, never a clock case) or like static (load_watch refuses recordings with
audible hiss). Nothing low may ring on either: the kick is short and the bass is a solid-body one,
because a double bass hums along at its own pitch.
"""

import glob
import os
import re
import sys
import wave

import numpy as np

RATE = 44100

# ── The figures: i "ci" (high), e "ce" (as recorded), a "ca" (lower); one watch ───────
FIGURES = [
    ["i.i.a.a.i.i.a...", "e.e.....e.e....."],
    ["a.a.i.i.a.a.e...", "i.i.....i......."],
    ["e.i.a.a.e.i.a...", "a.a.....a......."],
]
PHRASE, ANSWER = 4, 1  # bars: a figure twice, then the answer

# ── Drum grooves: two bars each. Kick and snare fall on steps of the figures ─────────
GROOVES = {
    "pocket": dict(
        kick=["X.......X.x.....", "X.x.....X......."],
        back=["....x.......X...", "....x.......X..."],
        ghost=["......o........o", "......oo........"],
    ),
    "strut": dict(
        kick=["X.x.....X.x.....", "X.x.....X.x...x."],
        back=["....x.......X...", "....x.......X..."],
        ghost=["......o.........", "......o.o......o"],
    ),
    "lazy": dict(
        kick=["X.......x.......", "X.......X.x....."],
        back=["....x.......x...", "....x.......X..."],
        ghost=["......o.........", "......o........."],
    ),
    "halftime": dict(
        kick=["X.x.............", "X.x.......x....."],
        back=["............X...", "............X..."],
        ghost=["....o.o.........", "....o.o........o"],
    ),
    "second": dict(
        kick=["X.x.....x.......", "X.......X.x....."],
        back=["....x.......X...", "....x.......X..."],
        ghost=["......o..o.....o", "......oo........"],
    ),
    "linear": dict(
        kick=["X.........x.....", "X.x.......x....."],
        back=["....x.......X...", "....x.......X..."],
        ghost=["......o.o.......", "......o.o......o"],
    ),
}

# ── Hand percussion, on the same steps ─────────────────────────────────
HANDS = {
    "conga": dict(
        congamute=["o.o.....o.o.....", "o.o.....o.o....."],
        conga=["....x.x.........", "....x.x.....x..."],
        tumba=["............x...", "................"],
    ),
    "bongo": dict(
        bongohigh=["o.x.....o.x.....", "o.x.....o.x....."],
        bongolow=["....x.x.....x...", "....x.x.....x..."],
    ),
    "shaker": dict(
        shakedown=["x...x...x...x...", "x...x...x...x..."],
        shakeup=["..o...o...o...o.", "..o...o...o....."],
    ),
}

# ── Harmony: the bass's roots for the four bars of a round, in semitones above the key ─
CHORDS = {
    "home": [0, 9, 2, 7], "drift": [5, 4, 2, 0], "dusk": [9, 2, 7, 0], "float": [0, 5, 0, 5],
    "stroll": [2, 7, 2, 7], "lift": [5, 7, 4, 9], "climb": [0, 4, 5, 7], "shade": [9, 5, 0, 7],
}
# Two bars each, only on steps of the figures. R the root, held; r the root, short; 5 the fifth;
# a a step towards the next chord.
BASS = {
    "rest": ["R...............", "R.......5......."],
    "lock": ["R.r.....R.......", "R.r.....R...5..."],
    "answer": ["R.r...5.R.......", "R.r...5.R...a..."],
    "bounce": ["R.r...r.R.r.5...", "R.r...r.R.r.a..."],
    "lope": ["R.......r.R.....", "R.......r.R.a..."],
}

VARIANT = next((arg.lstrip("-") for arg in sys.argv[3:]), "day")
# bpm; swing: how late every second sixteenth comes (0 straight … 0.33 shuffle); key: semitones
# above C; chords, bass, grooves and hands for parts A and B; kit: pitch of the drums; drums:
# level of the kit; room: size of the space.
VARIANTS = {
    # Times of day
    "day": dict(bpm=84, seed=7, swing=0.16, key=2, chords=("home", "drift"),
        bass=("lock", "answer"), grooves=("pocket", "linear"),
        hands=("shaker", "conga"), kit=1.0, drums=1.0, room=0.12),
    "bright": dict(bpm=92, seed=11, swing=0.12, key=7, chords=("climb", "float"),
        bass=("bounce", "lock"), grooves=("strut", "pocket"),
        hands=("bongo", "shaker"), kit=1.06, drums=1.0, room=0.1),
    "deep": dict(bpm=76, seed=31, swing=0.22, key=3, chords=("dusk", "shade"),
        bass=("lope", "answer"), grooves=("halftime", "lazy"),
        hands=("conga", "shaker"), kit=0.9, drums=0.95, room=0.16),
    "night": dict(bpm=70, seed=23, swing=0.24, key=5, chords=("float", "dusk"),
        bass=("rest", "lope"), grooves=("lazy", "halftime"),
        hands=("shaker", "conga"), kit=0.92, drums=0.8, room=0.2),
    "dawn": dict(bpm=82, seed=73, swing=0.18, key=9, chords=("float", "climb"),
        bass=("lock", "bounce"), grooves=("second", "pocket"),
        hands=("shaker", "bongo"), kit=1.04, drums=0.85, room=0.14),
    "drift": dict(bpm=77, seed=79, swing=0.2, key=4, chords=("drift", "home"),
        bass=("answer", "lope"), grooves=("linear", "lazy"),
        hands=("conga", "shaker"), kit=0.97, drums=0.9, room=0.16),
    "dusk": dict(bpm=75, seed=83, swing=0.26, key=0, chords=("shade", "drift"),
        bass=("lope", "lock"), grooves=("pocket", "halftime"),
        hands=("bongo", "conga"), kit=0.94, drums=0.85, room=0.18),
    "late": dict(bpm=68, seed=89, swing=0.28, key=2, chords=("dusk", "float"),
        bass=("rest", "lope"), grooves=("halftime", "second"),
        hands=("shaker", "bongo"), kit=0.88, drums=0.78, room=0.22),
    # One per goal colour
    "apple": dict(bpm=88, seed=41, swing=0.18, key=0, chords=("home", "stroll"),
        bass=("bounce", "answer"), grooves=("strut", "halftime"),
        hands=("conga", "bongo"), kit=1.0, drums=1.0, room=0.12),
    "amber": dict(bpm=80, seed=43, swing=0.26, key=5, chords=("stroll", "home"),
        bass=("answer", "lock"), grooves=("second", "linear"),
        hands=("bongo", "conga"), kit=0.96, drums=0.95, room=0.15),
    "leaf": dict(bpm=79, seed=47, swing=0.2, key=7, chords=("float", "lift"),
        bass=("lope", "answer"), grooves=("lazy", "strut"),
        hands=("conga", "shaker"), kit=1.02, drums=0.88, room=0.16),
    "teal": dict(bpm=82, seed=53, swing=0.14, key=10, chords=("lift", "shade"),
        bass=("lock", "bounce"), grooves=("linear", "pocket"),
        hands=("bongo", "shaker"), kit=0.98, drums=0.95, room=0.14),
    "sky": dict(bpm=92, seed=59, swing=0.1, key=2, chords=("climb", "lift"),
        bass=("bounce", "answer"), grooves=("pocket", "second"),
        hands=("shaker", "bongo"), kit=1.08, drums=0.9, room=0.1),
    "indigo": dict(bpm=73, seed=61, swing=0.24, key=3, chords=("shade", "home"),
        bass=("lope", "lock"), grooves=("halftime", "pocket"),
        hands=("conga", "bongo"), kit=0.9, drums=0.88, room=0.18),
    "plum": dict(bpm=77, seed=67, swing=0.3, key=8, chords=("drift", "dusk"),
        bass=("answer", "lope"), grooves=("strut", "lazy"),
        hands=("bongo", "conga"), kit=0.93, drums=0.88, room=0.18),
    "slate": dict(bpm=86, seed=71, swing=0.08, key=4, chords=("lift", "stroll"),
        bass=("bounce", "lock"), grooves=("linear", "strut"),
        hands=("bongo", "shaker"), kit=1.0, drums=1.0, room=0.06),
}
if len(sys.argv) < 3:
    raise SystemExit(__doc__)
if VARIANT not in VARIANTS:
    raise SystemExit(f"unknown variant {VARIANT!r}; use one of {', '.join(VARIANTS)}")
SAMPLES, OUT = sys.argv[1], sys.argv[2]
V = VARIANTS[VARIANT]
STEP = 60 / V["bpm"] / 4
BAR = STEP * 16
rng = np.random.default_rng(V["seed"])

# ── The arrangement ──────────────────────────────────────────────────────────────────
# One entry per round: part (0 = A, 1 = B) and what joins the tik-tak and the bass.
# The figures take turns, so a piece opens and closes with the first one.
ROUNDS = [(0, ""), (0, "drums"), (0, "drums hands"), (1, "drums"), (1, "drums hands"),
          (1, "hands"), (0, "drums"), (0, "drums hands"), (0, "drums"), (0, "")]
BARS = len(ROUNDS) * (PHRASE + ANSWER)
length = int((BARS * BAR + 6) * RATE)


# ── Recordings ───────────────────────────────────────────────────────────────────────
def read(path: str) -> np.ndarray:
    with wave.open(path) as file:
        data = np.frombuffer(file.readframes(file.getnframes()), "<i2").reshape(-1, 2)
    return data.mean(axis=1) / 32768


def soften(signal: np.ndarray, low: float, high: float) -> np.ndarray:
    """Gentle high-pass at `low` and low-pass at `high` (second-order slopes)."""
    size = 1 << int(np.ceil(np.log2(len(signal) + RATE // 10)))
    freqs = np.maximum(np.fft.rfftfreq(size, 1 / RATE), 1e-3)
    shape = 1 / np.sqrt(1 + (low / freqs) ** 4) / np.sqrt(1 + (freqs / high) ** 4)
    return np.fft.irfft(np.fft.rfft(signal, size) * shape, size)[: len(signal)]


def tuned(signal: np.ndarray, rate: float) -> np.ndarray:
    """Plays a recording faster (higher) or slower (lower), like tape."""
    return np.interp(np.arange(0, len(signal) - 1, rate), np.arange(len(signal)), signal)


def cut(signal: np.ndarray, onset: int, seconds: float) -> np.ndarray:
    """One hit from just before its onset, faded out and brought to a common peak."""
    start = max(0, onset - int(0.002 * RATE))
    piece = signal[start : start + int(seconds * RATE)].copy()
    ramp = min(len(piece), int(0.001 * RATE))
    piece[:ramp] *= np.linspace(0, 1, ramp)
    tail = int(len(piece) * 0.4)
    piece[-tail:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, tail))
    return piece / np.abs(piece).max()


def onset_of(signal: np.ndarray) -> int:
    return int(np.argmax(np.abs(signal) > 0.2 * np.abs(signal).max()))


# name: seconds kept, high-pass, low-pass
SHAPES = {
    "kick": (0.2, 60, 5000), "snare": (0.35, 120, 7000),
    "conga": (0.3, 130, 6000), "congamute": (0.2, 130, 6000), "tumba": (0.3, 110, 5500),
    "bongohigh": (0.25, 200, 6000), "bongolow": (0.3, 150, 6000),
    "shakedown": (0.22, 500, 8000), "shakeup": (0.22, 500, 8000),
}


def load_drums() -> dict[str, dict[int, list[np.ndarray]]]:
    """name → velocity layer → takes."""
    kit: dict[str, dict[int, list[np.ndarray]]] = {}
    for path in sorted(glob.glob(os.path.join(SAMPLES, "*_v*_r*.wav"))):
        name, layer, take = re.match(r"(\w+)_v(\d+)_r(\d+)", os.path.basename(path)).groups()
        if name not in SHAPES:
            continue  # "kickclose" is mixed into "kick" below; older sample folders hold retired ones
        seconds, low, high = SHAPES[name]
        signal = read(path)
        hit = cut(signal, onset_of(signal), seconds * 1.2)
        if name == "kick":
            close = read(path.replace("kick_", "kickclose_"))
            close = cut(close, onset_of(close), seconds * 1.2)
            size = min(len(hit), len(close))
            hit = hit[:size] * 0.6 + close[:size] * 0.7
        hit = soften(tuned(hit, V["kit"]), low, high)
        kit.setdefault(name, {}).setdefault(int(layer), []).append(cut(hit, onset_of(hit), seconds))
    return kit


def gentle(hit: np.ndarray, seconds: float) -> np.ndarray:
    """Rounds off the front of a hit, so it ticks instead of tapping."""
    start = max(0, int(np.argmax(np.abs(hit) > 0.15)) - 40)
    soft = hit[start:].copy()
    ramp = int(seconds * RATE)
    soft[:ramp] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, ramp))
    return soft / np.abs(soft).max()


CLEAN = 45  # dB between the watch's ticks and the noise of its recording


def load_watch() -> list[np.ndarray]:
    """The eight most compact and most similar ticks of the watch, as it sounds at the ear."""
    path = os.path.join(SAMPLES, "watch.wav")
    signal = soften(read(path), 1200, 7000)
    size = int(0.002 * RATE)
    levels = np.sqrt((signal[: len(signal) // size * size].reshape(-1, size) ** 2).mean(axis=1))
    clean = 20 * np.log10(np.percentile(levels, 99.7) / (np.percentile(levels, 15) + 1e-9))
    if clean < CLEAN:
        raise SystemExit(f"{path}: ticks are only {clean:.0f} dB above the noise; "
                         f"below {CLEAN} dB they sound like static. Use a cleaner recording.")
    found, at = [], 0
    while at < len(signal) - RATE:
        window = np.abs(signal[at : at + RATE])
        hit = at + int(np.argmax(window > 0.25 * window.max()))
        tick = signal[max(0, hit - int(0.003 * RATE)) : hit + int(0.09 * RATE)].copy()
        energy = np.cumsum(tick**2) / (tick**2).sum()
        rings = np.searchsorted(energy, 0.95) - np.searchsorted(energy, 0.05)
        power = np.abs(np.fft.rfft(tick, 8192)) ** 2
        colour = (power * np.fft.rfftfreq(8192, 1 / RATE)).sum() / power.sum()
        found.append((rings, colour, tick))
        at = hit + int(0.6 * RATE)
    compact = sorted(found, key=lambda entry: entry[0])[: len(found) // 2]
    usual = np.median([colour for _, colour, _ in compact])
    chosen = sorted(compact, key=lambda entry: abs(entry[1] - usual))[:8]
    out = []
    for _, _, tick in chosen:
        ramp = int(0.002 * RATE)
        tick[:ramp] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, ramp))
        tick *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, len(tick)))
        out.append(tick / np.abs(tick).max())
    return out


def mistuning(take: np.ndarray, pitch: int) -> float | None:
    """How many semitones a note is off, or None if its loudest partial is not its own."""
    part = take[4000 : 4000 + 32768]
    size = 1 << 19
    power = np.abs(np.fft.rfft(part * np.hanning(len(part)), size)) ** 2
    base = 440 * 2 ** ((pitch - 69) / 12) * size / RATE
    offs, weights = [], []
    for partial in range(1, 5):
        low, high = (int(base * partial * 2 ** (side / 12)) for side in (-0.7, 0.7))
        at = low + int(power[low:high].argmax())
        offs.append(12 * np.log2(at / (base * partial)))
        weights.append(power[at])
    if max(weights) < 0.9 * power[int(base * 0.5) : int(base * 8)].max():
        return None
    return float(np.average(offs, weights=weights))


def load_notes(name: str, octave: int, low: float, high: float) -> dict[int, list[np.ndarray]]:
    """MIDI pitch → takes of a played note. `octave` corrects the file names; each take is tuned."""
    notes: dict[int, list[np.ndarray]] = {}
    for path in sorted(glob.glob(os.path.join(SAMPLES, f"{name}_*.wav"))):
        pitch = int(os.path.basename(path).split("_")[1]) + octave
        signal = read(path)[: 6 * RATE]
        take = signal[max(0, onset_of(signal) - int(0.006 * RATE)) :]
        # Nothing below the note itself: no thump, no rumble.
        for _ in range(3):
            take = soften(take, max(low, 0.6 * 440 * 2 ** ((pitch - 69) / 12)), 20000)
        for _ in range(2):
            off = mistuning(take, pitch)
            if off is not None:
                take = tuned(take, 2 ** (-off / 12))
        if off is None or abs(off) > 0.1:
            continue  # a rattling or bending take
        take = soften(take, low, high)
        ramp = int(0.003 * RATE)
        take[:ramp] *= np.linspace(0, 1, ramp)
        # Even out the strength from note to note, as a careful player would.
        take /= np.sqrt((take[: int(0.4 * RATE)] ** 2).mean())
        notes.setdefault(pitch, []).append(take)
    return notes


drums = load_drums()
bass_notes = load_notes("ebass", -12, 45, 750)
WATCH_PITCH = {"i": 1.12, "e": 1.0, "a": 0.8}
watch = load_watch()
TICKS = {mark: [tuned(tick, pitch) for tick in watch] for mark, pitch in WATCH_PITCH.items()}
for name in ("conga", "congamute", "tumba", "bongohigh", "bongolow"):
    # Fingertips rather than taps.
    drums[name] = {layer: [gentle(take, 0.008) for take in takes]
                   for layer, takes in drums[name].items()}


def note(notes: dict[int, list[np.ndarray]], pitch: int, seconds: float) -> np.ndarray:
    """A note held for some time and then released, from the nearest recorded pitch."""
    nearest = min(notes, key=lambda known: abs(known - pitch))
    take = notes[nearest][int(rng.integers(len(notes[nearest])))]
    take = tuned(take, 2 ** ((pitch - nearest) / 12))[: int((seconds + 0.1) * RATE)].copy()
    release = min(len(take), int(0.1 * RATE))
    take[-release:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, release))
    return take


# ── Placing hits ─────────────────────────────────────────────────────────────────────
class Track:
    """A stereo buffer to place sounds into."""

    def __init__(self) -> None:
        self.sound = np.zeros((length, 2))

    def place(self, hit: np.ndarray, at: float, gain: float, pan: float) -> None:
        start = max(0, int(at * RATE))
        piece = hit[: max(0, length - start)] * gain
        self.sound[start : start + len(piece), 0] += piece * np.sqrt((1 - pan) / 2)
        self.sound[start : start + len(piece), 1] += piece * np.sqrt((1 + pan) / 2)


clock, kit, hands, bass, answers = (Track() for _ in range(5))
last_take: dict[str, int] = {}


def another(name: str, takes: list[np.ndarray]) -> np.ndarray:
    """A take at random, never the one that played last."""
    choices = [index for index in range(len(takes)) if index != last_take.get(name)] or [0]
    last_take[name] = int(rng.choice(choices))
    return takes[last_take[name]]


pushes: dict[tuple[int, int], float] = {}


def moment(bar: int, step: int, lay_back: float = 0.0) -> float:
    """When a step sounds: swung, a touch human, and laid back by some milliseconds."""
    swing = V["swing"] * STEP if step % 2 else 0.0
    # One small push or pull per step, shared by all: a band that breathes together.
    push = pushes.setdefault((bar, step), rng.normal(0, 0.0035))
    return 0.05 + bar * BAR + step * STEP + swing + lay_back + push


STRENGTH = {"X": 1.0, "x": 0.72, "o": 0.3}
# level, pan, lay-back in seconds
MIX = {
    "kick": (0.4, 0.0, 0.0), "snare": (0.28, 0.06, 0.012),
    "conga": (0.17, -0.4, 0.005), "congamute": (0.1, -0.4, 0.005), "tumba": (0.2, -0.5, 0.005),
    "bongohigh": (0.17, 0.45, 0.004), "bongolow": (0.2, 0.5, 0.004),
    "shakedown": (0.09, 0.5, 0.0), "shakeup": (0.07, 0.5, 0.0),
}


def strike(track: Track, name: str, bar: int, step: int, mark: str, level: float) -> None:
    gain, pan, lay_back = MIX[name]
    strength = STRENGTH[mark] * rng.uniform(0.86, 1.08)
    # Softer hits use softer recordings, so a ghost note is a ghost note and not a quiet bang.
    layers = sorted(drums[name])
    centre = min(1.0, strength) * (len(layers) - 1) * 0.85
    near = [layer for index, layer in enumerate(layers) if abs(index - centre) <= 1.01]
    takes = [take for layer in near for take in drums[name][layer]]
    track.place(another(f"{name}{mark}", takes), moment(bar, step, lay_back),
                gain * strength * level, pan)


def play(track: Track, name: str, bar: int, pattern: str, level: float, leave_out: float = 0.0,
         until: int = 16) -> None:
    for step, mark in enumerate(pattern):
        if mark != "." and step < until and rng.uniform() >= leave_out:
            strike(track, name, bar, step, mark, level)


# ── Playing the arrangement ──────────────────────────────────────────────────────────
def root_of(degree: int) -> int:
    """The root between G1 and F sharp 2: low enough to carry, high enough not to boom."""
    return 31 + (V["key"] + degree - 31) % 12


# Two answers, one bar each: X a stab, o a light drum on the way back to the figure.
STABS = ["X..X..X...oo.o.o", "X.....X..X..o.oo"]


def answer(bar: int, pattern: str, level: float) -> None:
    """The short funky sound: congas and bongos play three stabs, and a pick-up leads back."""
    for step, mark in enumerate(pattern):
        if mark == "X":
            strike(kit, "kick", bar, step, "x", V["drums"])
            strike(answers, "conga", bar, step, "X", level)
            strike(answers, "bongohigh" if step % 2 else "bongolow", bar, step, "X", level)
            strike(answers, "tumba", bar, step + 2, "x", level)
        elif mark == "o":
            strike(kit, "snare", bar, step, "o", V["drums"])


def step_towards(pitch: int, side: int) -> int:
    """The next note of the key below (-1) or above (1) a pitch."""
    pitch += side
    while (pitch - V["key"]) % 12 not in (0, 2, 4, 5, 7, 9, 11):
        pitch += side
    return pitch


def walk(bar: int, pattern: str, root: int, following: int) -> None:
    """The bass line of one bar, one note at a time."""
    steps = [step for step, mark in enumerate(pattern) if mark != "."]
    for step, until in zip(steps, steps[1:] + [16]):
        mark, seconds = pattern[step], (until - step) * STEP * 0.8
        fifth = root + 7 if root + 7 <= 45 else root - 5
        pitch = {"5": fifth, "a": step_towards(following, -1 if following > root else 1)}.get(mark, root)
        longest = 0.18 if mark == "r" else 0.9
        bass.place(note(bass_notes, pitch, min(seconds, longest)), moment(bar, step, -0.004),
                   (1.0 if mark == "R" else 0.75) * rng.uniform(0.92, 1.05), 0.0)


def tiktak(bar: int, pattern: str) -> None:
    """One bar of a figure. The first of each pair leads, the second answers softer."""
    for step, mark in enumerate(pattern):
        if mark != ".":
            strength = (1.0 if step % 4 == 0 else 0.7) * (0.8 if mark == "e" else 1.0)
            clock.place(another(mark, TICKS[mark]), moment(bar, step) - 0.003,
                        strength * rng.uniform(0.93, 1.05), {"i": 0.12, "e": 0.0, "a": -0.12}[mark])


for number, (part, joins) in enumerate(ROUNDS):
    start = number * (PHRASE + ANSWER)
    groove, hand = GROOVES[V["grooves"][part]], HANDS[V["hands"][(part + number // 7) % 2]]
    harmony = CHORDS[V["chords"][part]]
    reply = (0, 5)[number % 2]  # home, or the softer fourth
    roots = [root_of(degree) for degree in harmony + [reply]]
    level = V["drums"] * (0.85 if number == 1 else 1.0)

    for offset in range(PHRASE):
        bar, pair = start + offset, offset % 2
        tiktak(bar, FIGURES[number % len(FIGURES)][pair])
        if number > 0 or offset >= 2:  # the tik-tak opens on its own
            style = V["bass"][part] if "drums" in joins else "rest"
            walk(bar, BASS[style][pair], roots[offset], roots[offset + 1])
        if "drums" in joins:
            play(kit, "kick", bar, groove["kick"][pair], level)
            play(kit, "snare", bar, groove["back"][pair], level * 0.85)
            play(kit, "snare", bar, groove["ghost"][pair], level, leave_out=0.2)
        if "hands" in joins:
            for name, patterns in hand.items():
                play(hands, name, bar, patterns[pair], V["drums"], leave_out=0.1)

    # The answer, and the bass plays along.
    bar = start + PHRASE
    stabs = STABS[number // 2 % 2]
    answer(bar, stabs, 1.0)
    walk(bar, stabs.replace("X", "r").replace("o", "."), roots[-1], roots[-1])


home = 31 + (V["key"] - 31) % 12
bass.place(note(bass_notes, home, 2.0), moment(BARS, 0), 0.85, 0.0)
answer(BARS, "X...............", 0.8)


# ── The room: early reflections and a short, dark tail ───────────────────────────────
def room(signal: np.ndarray, seed: int) -> np.ndarray:
    own = np.random.default_rng(seed)
    seconds = 0.5 + V["room"] * 2
    t = np.arange(int(seconds * RATE)) / RATE
    impulse = own.standard_normal(len(t)) * np.exp(-t / (seconds / 6)) * 0.35
    for _ in range(14):
        at = own.uniform(0.004, 0.06)
        impulse[int(at * RATE)] += own.choice([-1, 1]) * np.exp(-at / 0.03) * 12
    impulse = soften(impulse, 200, 2800)
    impulse /= np.sqrt((impulse**2).sum())
    size = 1 << int(np.ceil(np.log2(len(signal) + len(impulse))))
    return np.fft.irfft(np.fft.rfft(signal, size) * np.fft.rfft(impulse, size), size)[: len(signal)]



CLOCK_PEAK = 5.2  # against an average level of 1 for drums and bass


def together(sound: np.ndarray) -> np.ndarray:
    """Gentle compression of the whole band, so its parts move as one."""
    hop = 220
    frames = np.abs(sound).max(axis=1)[: len(sound) // hop * hop].reshape(-1, hop)
    level = np.sqrt((frames**2).mean(axis=1)) + 1e-9
    held, current = np.empty_like(level), 0.0
    for index, value in enumerate(level):
        speed = 0.3 if value > current else 0.03  # about 15 ms to react, 170 ms to let go
        current += (value - current) * speed
        held[index] = current
    threshold = np.percentile(held, 50)
    gain = np.minimum(1, (held / threshold + 1e-9) ** -0.25)
    return sound * np.interp(np.arange(len(sound)), np.arange(len(gain)) * hop, gain)[:, None]


def loudness(sound: np.ndarray) -> float:
    """The average level while something plays, with the lowest bass counting less."""
    heard = soften(sound.sum(axis=1), 90, 16000)
    frames = heard[: len(heard) // 4410 * 4410].reshape(-1, 4410)
    power = (frames**2).mean(axis=1)
    return float(np.sqrt(power[power > power.max() * 1e-3].mean()))


# The mix: the tik-tak in front, drums and bass behind it.
kit_sound = kit.sound * 0.9 + hands.sound * 0.8
parts_mix = {"clock": clock.sound * CLOCK_PEAK,
             "drums": kit_sound / loudness(kit_sound) * 0.58 * V["drums"],
             "bass": bass.sound / loudness(bass.sound) * 0.6,
             "answer": answers.sound / loudness(answers.sound) * 0.72}
# Everyone plays in the same room.
SENDS = {"clock": 0.45, "drums": 0.6, "bass": 0.25, "answer": 0.6}
sent = sum(parts_mix[name] * share for name, share in SENDS.items())
wet = np.stack([room(sent[:, 0], 1), room(sent[:, 1], 2)], axis=1)
stereo = together(sum(parts_mix.values()) + wet * (0.06 + V["room"]) * 1.8)
scale = 0.8 / np.abs(stereo).max()
stereo *= scale


def write(path: str, data: np.ndarray) -> None:
    with wave.open(path, "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes((np.clip(data, -1, 1) * 32767).astype("<i2").tobytes())


stems = os.environ.get("TICKER_STEMS")
if stems:
    os.makedirs(stems, exist_ok=True)
    for name, track in parts_mix.items():
        write(os.path.join(stems, f"{VARIANT}-{name}.wav"), track * scale)

# Trim the tail once it has rung out.
quiet = np.where(np.abs(stereo).max(axis=1) > 0.002)[0]
stereo = stereo[: quiet[-1] + RATE // 4]
stereo[-(RATE // 4) :] *= np.linspace(1, 0, RATE // 4)[:, None] ** 2
write(OUT, stereo)
print(OUT, VARIANT, f"{len(stereo) / RATE:.1f} s", f"{V['bpm']} bpm", "+".join(V["grooves"]))
