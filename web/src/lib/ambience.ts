import type { FocusSound } from "@ellma/shared";
import { audio } from "./sound";
import { renderLoop } from "./soundscapes";

/**
 * Plays the focus sound: one ambient loop at a time, blended into the next when the person
 * changes it. Sound is decoration only, so without it the focus simply stays silent.
 */

/** Applied to every loop (see their levels), so the sound stays well under the other sounds. */
const AMBIENCE_LEVEL = 0.35;
const FADE_IN_SECONDS = 2.5;
const FADE_OUT_SECONDS = 1.4;

let current: { source: AudioBufferSourceNode; level: GainNode } | null = null;
/** The last loop, so a resumed focus plays at once. Only one is kept: each takes about 15 MB. */
let last: { sound: FocusSound; loop: AudioBuffer } | null = null;
/** Counts the requests, so a loop that is ready too late is dropped. */
let request = 0;

/** Moves a level towards a value from where it is now, also in the middle of another fade. */
function fade(output: AudioContext, level: AudioParam, value: number, seconds: number): void {
  const now = output.currentTime;
  level.cancelScheduledValues(now);
  level.setTargetAtTime(value, now, seconds / 4);
}

function silence(output: AudioContext): void {
  if (!current) {
    return;
  }
  const { source, level } = current;
  current = null;
  fade(output, level.gain, 0, FADE_OUT_SECONDS);
  source.onended = () => level.disconnect();
  source.stop(output.currentTime + FADE_OUT_SECONDS * 1.5);
}

/** Fades a sound in, in place of the one that plays; that one goes on until it is ready. */
export async function playAmbience(sound: FocusSound): Promise<void> {
  const mine = ++request;
  const output = audio();
  if (!output) {
    return;
  }
  try {
    const loop = last?.sound === sound ? last.loop : await renderLoop(sound);
    if (mine !== request) {
      return;
    }
    last = { sound, loop };
    silence(output);
    const source = output.createBufferSource();
    source.buffer = loop;
    source.loop = true;
    const level = output.createGain();
    level.gain.value = 0;
    source.connect(level).connect(output.destination);
    source.start();
    fade(output, level.gain, AMBIENCE_LEVEL, FADE_IN_SECONDS);
    current = { source, level };
  } catch {
    /* Decoration only. */
  }
}

export function stopAmbience(): void {
  request += 1;
  const output = current && audio();
  if (output) {
    silence(output);
  }
}
