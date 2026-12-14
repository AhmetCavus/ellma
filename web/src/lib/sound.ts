import { nextFocusTrack, SOUNDTRACK_START, type FocusTrack, type GoalColor } from "@ellma/shared";
import { getSettings } from "./settings";

/**
 * Action sounds are made in the browser with Web Audio; the focus sound plays ticker
 * pieces that ship with the app. Nothing is loaded from elsewhere. Sound is decoration
 * only, so every failure is swallowed.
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

function audio(): AudioContext | null {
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

/**
 * The focus sound is 16 "ticker" pieces that ship with the app in `public/sounds`: tik-tak
 * figures on a real watch over a relaxed, funky bass and drum kit (recordings only), arranged for
 * ellma with `docs/sound/compose-ticker.py`. Eight suit a time of day and eight belong to the goal
 * colours. `nextFocusTrack` (shared) picks the order: a focus on goals opens with its goal's
 * piece and alternates goal pieces with time-of-day pieces; a focus without a goal plays the
 * time of day in a shuffled order. A short pause separates the pieces, and each piece is
 * downloaded only when it is about to play.
 */
function trackFile(track: FocusTrack): string {
  return `watch-${track === "ticker" ? "day" : track}.mp3`;
}

/** The pieces are levelled alike (−24 LUFS); this keeps them well under the other sounds. */
const AMBIENCE_LEVEL = 0.3;
/** Background tabs run timers about once a minute, so playback is scheduled well ahead. */
const SCHEDULE_AHEAD_SECONDS = 150;
/** How long the current piece fades out when the person skips to the next. */
const SKIP_FADE_SECONDS = 0.45;

const recordings = new Map<string, Promise<AudioBuffer | null>>();

function recording(output: AudioContext, file: string): Promise<AudioBuffer | null> {
  let loading = recordings.get(file);
  if (!loading) {
    loading = fetch(`${import.meta.env.BASE_URL}sounds/${file}`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(response)))
      .then((bytes) => output.decodeAudioData(bytes))
      .catch(() => {
        recordings.delete(file);
        return null;
      });
    recordings.set(file, loading);
  }
  return loading;
}

type Ambience = {
  gain: GainNode;
  stop: () => void;
  setColors: (colors: readonly GoalColor[]) => void;
  skip: () => void;
};
let ambience: Ambience | null = null;
let currentTrack: FocusTrack | null = null;
const trackListeners = new Set<() => void>();

function setCurrentTrack(track: FocusTrack | null): void {
  currentTrack = track;
  trackListeners.forEach((listener) => listener());
}

/** The piece that is playing (or about to), for the caption in focus mode. */
export function playingTrack(): FocusTrack | null {
  return currentTrack;
}

export function onTrackChange(listener: () => void): () => void {
  trackListeners.add(listener);
  return () => trackListeners.delete(listener);
}

const between = (low: number, high: number) => low + Math.random() * (high - low);

/**
 * Starts the focus sound for a session on these goal colours (none for a focus without a
 * goal). New colours from `setAmbienceColors` apply from the next piece that is scheduled.
 */
