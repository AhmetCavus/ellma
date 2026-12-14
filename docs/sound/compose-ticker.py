"""
Composes ellma's "ticker" focus pieces: the ci-ki groove played on real clocks over a relaxed,
funky drum kit. Nothing is synthesised: every sound is a recording of a clock, a drum or hand
percussion (all CC0 or public domain, see README.md). No chords, bass, melody or noise bed.

    docs/sound/fetch-samples.sh <folder>                       # once
    python3 docs/sound/compose-ticker.py <folder>/wav out.wav [variant]

Set TICKER_STEMS=<dir> to also write clocks, drums and percussion as separate WAV files.
Level each piece to -24 LUFS and save it as web/public/sounds/clock-<variant>.mp3;
docs/sound/render-all.sh does both for all 16.

What keeps a piece from getting monotonous:
  - It is arranged in sections (clocks alone, groove A, groove A with percussion, a second
    groove B, a break, both grooves again, clocks alone), each with its own instruments.
  - Clock figures are four bars long and answer themselves; each section has its own.
  - Every fourth bar turns around and every section ends in a quiet fill.
  - Ghost notes, kicks and hits vary by chance, and no recording plays twice in a row.

Patterns are written per bar as 16 sixteenths. Drums: X strong, x normal, o ghost, . rest.
Clocks: c "ci" (watch), k "ki" (alarm clock), t "tik" and T "tak" (alarm clock with a little
of the mantel clock). Nothing may sound like knocking on a door: the clocks have no low, wooden
body, the backbeat is a tik-tak or a soft snare (never a stick on the rim), fills use no toms.
"""

import glob
import os
import re
import sys
import wave

import numpy as np

RATE = 44100

# ── Clock figures: four bars each. "ticker" is the figure the first pieces were built on ──
FIGURES = {
    "ticker": ["ck..ck..ck..t...", "ckt..t..t...ckT.", "ck..ck..ck..t..k", "ckt..T....ck...."],
    "skip": ["ck.ck..kck..t...", "..ck..t..kck..T.", "ck.ck..kck..t.ck", "..t...T...ck...."],
    "answer": ["ck..t...ck..T...", "....ckck..t.....", "ck..t..kck..T...", "..ck..t...T....."],
    "gallop": ["c.kck.t.c.kck...", "c.kck.T...ck..t.", "c.kck.t.c.kck..k", "..T...t...ckck.."],
    "offbeat": ["..ck..t...ck..T.", "..ck..tk..ck....", "..ck..t...ckck..", "t...T...ck......"],
    "pendulum": ["t...c.k.T...ck..", "t..kc...T...c.k.", "t...c.k.T..kck..", "t...ck..T......."],
}
# Clocks on their own, for openings, breaks and endings.
SPARSE = ["t.......T.......", "t.....ckT.......", "t...ck..T.......", "t.......T...ck.."]

# ── Drum grooves: two bars each ──────────────────────────────────────────────────────
GROOVES = {
    "pocket": dict(
        kick=["X.....x...x.....", "X..x......x..x.."],
        back=["....X.......X...", "....X.......X..."],
        ghost=[".......o.o.....o", ".......o.o....o."],
        hat=["x.x.x.x.x.x.x.x.", "x.x.x.x.x.x.x.xo"],
    ),
    "strut": dict(
        kick=["X..x......X.....", "X..x...x..X....."],
        back=["....X.......X...", "....X.......X..o"],
        ghost=["......o..o......", ".o....o..o......"],
        hat=["x.oxx.ox.x.xx.ox", "x.oxx.ox.x.xx..."],
    ),
    "lazy": dict(
        kick=["X.........x.....", "X......x..x....."],
        back=["....X.......X...", "....X.......X..."],
        ghost=["..........o....o", ".......o......o."],
        hat=["x...x.x.x...x.x.", "x...x.x.x...x..."],
    ),
    "halftime": dict(
        kick=["X.....x....x....", "X..x.......x..x."],
        back=["........X.......", "........X......."],
        ghost=["...o......o...o.", "...o.o......o..."],
        hat=["x.x.x.x.x.x.x.x.", "x.x.x.xox.x.x.x."],
    ),
    "second": dict(  # a soft second-line shuffle
        kick=["X..x..x...x.....", "X..x..X.....x..."],
        back=["....x..o....X...", "..o.x.......X..o"],
        ghost=[".o...o...o.o..o.", "o......o.o.o...."],
        hat=["x...x...x...x...", "x...x...x...x.x."],
    ),
    "linear": dict(  # one drum at a time
        kick=["X.....X..x......", "X..x......X..x.."],
        back=["....X.......X...", "....X.......X..."],
        ghost=[".o.....o......o.", "......o.o......."],
        hat=["..xx.x..x.x..x.x", ".xx..x.x.x.x..x."],
    ),
}

