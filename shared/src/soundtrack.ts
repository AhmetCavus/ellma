/**
 * The ambient sounds of a focus, in the order "next sound" goes through them. The person
 * chooses one and it plays in every focus; the web app generates them
 * (`web/src/lib/soundscapes.ts`).
 */
export const FOCUS_SOUNDS = [
  "waterfall",
  "snowfall",
  "monsoon",
  "lightRain",
  "springBirds",
  "waves",
  "stream",
  "forestWind",
  "campfire",
  "summerNight",
  "calmTones",
  "singingBowls",
] as const;
export type FocusSound = (typeof FOCUS_SOUNDS)[number];

/** What plays until the person chooses. */
export const DEFAULT_FOCUS_SOUND: FocusSound = "waterfall";

/** Whether a stored or selected value names a sound. */
export function isFocusSound(value: unknown): value is FocusSound {
  return (FOCUS_SOUNDS as readonly unknown[]).includes(value);
}

/** The sound after this one; the first follows the last. */
export function nextFocusSound(sound: FocusSound): FocusSound {
  return FOCUS_SOUNDS[(FOCUS_SOUNDS.indexOf(sound) + 1) % FOCUS_SOUNDS.length] as FocusSound;
}
