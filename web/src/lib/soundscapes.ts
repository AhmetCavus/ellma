import type { FocusSound } from "@ellma/shared";

/**
 * The ambient sounds of a focus, made in the browser as in llmon: no files, no licences and no
 * requests. Each is rendered once, off the main thread, into a loop whose end is blended into
 * its start, so playing it needs a single node and no timers (hidden tabs slow those down).
 */
const RATE = 32_000;
const LOOP_SECONDS = 60;
/** Rendered beyond the loop's end and blended into its start. */
const SEAM_SECONDS = 4;
const LENGTH = LOOP_SECONDS + SEAM_SECONDS;

/** How loud each loop is on average, and the peak none may exceed. Sparse sounds are lower. */
const LEVELS: Record<FocusSound, number> = {
  waterfall: 0.07,
  snowfall: 0.045,
  monsoon: 0.075,
  lightRain: 0.05,
  springBirds: 0.03,
  waves: 0.07,
  stream: 0.055,
  forestWind: 0.06,
  campfire: 0.05,
  summerNight: 0.035,
  calmTones: 0.06,
  singingBowls: 0.05,
};
const PEAK = 0.6;

type Scene = (context: OfflineAudioContext, out: AudioNode) => void;

const between = (low: number, high: number) => low + Math.random() * (high - low);

/** Stereo noise with a different signal on each side, which makes it sound wide. */
function noise(context: OfflineAudioContext, kind: "white" | "brown"): AudioBufferSourceNode {
  const buffer = context.createBuffer(2, RATE * 11, RATE);
  for (let side = 0; side < 2; side += 1) {
    const data = buffer.getChannelData(side);
    let low = 0;
    for (let index = 0; index < data.length; index += 1) {
      const white = Math.random() * 2 - 1;
      low = (low + 0.02 * white) / 1.02;
      data[index] = kind === "white" ? white : low * 3.5;
    }
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start();
  return source;
}

function filter(
  context: OfflineAudioContext,
  type: BiquadFilterType,
  frequency: number,
  q = 0.7,
): BiquadFilterNode {
  const node = context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

function gain(context: BaseAudioContext, value: number): GainNode {
  const node = context.createGain();
  node.gain.value = value;
  return node;
}

function pan(context: OfflineAudioContext, value: number): StereoPannerNode {
  const node = context.createStereoPanner();
  node.pan.value = value;
  return node;
}

/** Connects the nodes in a row and returns the last one. */
function chain(first: AudioNode, ...others: AudioNode[]): AudioNode {
  return others.reduce((from, to) => from.connect(to), first);
}

/** Lets a parameter wander slowly around its value. */
function sway(context: OfflineAudioContext, target: AudioParam, seconds: number, depth: number) {
  const wave = context.createOscillator();
  wave.frequency.value = 1 / seconds;
  wave.connect(gain(context, depth)).connect(target);
  wave.start();
}

/** An echo of an open space: noise that dies away. */
function space(context: OfflineAudioContext, seconds: number): ConvolverNode {
  const buffer = context.createBuffer(2, Math.ceil(RATE * seconds), RATE);
  for (let side = 0; side < 2; side += 1) {
    const data = buffer.getChannelData(side);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / data.length) ** 3;
    }
  }
  const node = context.createConvolver();
  node.buffer = buffer;
  return node;
}

/** Falling water: a deep rumble, the body of the fall and a fine spray, each breathing slowly. */
const waterfall: Scene = (context, out) => {
  const rumble = gain(context, 1.1);
  chain(noise(context, "brown"), filter(context, "lowpass", 240), rumble, out);
  sway(context, rumble.gain, 13, 0.25);
  const body = gain(context, 0.34);
  const bodyTone = filter(context, "bandpass", 700, 0.45);
  chain(noise(context, "white"), bodyTone, body, out);
  sway(context, bodyTone.frequency, 17, 130);
  sway(context, body.gain, 7.3, 0.05);
  const spray = gain(context, 0.055);
  chain(noise(context, "white"), filter(context, "highpass", 2600), spray, out);
  sway(context, spray.gain, 9.1, 0.018);
};