# ── Hand percussion: two bars each ───────────────────────────────────────────────────
HANDS = {
    "conga": dict(
        congamute=["x.o...x.o...o...", "x.o...x.o......."],
        conga=["....x.........xx", "....x.......x.xx"],
        tumba=["......o...x.....", "...x......x....."],
    ),
    "bongo": dict(
        bongohigh=["x.oox.o.x.oox...", "x.oox.o.x..ox.o."],
        bongolow=["......x.......x.", "......x......x.."],
    ),
    "shaker": dict(
        shakedown=["x...x...x...x...", "x...x...x...x..."],
        shakeup=["..o...o...o...o.", "..o...o...o..oo."],
    ),
    "bell": dict(
        cowbell=["o.....o...o.....", "o.....o.....o..."],
        shakedown=["....x.......x...", "....x.......x..."],
    ),
}

# Quiet fills for the last bar of a section.
FILLS = [
    dict(snare=".........o.oox.."),
    dict(tik="........x...x...", tak="..........x...x."),
    dict(tik="......x.....x...", tak=".........x......", kick="..........x....."),
    dict(snare="........oooo....", tak="............x..."),
    dict(tik=".........x..x...", tak="..........x...x."),
    dict(kick="......x...x....."),  # mostly a hole: the clocks answer
]