export function startAmbience(goalColors: readonly GoalColor[] = []): void {
  if (ambience) {
    return;
  }
  const output = audio();
  if (!output) {
    return;
  }
  try {
    const gain = output.createGain();
    gain.gain.setValueAtTime(0.0001, output.currentTime);
    gain.gain.exponentialRampToValueAtTime(AMBIENCE_LEVEL, output.currentTime + 2);
    gain.connect(output.destination);
    /** Every piece that plays or is scheduled, each with its own gain so it can fade alone. */
    type Piece = {
      source: AudioBufferSourceNode;
      fader: GainNode;
      buffer: AudioBuffer;
      track: FocusTrack;
      start: number;
      label: number;
    };
    const pieces = new Set<Piece>();
    let stopped = false;
    let colors = [...goalColors];
    let playlist = SOUNDTRACK_START;

    const nextTrack = (at: Date): FocusTrack => {
      const next = nextFocusTrack(playlist, colors, at.getHours());
      playlist = next.state;
      return next.track;
    };

    const play = (buffer: AudioBuffer, at: number, track: FocusTrack, fadeIn = 0) => {
      const source = output.createBufferSource();
      source.buffer = buffer;
      const fader = output.createGain();
      if (fadeIn > 0) {
        fader.gain.setValueAtTime(0.0001, at);
        fader.gain.exponentialRampToValueAtTime(1, at + fadeIn);
      }
      source.connect(fader);
      fader.connect(gain);
      source.start(at);
      const delay = Math.max(0, (at - output.currentTime) * 1000);
      const label = window.setTimeout(() => setCurrentTrack(track), delay);
      const piece: Piece = { source, fader, buffer, track, start: at, label };
      pieces.add(piece);
      source.onended = () => {
        pieces.delete(piece);
        source.disconnect();
        fader.disconnect();
      };
    };

    /** Stops a piece at `at` (now if omitted), fading it out first when it is playing. */
    const end = (piece: Piece, at?: number) => {
      window.clearTimeout(piece.label);
      piece.source.onended = null;
      pieces.delete(piece);
      try {
        if (at === undefined) {
          piece.source.stop();
        } else {
          piece.fader.gain.setValueAtTime(
            Math.max(piece.fader.gain.value, 0.0001),
            output.currentTime,
          );
          piece.fader.gain.exponentialRampToValueAtTime(0.0001, at);
          piece.source.stop(at);
        }
      } catch {
        /* Already over. */
      }
      window.setTimeout(
        () => {
          piece.source.disconnect();
          piece.fader.disconnect();
        },
        Math.max(0, (at ?? output.currentTime) - output.currentTime) * 1000 + 100,
      );
    };

    let scheduledUntil = output.currentTime + 0.4;
    let busy = false;
    const fill = async () => {
      if (busy) {
        return;
      }
      busy = true;
      try {
        while (!stopped && scheduledUntil < output.currentTime + SCHEDULE_AHEAD_SECONDS) {
          const from = Math.max(scheduledUntil, output.currentTime + 0.3);
          const track = nextTrack(new Date(Date.now() + (from - output.currentTime) * 1000));
          const buffer = await recording(output, trackFile(track));
          if (stopped) {
            return;
          }
          if (!buffer) {
            // Offline or blocked: stay silent and try again later.
            scheduledUntil = output.currentTime + 60;
            return;
          }
          // Measured again after loading: a skip may have moved the next start meanwhile.
          const start = Math.max(scheduledUntil, output.currentTime + 0.1);
          play(buffer, start, track);
          scheduledUntil = start + buffer.duration + between(6, 14);
        }
      } finally {
        busy = false;
      }
    };
    void fill();
    const timer = window.setInterval(() => void fill(), 15_000);

    /**
     * Fades out what plays and starts the next piece. Everything already scheduled moves
     * forward together, because the playlist has moved past those pieces and dropping one
     * would break its order; without any, a newly chosen piece starts.
     */
    const skip = () => {
      if (stopped) {
        return;
      }
      const now = output.currentTime;
      const begin = now + SKIP_FADE_SECONDS;
      const upcoming = [...pieces]
        .filter((piece) => piece.start > now)
        .sort((a, b) => a.start - b.start);
      [...pieces].forEach((piece) => end(piece, piece.start > now ? undefined : begin));
      const next = upcoming[0];
      if (next) {
        const forward = next.start - begin;
        upcoming.forEach((piece) =>
          play(piece.buffer, piece.start - forward, piece.track, piece === next ? 0.6 : 0),
        );
        scheduledUntil -= forward;
      } else {
        scheduledUntil = begin;
      }
      void fill();
    };

    ambience = {
      gain,
      setColors: (next) => {
        colors = [...next];
      },
      skip,
      stop: () => {
        stopped = true;
        window.clearInterval(timer);
        setCurrentTrack(null);
        [...pieces].forEach((piece) => end(piece));
        gain.disconnect();
      },
    };
  } catch {
    ambience = null;
  }
}

/** Switches to the next piece at once (the track label in focus mode). */
export function skipAmbienceTrack(): void {
  ambience?.skip();
}

/** The session's goals changed while the sound plays: the next pieces follow them. */
export function setAmbienceColors(colors: readonly GoalColor[]): void {
  ambience?.setColors(colors);
}

export function stopAmbience(): void {
  const running = ambience;
  if (!running || !context) {
    return;
  }
  ambience = null;
  try {
    const now = context.currentTime;
    running.gain.gain.cancelScheduledValues(now);
    running.gain.gain.setValueAtTime(Math.max(running.gain.gain.value, 0.0001), now);
    running.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    window.setTimeout(() => {
      try {
        running.stop();
      } catch {
        /* Already stopped. */
      }
    }, 900);
  } catch {
    /* Decoration only. */
  }
}