/** One note of a bird: a pure tone that glides through the given frequencies. */
function chirp(
  context: OfflineAudioContext,
  out: AudioNode,
  at: number,
  seconds: number,
  glide: readonly number[],
  loudness: number,
) {
  const tone = context.createOscillator();
  tone.frequency.setValueCurveAtTime(Float32Array.from(glide), at, seconds);
  const envelope = gain(context, 0);
  envelope.gain.setValueCurveAtTime(
    Float32Array.from([0, 0.8, 1, 0.75, 0.35, 0].map((step) => step * loudness)),
    at,
    seconds,
  );
  tone.connect(envelope).connect(out);
  tone.start(at);
  tone.stop(at + seconds + 0.01);
}

/** The phrases birds sing; each returns how long it takes. */
const SONGS: readonly ((
  sing: (at: number, seconds: number, glide: readonly number[], loudness: number) => void,
  at: number,
  pitch: number,
) => number)[] = [
  // Two clear notes, the second lower, like a great tit.
  (sing, at, pitch) => {
    const times = Math.round(between(3, 5));
    for (let index = 0; index < times; index += 1) {
      sing(at + index * 0.42, 0.13, [pitch * 1.28, pitch * 1.3, pitch * 1.27], 0.8);
      sing(at + index * 0.42 + 0.18, 0.17, [pitch, pitch * 1.01, pitch * 0.98], 1);
    }
    return times * 0.42;
  },
  // A falling run that speeds up, like a chaffinch.
  (sing, at, pitch) => {
    let time = at;
    for (let index = 0; index < 11; index += 1) {
      const height = pitch * (1.45 - index * 0.055);
      sing(time, 0.075, [height * 1.12, height, height * 0.86], 0.5 + index * 0.04);
      time += 0.14 - index * 0.005;
    }
    sing(time, 0.22, [pitch * 0.9, pitch * 1.35, pitch * 0.8], 1);
    return time + 0.22 - at;
  },
  // Slow, whistled notes, like a blackbird.
  (sing, at, pitch) => {
    let time = at;
    for (let index = 0; index < 4; index += 1) {
      const from = pitch * between(0.5, 0.72);
      const seconds = between(0.18, 0.36);
      sing(time, seconds, [from, from * between(0.9, 1.2), from * between(0.85, 1.15)], 0.9);
      time += seconds + between(0.05, 0.14);
    }
    return time - at;
  },
];

/** Birds near and far in the open, over a light wind. */
const springBirds: Scene = (context, out) => {
  const wind = gain(context, 0.1);
  chain(noise(context, "brown"), filter(context, "lowpass", 480), wind, out);
  sway(context, wind.gain, 15, 0.05);
  const air = space(context, 1.8);
  chain(air, gain(context, 0.16), out);
  for (let bird = 0; bird < 4; bird += 1) {
    const nearness = [1, 0.6, 0.35, 0.2][bird]!;
    const place = pan(context, [-0.35, 0.55, -0.8, 0.15][bird]!);
    chain(place, gain(context, 0.22 * nearness), out);
    chain(place, gain(context, 0.5), air);
    const song = SONGS[bird % SONGS.length]!;
    const pitch = between(2900, 3900);
    const sing = (at: number, seconds: number, glide: readonly number[], loudness: number) => {
      if (at + seconds < LENGTH) {
        chirp(context, place, at, seconds, glide, loudness);
      }
    };
    for (let at = between(0.5, 6); at < LENGTH; at += between(2.5, 15)) {
      at += song(sing, at, pitch * between(0.97, 1.03));
    }
  }
};