VARIANT = next((arg.lstrip("-") for arg in sys.argv[3:]), "day")
# bpm; swing: how late every second sixteenth comes (0 straight … 0.33 shuffle); grooves,
# figures and hands for parts A and B; back: a clock's tik-tak or a soft snare on the backbeat;
# clock, kit: pitch of the recordings; drums: level of the kit; room: size of the space.
VARIANTS = {
    # Times of day
    "day": dict(bpm=92, seed=7, swing=0.16, grooves=("pocket", "linear"),
                figures=("ticker", "gallop"), hands=("shaker", "conga"), back="tiktak",
                clock=1.0, kit=1.0, drums=1.0, room=0.12),
    "bright": dict(bpm=100, seed=11, swing=0.12, grooves=("strut", "pocket"),
                   figures=("ticker", "skip"), hands=("bongo", "shaker"), back="snare",
                   clock=1.1, kit=1.06, drums=1.0, room=0.1),
    "deep": dict(bpm=84, seed=31, swing=0.22, grooves=("halftime", "lazy"),
                 figures=("pendulum", "ticker"), hands=("conga", "shaker"), back="tiktak",
                 clock=0.84, kit=0.9, drums=0.95, room=0.16),
    "night": dict(bpm=78, seed=23, swing=0.24, grooves=("lazy", "halftime"),
                  figures=("answer", "pendulum"), hands=("shaker", "conga"), back="tiktak",
                  clock=0.88, kit=0.92, drums=0.8, room=0.2),
    "dawn": dict(bpm=94, seed=73, swing=0.18, grooves=("second", "pocket"),
                 figures=("offbeat", "ticker"), hands=("shaker", "bongo"), back="tiktak",
                 clock=1.06, kit=1.04, drums=0.85, room=0.14),
    "drift": dict(bpm=86, seed=79, swing=0.2, grooves=("linear", "lazy"),
                  figures=("skip", "answer"), hands=("conga", "shaker"), back="tiktak",
                  clock=0.96, kit=0.97, drums=0.9, room=0.16),
    "dusk": dict(bpm=82, seed=83, swing=0.26, grooves=("pocket", "halftime"),
                 figures=("answer", "ticker"), hands=("bongo", "conga"), back="tiktak",
                 clock=0.92, kit=0.94, drums=0.85, room=0.18),
    "late": dict(bpm=76, seed=89, swing=0.28, grooves=("halftime", "second"),
                 figures=("pendulum", "offbeat"), hands=("shaker", "bongo"), back="tiktak",
                 clock=0.82, kit=0.88, drums=0.78, room=0.22),
    # One per goal colour
    "apple": dict(bpm=94, seed=41, swing=0.18, grooves=("strut", "halftime"),
                  figures=("ticker", "answer"), hands=("conga", "bongo"), back="snare",
                  clock=1.0, kit=1.0, drums=1.0, room=0.12),
    "amber": dict(bpm=88, seed=43, swing=0.26, grooves=("second", "linear"),
                  figures=("gallop", "ticker"), hands=("bongo", "conga"), back="snare",
                  clock=0.94, kit=0.96, drums=0.95, room=0.15),
    "leaf": dict(bpm=86, seed=47, swing=0.2, grooves=("lazy", "strut"),
                 figures=("offbeat", "skip"), hands=("conga", "shaker"), back="tiktak",
                 clock=1.04, kit=1.02, drums=0.88, room=0.16),
    "teal": dict(bpm=90, seed=53, swing=0.14, grooves=("linear", "pocket"),
                 figures=("answer", "gallop"), hands=("bongo", "shaker"), back="tiktak",
                 clock=1.08, kit=0.98, drums=0.95, room=0.14),
    "sky": dict(bpm=102, seed=59, swing=0.1, grooves=("pocket", "second"),
                figures=("skip", "offbeat"), hands=("shaker", "bongo"), back="tiktak",
                clock=1.14, kit=1.08, drums=0.9, room=0.1),
    "indigo": dict(bpm=80, seed=61, swing=0.24, grooves=("halftime", "pocket"),
                   figures=("ticker", "pendulum"), hands=("conga", "bell"), back="tiktak",
                   clock=0.86, kit=0.9, drums=0.88, room=0.18),
    "plum": dict(bpm=82, seed=67, swing=0.3, grooves=("strut", "lazy"),
                 figures=("pendulum", "gallop"), hands=("bell", "conga"), back="snare",
                 clock=0.9, kit=0.93, drums=0.88, room=0.18),
    "slate": dict(bpm=96, seed=71, swing=0.08, grooves=("linear", "strut"),
                  figures=("gallop", "skip"), hands=("bell", "shaker"), back="tiktak",
                  clock=0.98, kit=1.0, drums=1.0, room=0.06),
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
# bars, part (0 = A, 1 = B), what plays, and how the cymbal keeps time.
SECTIONS = [
    dict(bars=4, part=0, play="clocks", intro=True),
    dict(bars=8, part=0, play="clocks drums", cymbal="none"),
    dict(bars=8, part=0, play="clocks drums hands", cymbal="hat"),
    dict(bars=8, part=1, play="clocks drums", cymbal="ride"),
    dict(bars=4, part=1, play="clocks hands", sparse=True),
    dict(bars=8, part=1, play="clocks drums hands", cymbal="hat"),
    dict(bars=8, part=0, play="clocks drums hands", cymbal="ride"),
    dict(bars=4, part=0, play="clocks", sparse=True),
]
BARS = sum(section["bars"] for section in SECTIONS)
length = int((BARS * BAR + 4) * RATE)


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
    "kick": (0.45, 35, 5000), "snare": (0.35, 120, 7000), 
    "hat": (0.16, 400, 8500), "half": (0.45, 400, 7500), "ride": (1.8, 350, 7000),
    "conga": (0.4, 110, 6000), "congamute": (0.2, 130, 6000), "tumba": (0.5, 80, 5500),
    "bongohigh": (0.25, 200, 6000), "bongolow": (0.3, 150, 6000),
    "shakedown": (0.22, 500, 8000), "shakeup": (0.22, 500, 8000),
    "cowbell": (0.25, 300, 4000), "wind": (0.6, 300, 6000),
}


