import { getSettings } from "./settings";

/**
 * Action sounds are made in the browser with Web Audio; the focus sound (`ambience.ts`) uses
 * the same audio context. Sound is decoration only, so every failure is swallowed.
 */
export type SoundName = "complete" | "focusStart" | "focusEnd" | "reminder" | "notification";

type Note = { frequency: number; at: number; length: number; peak: number };

/** Soft sine notes, quiet enough for an office. */
const SOUNDS: Record<SoundName, Note[]> = {
  complete: [
    { frequency: 880, at: 0, length: 0.45, peak: 0.07 },
    { frequency: 1318.5, at: 0.09, length: 0.4, peak: 0.07 },
  ],
  // A calm step up: settling in.
  focusStart: [
    { frequency: 392, at: 0, length: 0.7, peak: 0.06 },
    { frequency: 587.33, at: 0.16, length: 0.9, peak: 0.055 },
  ],
  // The same step back down: letting go.
  focusEnd: [
    { frequency: 587.33, at: 0, length: 0.6, peak: 0.055 },
    { frequency: 392, at: 0.16, length: 0.9, peak: 0.06 },
  ],
  // Ellma finished something for you: one warm, rounded note with a soft overtone.
  notification: [
    { frequency: 659.25, at: 0, length: 0.7, peak: 0.055 },
    { frequency: 987.77, at: 0.11, length: 0.6, peak: 0.03 },
  ],
  // Three slow bell notes, far apart from the action sounds so it is recognisable.
  reminder: [
    { frequency: 659.25, at: 0, length: 1.3, peak: 0.06 },
    { frequency: 783.99, at: 0.28, length: 1.3, peak: 0.055 },
    { frequency: 987.77, at: 0.56, length: 1.7, peak: 0.05 },
  ],
};

let context: AudioContext | null = null;
let unlockAttached = false;

/** The page's one audio context, or null where the browser has none. */
export function audio(): AudioContext | null {
  try {
    if (!context) {
      const AudioContextClass =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) {
        return null;
      }
      context = new AudioContextClass();
    }
    if (!unlockAttached) {
      // Browsers keep audio suspended until the person has interacted with the page.
      unlockAttached = true;
      const unlock = () => {
        if (context?.state === "suspended") {
          void context.resume().catch(() => undefined);
        }
      };
      window.addEventListener("pointerdown", unlock, true);
      window.addEventListener("keydown", unlock, true);
    }
    if (context.state === "suspended") {
      void context.resume().catch(() => undefined);
    }
    return context;
  } catch {
    return null;
  }
}

/** Notifications and reminders follow their own switch; everything else is an action sound. */
const NOTIFYING: ReadonlySet<SoundName> = new Set(["notification", "reminder"]);
/** One interaction, one sound: a notification right after another sound stays quiet. */
const QUIET_AFTER_SOUND_MS = 2500;
let lastSoundAt = 0;

export function playSound(name: SoundName): void {
  const settings = getSettings();
  if (NOTIFYING.has(name) ? !settings.notificationSounds : !settings.sounds) {
    return;
  }
  const now = Date.now();
  if (name === "notification" && now - lastSoundAt < QUIET_AFTER_SOUND_MS) {
    return;
  }
  lastSoundAt = now;
  const output = audio();
  if (!output) {
    return;
  }
  try {
    const start = output.currentTime + 0.02;
    for (const note of SOUNDS[name]) {
      const from = start + note.at;
      const gain = output.createGain();
      gain.gain.setValueAtTime(0.0001, from);
      gain.gain.exponentialRampToValueAtTime(note.peak, from + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, from + note.length);
      gain.connect(output.destination);
      const oscillator = output.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = note.frequency;
      oscillator.connect(gain);
      oscillator.start(from);
      oscillator.stop(from + note.length + 0.05);
      oscillator.onended = () => gain.disconnect();
    }
  } catch {
    /* Decoration only. */
  }
}

/** The chime for finished steps and reached milestones. */
export function playChime(): void {
  playSound("complete");
}