/** Waves on a beach: each swells, breaks and runs out; the next one is never the same. */
const waves: Scene = (context, out) => {
  chain(noise(context, "brown"), filter(context, "lowpass", 160), gain(context, 0.55), out);
  for (const side of [-0.45, 0.45]) {
    const surf = gain(context, 0.03);
    const tone = filter(context, "lowpass", 500, 0.4);
    chain(noise(context, "white"), tone, surf, pan(context, side), out);
    let at = side < 0 ? 0.2 : 4.5;
    while (at < LENGTH - 0.5) {
      const swell = between(3, 4.2);
      const run = between(4, 6);
      const height = between(0.22, 0.42);
      surf.gain.setTargetAtTime(height, at, swell * 0.5);
      surf.gain.setTargetAtTime(0.03, at + swell, run * 0.3);
      tone.frequency.setTargetAtTime(between(1900, 3000), at + swell * 0.3, swell * 0.4);
      tone.frequency.setTargetAtTime(480, at + swell + 0.4, run * 0.28);
      at += swell + run;
    }
  }
};

/** Short sounds scattered at random over the whole loop; see `scatter`. */
type Grain = {
  /** How many fall per second. */
  rate: number;
  /** The loudest one; most are much softer. */
  loudness: number;
  seconds: number;
  /** One sample of a grain, `at` seconds after its start. `pitch` is random between 0 and 1. */
  sample: (at: number, pitch: number) => number;
};