def load_drums() -> dict[str, dict[int, list[np.ndarray]]]:
    """name → velocity layer → takes."""
    kit: dict[str, dict[int, list[np.ndarray]]] = {}
    for path in sorted(glob.glob(os.path.join(SAMPLES, "*_v*_r*.wav"))):
        name, layer, take = re.match(r"(\w+)_v(\d+)_r(\d+)", os.path.basename(path)).groups()
        if name == "kickclose":
            continue  # mixed into "kick" below
        seconds, low, high = SHAPES[name]
        signal = read(path)
        hit = cut(signal, onset_of(signal), seconds * 1.2)
        if name == "kick":
            close = read(path.replace("kick_", "kickclose_"))
            close = cut(close, onset_of(close), seconds * 1.2)
            size = min(len(hit), len(close))
            hit = hit[:size] * 0.6 + close[:size] * 0.7
        pitch = V["clock"] if name == "wind" else V["kit"]
        hit = soften(tuned(hit, pitch), low, high)
        kit.setdefault(name, {}).setdefault(int(layer), []).append(cut(hit, onset_of(hit), seconds))
    return kit


def load_clock(name: str, low: float, high: float, seconds: float) -> list[np.ndarray]:
    """Every tick of a clock recording, in order (so even takes tick and odd ones tock)."""
    signal = soften(read(os.path.join(SAMPLES, f"clock_{name}.wav")), low, high)
    ticks, at, loud = [], 0, np.abs(signal).max()
    while at < len(signal) - seconds * RATE:
        window = np.abs(signal[at : at + RATE])
        hit = int(np.argmax(window > 0.5 * window.max()))
        if window.max() > 0.12 * loud:
            ticks.append(cut(tuned(signal[max(0, at + hit - 100) : at + hit + RATE // 2],
                                   V["clock"]), int(100 / V["clock"]), seconds))
        at += hit + int(0.7 * RATE)
    return ticks


drums = load_drums()
mantel = load_clock("mantel", 1100, 5000, 0.12)  # without the knock of its wooden case
alarm = load_clock("alarm", 700, 6000, 0.1)


def gentle(hit: np.ndarray, seconds: float = 0.003) -> np.ndarray:
    """Rounds off the front of a hit, so it ticks instead of tapping."""
    start = max(0, int(np.argmax(np.abs(hit) > 0.15)) - 40)
    soft = hit[start:].copy()
    ramp = int(seconds * RATE)
    soft[:ramp] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, ramp))
    return soft / np.abs(soft).max()


def blend(small: list[np.ndarray], large: list[np.ndarray], pitch: float) -> list[np.ndarray]:
    """The alarm clock's light tick with a little of the mantel clock's, at one pitch."""
    takes = []
    for index, tick_take in enumerate(small):
        light, full = gentle(tuned(tick_take, pitch)), gentle(tuned(large[index % len(large)], pitch))
        both = np.zeros(max(len(light), len(full)))
        both[: len(light)] += light
        both[: len(full)] += 0.35 * full
        takes.append(both / np.abs(both).max())
    return takes


TIK = blend(alarm[0::2], mantel[0::2], 1.08)  # the lighter one
TAK = blend(alarm[1::2], mantel[1::2], 0.8)  # the same clock, a little lower
for name in ("conga", "congamute", "tumba", "bongohigh", "bongolow"):
    # Fingertips rather than taps.
    drums[name] = {layer: [gentle(take, 0.008) for take in takes]
                   for layer, takes in drums[name].items()}
drums["tik"], drums["tak"] = {1: TIK}, {1: TAK}
watch = soften(tuned(read(os.path.join(SAMPLES, "clock_watch.wav")), V["clock"]), 900, 7500)
watch = cut(watch, onset_of(watch), 0.06)
# The watch was recorded once; small differences in speed make takes of it.
CLOCKS = {
    "c": [cut(tuned(watch, rate), onset_of(tuned(watch, rate)), 0.05)
          for rate in (0.94, 0.97, 1.0, 1.03, 1.06)],
    "k": alarm,
    "t": TIK,
    "T": TAK,
}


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


