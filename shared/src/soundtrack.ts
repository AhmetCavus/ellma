import { GOAL_COLORS, type GoalColor } from "./contracts.js";

/**
 * The focus sound is a set of "ticker" pieces: tik-tak figures on a real watch over a
 * relaxed, funky bass and drum kit (recordings only; no chords or melody), arranged for ellma with
 * `docs/sound/compose-ticker.py`. Eight pieces suit a time of day, and each goal colour has a
 * piece of its own. This decides the order a session plays them in; the web app loads and
 * schedules the files.
 */
export const DAY_TRACKS = [
  "ticker",
  "bright",
  "deep",
  "night",
  "dawn",
  "drift",
  "dusk",
  "late",
] as const;
export type DayTrack = (typeof DAY_TRACKS)[number];
export type FocusTrack = DayTrack | GoalColor;
export const FOCUS_TRACKS: readonly FocusTrack[] = [...DAY_TRACKS, ...GOAL_COLORS];

/** Brighter pieces in the morning, deeper and softer ones in the evening and at night. */
export function tracksForHour(hour: number): DayTrack[] {
  if (hour >= 5 && hour < 11) {
    return ["bright", "dawn", "ticker"];
  }
  if (hour >= 11 && hour < 18) {
    return ["ticker", "drift", "bright", "deep"];
  }
  return ["night", "dusk", "late", "deep"];
}

/** A session without a goal opens with the first piece of its time of day. */
export function openingTrack(hour: number): DayTrack {
  return tracksForHour(hour)[0] ?? "ticker";
}

/** Where a session's playlist stands. Start every session from `SOUNDTRACK_START`. */
export type SoundtrackState = {
  /** The time-of-day pieces still to come, in shuffled order. */
  queue: DayTrack[];
  /** The last time-of-day piece, so none plays twice in a row. */
  lastDay: DayTrack | null;
  /** How many goal pieces have played, to take the goals in turn. */
  goalTurns: number;
  /** Whether the next piece is a goal's (when the focus has goal colours). */
  goalDue: boolean;
};

export const SOUNDTRACK_START: SoundtrackState = {
  queue: [],
  lastDay: null,
  goalTurns: 0,
  goalDue: true,
};

function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other] as T, copy[index] as T];
  }
  return copy;
}

/**
 * The next piece of a session. A focus on goals opens with the first goal's piece, then goal
 * pieces (taking the goals in turn, in the order of `goalColors`) and time-of-day pieces
 * alternate. A focus without goals plays the time of day: its opening piece, then that time's
 * pieces in shuffled order, never the same one twice in a row.
 */
export function nextFocusTrack(
  state: SoundtrackState,
  goalColors: readonly GoalColor[],
  hour: number,
  random: () => number = Math.random,
): { track: FocusTrack; state: SoundtrackState } {
  if (goalColors.length > 0 && state.goalDue) {
    const track = goalColors[state.goalTurns % goalColors.length] as GoalColor;
    return { track, state: { ...state, goalTurns: state.goalTurns + 1, goalDue: false } };
  }
  const fitting = tracksForHour(hour);
  let track: DayTrack;
  let queue = state.queue.filter((entry) => fitting.includes(entry));
  if (state.lastDay === null) {
    track = openingTrack(hour);
  } else {
    if (queue.length === 0) {
      queue = shuffled(fitting, random);
      // Never the same piece twice in a row across a reshuffle.
      if (queue[0] === state.lastDay && queue.length > 1) {
        queue.push(queue.shift() as DayTrack);
      }
    }
    track = queue.shift() ?? openingTrack(hour);
  }
  return { track, state: { ...state, queue, lastDay: track, goalDue: true } };
}