/** Thousands of nodes would be slow, so grains are written into a buffer, from a few shapes. */
function scatter(context: OfflineAudioContext, grain: Grain): AudioBufferSourceNode {
  const buffer = context.createBuffer(2, RATE * LENGTH, RATE);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const length = Math.floor(grain.seconds * RATE);
  const shapes = Array.from({ length: 24 }, () => {
    const pitch = Math.random();
    return Float32Array.from({ length }, (_, index) => {
      const end = Math.min(1, (length - index) / 60); // no click where the grain is cut
      return grain.sample(index / RATE, pitch) * end;
    });
  });
  for (let count = 0; count < LENGTH * grain.rate; count += 1) {
    const shape = shapes[Math.floor(Math.random() * shapes.length)]!;
    const start = Math.floor(Math.random() * (buffer.length - length));
    const loudness = grain.loudness * Math.random() ** 3;
    const side = Math.random();
    for (let index = 0; index < length; index += 1) {
      const value = shape[index]! * loudness;
      left[start + index]! += value * (1 - side);
      right[start + index]! += value * side;
    }
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.start();
  return source;
}

/** A drop on a surface: a short tone that starts softly. */
const drop =
  (low: number, high: number, fade: number): Grain["sample"] =>
  (at, pitch) =>
    Math.sin(2 * Math.PI * (low + (high - low) * pitch) * at) *
    Math.exp(-at / fade) *
    Math.min(1, at / 0.0004);

/** Gusts: a level that rises and falls at its own, irregular pace between two values. */
function gusts(param: AudioParam, low: number, high: number, seconds: number) {
  let at = 0;
  param.setValueAtTime(between(low, high), 0);
  while (at < LENGTH) {
    const next = seconds * between(0.6, 1.5);
    param.setTargetAtTime(low + (high - low) * Math.random() ** 1.4, at, next * 0.4);
    at += next;
  }
}

/** Falling snow: hushed winter air, a far wind that comes and goes and the faintest flakes. */
const snowfall: Scene = (context, out) => {
  const hush = gain(context, 0.8);
  chain(noise(context, "brown"), filter(context, "lowpass", 260), hush, out);
  sway(context, hush.gain, 21, 0.2);
  for (const side of [-0.5, 0.5]) {
    const wind = gain(context, 0);
    const tone = filter(context, "bandpass", 420, 1.6);
    chain(noise(context, "white"), tone, wind, pan(context, side), out);
    gusts(wind.gain, 0.03, 0.2, 7);
    gusts(tone.frequency, 300, 620, 9);
  }
  chain(
    scatter(context, { rate: 30, loudness: 0.03, seconds: 0.02, sample: drop(2600, 5200, 0.003) }),
    filter(context, "lowpass", 5000),
    out,
  );
};

/** Monsoon: dense, heavy rain in slow gusts, with thunder rolling far away. */
const monsoon: Scene = (context, out) => {
  const fall = gain(context, 0.26);
  chain(
    noise(context, "white"),
    filter(context, "highpass", 350),
    filter(context, "lowpass", 4200),
    fall,
    out,
  );
  gusts(fall.gain, 0.2, 0.34, 6);
  chain(noise(context, "brown"), filter(context, "lowpass", 420), gain(context, 0.9), out);
  chain(
    scatter(context, { rate: 90, loudness: 0.3, seconds: 0.03, sample: drop(500, 2200, 0.005) }),
    out,
  );
  for (const start of [between(9, 15), between(36, 42)]) {
    const thunder = gain(context, 0);
    chain(
      noise(context, "brown"),
      filter(context, "lowpass", 130),
      thunder,
      pan(context, between(-0.6, 0.6)),
      out,
    );
    // It rolls: a few swells that follow each other, each softer than the last.
    let at = start;
    for (let roll = 0; roll < 4; roll += 1) {
      thunder.gain.setTargetAtTime(between(1.6, 2.6) / (1 + roll * 0.6), at, 0.35);
      thunder.gain.setTargetAtTime(0.25 / (1 + roll), at + 1, 0.7);
      at += between(1.4, 2.4);
    }
    thunder.gain.setTargetAtTime(0, at, 1.6);
  }
};

/** Light rain: a thin veil, with single drops close by on leaves and in puddles. */
const lightRain: Scene = (context, out) => {
  const fall = gain(context, 0.11);
  chain(
    noise(context, "white"),
    filter(context, "highpass", 1100),
    filter(context, "lowpass", 5200),
    fall,
    out,
  );
  sway(context, fall.gain, 19, 0.025);
  chain(noise(context, "brown"), filter(context, "lowpass", 300), gain(context, 0.28), out);
  chain(
    scatter(context, { rate: 20, loudness: 0.22, seconds: 0.04, sample: drop(1100, 3400, 0.006) }),
    out,
  );
  chain(
    scatter(context, { rate: 3, loudness: 0.28, seconds: 0.09, sample: drop(480, 1100, 0.016) }),
    out,
  );
};

/** A forest stream: water over stones, with bubbles whose pitch rises as they burst. */
const stream: Scene = (context, out) => {
  const body = gain(context, 0.2);
  const tone = filter(context, "bandpass", 620, 0.6);
  chain(noise(context, "white"), tone, body, out);
  gusts(body.gain, 0.14, 0.24, 3);
  gusts(tone.frequency, 480, 820, 2.5);
  chain(noise(context, "brown"), filter(context, "lowpass", 260), gain(context, 0.35), out);
  chain(noise(context, "white"), filter(context, "highpass", 2400), gain(context, 0.018), out);
  const bubble =
    (low: number, high: number): Grain["sample"] =>
    (at, pitch) => {
      const start = low + (high - low) * pitch;
      const swell = Math.min(1, at / 0.006) * Math.exp(-at / 0.022);
      return Math.sin(2 * Math.PI * (start * at + start * 3 * at * at)) * swell;
    };
  chain(
    scatter(context, { rate: 34, loudness: 0.3, seconds: 0.12, sample: bubble(380, 1300) }),
    out,
  );
  chain(
    scatter(context, { rate: 7, loudness: 0.34, seconds: 0.12, sample: bubble(220, 480) }),
    out,
  );
};

/** Wind in the trees: gusts that move the leaves, from one side to the other. */
const forestWind: Scene = (context, out) => {
  chain(noise(context, "brown"), filter(context, "lowpass", 220), gain(context, 0.5), out);
  for (const side of [-0.55, 0, 0.55]) {
    // One control drives the wind and the leaves, so they swell together.
    const force = context.createConstantSource();
    force.offset.value = 0;
    gusts(force.offset, 0.12, 1, 5.5);
    force.start();
    const place = pan(context, side);
    place.connect(out);
    const wind = gain(context, 0);
    force.connect(gain(context, 0.24)).connect(wind.gain);
    const tone = filter(context, "bandpass", 340, 0.6);
    force.connect(gain(context, 260)).connect(tone.frequency);
    chain(noise(context, "white"), tone, wind, place);
    const leaves = gain(context, 0);
    force.connect(gain(context, 0.05)).connect(leaves.gain);
    chain(
      noise(context, "white"),
      filter(context, "highpass", 1700),
      filter(context, "lowpass", 5200),
      leaves,
      place,
    );
  }
};

/** A campfire: a low, uneven flame with soft crackles and a dull pop now and then. */
const campfire: Scene = (context, out) => {
  const flame = gain(context, 0.7);
  chain(noise(context, "brown"), filter(context, "lowpass", 360), flame, out);
  gusts(flame.gain, 0.45, 0.95, 1.6);
  const breath = gain(context, 0.03);
  chain(noise(context, "white"), filter(context, "bandpass", 1100, 0.5), breath, out);
  gusts(breath.gain, 0.015, 0.05, 1.1);
  const crackle =
    (fade: number): Grain["sample"] =>
    (at) =>
      (Math.random() * 2 - 1) * Math.exp(-at / fade) * Math.min(1, at / 0.0003);
  chain(
    scatter(context, { rate: 11, loudness: 0.8, seconds: 0.02, sample: crackle(0.0025) }),
    filter(context, "bandpass", 2300, 0.5),
    out,
  );
  chain(
    scatter(context, { rate: 1.3, loudness: 1.3, seconds: 0.07, sample: crackle(0.011) }),
    filter(context, "bandpass", 750, 0.8),
    out,
  );
};

/** A summer night: crickets near and far over still, warm air. */
const summerNight: Scene = (context, out) => {
  const air = gain(context, 0.42);
  chain(noise(context, "brown"), filter(context, "lowpass", 340), air, out);
  sway(context, air.gain, 17, 0.1);
  const open = space(context, 1.6);
  chain(open, gain(context, 0.08), out);
  for (const cricket of [
    { pitch: 3350, pulses: 3, pause: 0.95, loudness: 0.05, side: -0.6 },
    { pitch: 3720, pulses: 4, pause: 1.35, loudness: 0.03, side: 0.5 },
    { pitch: 3100, pulses: 2, pause: 1.7, loudness: 0.022, side: 0.1 },
  ]) {
    const tone = context.createOscillator();
    tone.frequency.value = cricket.pitch;
    tone.start();
    const voice = gain(context, 0);
    const place = pan(context, cricket.side);
    chain(tone, voice, place, out);
    place.connect(open);
    let at = between(0.2, 1);
    while (at < LENGTH - 1) {
      const loudness = cricket.loudness * between(0.7, 1);
      for (let pulse = 0; pulse < cricket.pulses; pulse += 1) {
        voice.gain.setTargetAtTime(loudness, at + pulse * 0.052, 0.006);
        voice.gain.setTargetAtTime(0, at + pulse * 0.052 + 0.022, 0.008);
      }
      // Now and then it falls silent for a while.
      at += Math.random() < 0.07 ? between(3, 7) : cricket.pause * between(0.92, 1.1);
    }
  }
};

/** Long soft chords that melt into each other; the last one leads back to the first. */
const CHORDS = [
  [110, 164.81, 220, 277.18, 329.63],
  [92.5, 138.59, 220, 277.18, 415.3],
  [73.42, 146.83, 220, 277.18, 369.99],
  [82.41, 164.81, 207.65, 246.94, 369.99],
] as const;

const calmTones: Scene = (context, out) => {
  const hall = space(context, 4);
  chain(hall, gain(context, 0.12), out);
  const warm = filter(context, "lowpass", 900, 0.3);
  warm.connect(out);
  warm.connect(hall);
  sway(context, warm.frequency, 23, 260);
  const each = LOOP_SECONDS / CHORDS.length;
  // One more than fits, so the seam blends the first chord with itself.
  for (let index = 0; index * each < LENGTH; index += 1) {
    const at = index * each;
    const end = Math.min(LENGTH, at + each + 3);
    CHORDS[index % CHORDS.length]!.forEach((pitch, voice) => {
      const envelope = gain(context, 0);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(0.13 / (1 + voice * 0.35), Math.min(at + 5, end));
      envelope.gain.setTargetAtTime(0, at + each - 2.5, 1.6);
      chain(envelope, pan(context, (voice % 2 ? 1 : -1) * voice * 0.14), warm);
      for (const detune of [-5, 5]) {
        const tone = context.createOscillator();
        tone.type = voice < 2 ? "triangle" : "sine";
        tone.frequency.value = pitch;
        tone.detune.value = detune;
        tone.connect(envelope);
        tone.start(at);
        tone.stop(end);
      }
    });
  }
};

/** Singing bowls: struck softly and far apart; each rings for long and beats slowly. */
const singingBowls: Scene = (context, out) => {
  const hall = space(context, 5);
  chain(hall, gain(context, 0.1), out);
  chain(noise(context, "brown"), filter(context, "lowpass", 200), gain(context, 0.05), out);
  const pitches = [146.83, 220, 174.61, 196, 130.81, 220];
  const each = LOOP_SECONDS / pitches.length;
  for (let index = 0; index * each < LENGTH; index += 1) {
    const at = index * each + 0.05;
    const pitch = pitches[index % pitches.length]!;
    const place = pan(context, index % 2 ? 0.3 : -0.3);
    place.connect(out);
    place.connect(hall);
    for (const { ratio, loudness, rings } of [
      { ratio: 1, loudness: 0.3, rings: 6 },
      { ratio: 2.71, loudness: 0.1, rings: 3.6 },
      { ratio: 5.1, loudness: 0.025, rings: 1.8 },
    ]) {
      // Two tones a fraction apart: that is the slow beating of a real bowl.
      for (const apart of [-0.35, 0.35]) {
        const tone = context.createOscillator();
        tone.frequency.value = pitch * ratio + apart;
        const envelope = gain(context, 0);
        envelope.gain.setTargetAtTime(loudness, at, 0.05);
        envelope.gain.setTargetAtTime(0, at + 0.3, rings);
        tone.connect(envelope).connect(place);
        tone.start(at);
      }
    }
  }
};

const SCENES: Record<FocusSound, Scene> = {
  waterfall,
  snowfall,
  monsoon,
  lightRain,
  springBirds,
  waves,
  stream,
  forestWind,
  campfire,
  summerNight,
  calmTones,
  singingBowls,
};

/** Renders a sound as a loop without a gap, at its level. */
export async function renderLoop(sound: FocusSound): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(2, RATE * LENGTH, RATE);
  SCENES[sound](context, context.destination);
  const rendered = await context.startRendering();
  const loop = new AudioBuffer({
    length: RATE * LOOP_SECONDS,
    numberOfChannels: 2,
    sampleRate: RATE,
  });
  const seam = RATE * SEAM_SECONDS;
  let energy = 0;
  let peak = 0;
  for (let side = 0; side < 2; side += 1) {
    const from = rendered.getChannelData(side);
    const to = loop.getChannelData(side);
    to.set(from.subarray(0, to.length));
    for (let index = 0; index < seam; index += 1) {
      // Equal power: the two signals are unrelated, so their squares add up.
      const turn = (index / seam) * (Math.PI / 2);
      to[index] = from[index]! * Math.sin(turn) + from[to.length + index]! * Math.cos(turn);
    }
    for (const value of to) {
      energy += value * value;
      peak = Math.max(peak, Math.abs(value));
    }
  }
  const average = Math.sqrt(energy / (loop.length * 2));
  const scale = Math.min(LEVELS[sound] / average, PEAK / peak);
  for (let side = 0; side < 2; side += 1) {
    const data = loop.getChannelData(side);
    for (let index = 0; index < data.length; index += 1) {
      data[index]! *= scale;
    }
  }
  return loop;
}