clocks, kit, hands = Track(), Track(), Track()
last_take: dict[str, int] = {}


def another(name: str, takes: list[np.ndarray]) -> np.ndarray:
    """A take at random, never the one that played last."""
    choices = [index for index in range(len(takes)) if index != last_take.get(name)] or [0]
    last_take[name] = int(rng.choice(choices))
    return takes[last_take[name]]


def moment(bar: int, step: int, lay_back: float = 0.0) -> float:
    """When a step sounds: swung, a touch human, and laid back by some milliseconds."""
    swing = V["swing"] * STEP if step % 2 else 0.0
    return 0.05 + bar * BAR + step * STEP + swing + lay_back + rng.normal(0, 0.0025)


STRENGTH = {"X": 1.0, "x": 0.72, "o": 0.3}
# level, pan, lay-back in seconds
MIX = {
    "kick": (0.62, 0.0, 0.0), "snare": (0.28, 0.06, 0.012), "tik": (0.4, 0.12, 0.008),
    "tak": (0.44, -0.08, 0.008),
    "hat": (0.1, 0.3, 0.003), "half": (0.1, 0.3, 0.003), "ride": (0.12, -0.35, 0.003),
    "conga": (0.17, -0.4, 0.005), "congamute": (0.1, -0.4, 0.005), "tumba": (0.2, -0.5, 0.005),
    "bongohigh": (0.17, 0.45, 0.004), "bongolow": (0.2, 0.5, 0.004),
    "shakedown": (0.09, 0.5, 0.0), "shakeup": (0.07, 0.5, 0.0),
    "cowbell": (0.09, -0.45, 0.004), "wind": (0.14, -0.3, 0.0),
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


CLOCK_MIX = {"c": (0.3, 0.35), "k": (0.34, -0.3), "t": (0.46, 0.08), "T": (0.5, -0.08)}


def tick(bar: int, figure: str, level: float, leave_out: float) -> None:
    for step, mark in enumerate(figure):
        if mark == "." or (step > 0 and rng.uniform() < leave_out):
            continue
        gain, pan = CLOCK_MIX[mark]
        accent = 1.12 if step % 8 == 0 else 1.0
        clocks.place(another(mark, CLOCKS[mark]), moment(bar, step),
                     gain * accent * rng.uniform(0.8, 1.05) * level, pan)


# ── Playing the arrangement ──────────────────────────────────────────────────────────
first = 0
fills = list(rng.permutation(len(FILLS)))
for number, section in enumerate(SECTIONS):
    part, plays = section["part"], section["play"].split()
    groove = GROOVES[V["grooves"][part]]
    figure = FIGURES[V["figures"][part]]
    # Part A uses its own percussion the first time and the other one when it comes back.
    hand = HANDS[V["hands"][part if number < 6 else 1]]
    has_drums = "drums" in plays
    for offset in range(section["bars"]):
        bar, pair = first + offset, offset % 2
        closing = offset == section["bars"] - 1
        turning = offset % 4 == 3

        # Clocks
        sparse = section.get("sparse") or (section.get("intro") and offset < 2)
        # In the second half of a long section the answer comes first.
        order = offset if offset < 4 else (offset + 2) % 4
        figure_bar = SPARSE[offset % 4] if sparse else figure[order % 4]
        tick(bar, figure_bar, 1.0 if not has_drums else 0.92, 0.0 if sparse else 0.08)
        if section.get("intro") and offset == 0 or (section.get("sparse") and closing):
            strike(clocks, "wind", bar, 10, "x", 1.0)  # somebody winds the clock

        # Drums
        if has_drums:
            level = V["drums"] * (0.85 if number == 1 and offset < 4 else 1.0)
            fill = FILLS[fills[number % len(fills)]] if closing else None
            until = 8 if fill else 16
            kick = groove["kick"][pair]
            if turning and not fill:
                kick = kick[:13] + "x.x" if rng.uniform() < 0.5 else kick[:8] + "........"
            play(kit, "kick", bar, kick, level, until=until)
            back = groove["back"][pair]
            if V["back"] == "snare":
                play(kit, "snare", bar, back, level, until=until)
            else:  # tik in the first half of the bar, tak in the second
                play(kit, "tik", bar, back[:8] + "." * 8, level, until=until)
                play(kit, "tak", bar, "." * 8 + back[8:], level, until=until)
            play(kit, "snare", bar, groove["ghost"][pair], level, leave_out=0.3, until=until)
            if section["cymbal"] == "hat":
                play(kit, "hat", bar, groove["hat"][pair], level, leave_out=0.06, until=until)
                if turning and not fill:
                    strike(kit, "half", bar, 14, "x", level)
            elif section["cymbal"] == "ride":
                ride = "x...x..ox...x..." if pair else "x...x...x..ox..."
                play(kit, "ride", bar, ride, level, leave_out=0.08, until=until)
            if fill:
                for name, pattern in fill.items():
                    play(kit, name, bar, pattern, level)
        elif number == len(SECTIONS) - 1 and offset == 0:
            strike(kit, "kick", bar, 0, "X", V["drums"])  # the groove lands, the clocks go on

        # Percussion, leaving room for the fill
        if "hands" in plays:
            for name, patterns in hand.items():
                play(hands, name, bar, patterns[pair], V["drums"], leave_out=0.1,
                     until=10 if closing else 16)
    first += section["bars"]


# ── The room: early reflections and a short, dark tail ───────────────────────────────
def room(signal: np.ndarray, seed: int) -> np.ndarray:
    own = np.random.default_rng(seed)
    seconds = 0.5 + V["room"] * 2
    t = np.arange(int(seconds * RATE)) / RATE
    impulse = own.standard_normal(len(t)) * np.exp(-t / (seconds / 6)) * 0.35
    for _ in range(14):
        at = own.uniform(0.004, 0.06)
        impulse[int(at * RATE)] += own.choice([-1, 1]) * np.exp(-at / 0.03) * 12
    impulse = soften(impulse, 250, 4200)
    impulse /= np.sqrt((impulse**2).sum())
    size = 1 << int(np.ceil(np.log2(len(signal) + len(impulse))))
    return np.fft.irfft(np.fft.rfft(signal, size) * np.fft.rfft(impulse, size), size)[: len(signal)]


# The clocks lead; the kit is the background and the hands only colour it.
kit.sound *= 0.6
hands.sound *= 0.9
dry = clocks.sound + kit.sound + hands.sound
wet = np.stack([room(dry[:, 0], 1), room(dry[:, 1], 2)], axis=1)
stereo = dry + wet * V["room"] * 1.6

# Gentle tape-like saturation rounds off the peaks.
stereo /= np.percentile(np.abs(stereo), 99.95)
stereo = np.tanh(stereo * 0.9)
stereo *= 0.89 / np.abs(stereo).max()


def write(path: str, data: np.ndarray) -> None:
    with wave.open(path, "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes((np.clip(data, -1, 1) * 32767).astype("<i2").tobytes())


stems = os.environ.get("TICKER_STEMS")
if stems:
    os.makedirs(stems, exist_ok=True)
    scale = 0.89 / np.abs(dry).max()
    for name, track in (("clocks", clocks), ("drums", kit), ("hands", hands)):
        write(os.path.join(stems, f"{VARIANT}-{name}.wav"), track.sound * scale)

# Trim the tail once it has rung out.
quiet = np.where(np.abs(stereo).max(axis=1) > 0.002)[0]
stereo = stereo[: quiet[-1] + RATE // 4]
stereo[-(RATE // 4) :] *= np.linspace(1, 0, RATE // 4)[:, None] ** 2
write(OUT, stereo)
print(OUT, VARIANT, f"{len(stereo) / RATE:.1f} s", f"{V['bpm']} bpm", "+".join(V["grooves"]))
