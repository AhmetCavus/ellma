import { useCallback, useEffect, useRef, useState } from "react";
import { updateSettings, useSettings } from "./settings";

/** What the aurora answers: a surge of light for a start or finish, a shooting star for a step. */
export type AuroraCue = { kind: "surge" | "meteor"; id: number };

/** A session this young has just been started, even if focus mode opened only after it. */
const JUST_STARTED_MS = 8000;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** What the aurora needs to know about the focus on screen. */
type FocusState = {
  session: { id: string; startedAt: string } | null;
  /** Whether the success screen shows. */
  finished: boolean;
  /** The steps of a multiple focus that are ticked; null without one. */
  ticked: number | null;
};

/**
 * The stage behind focus mode: the last cue for the aurora and whether it moves. Cues follow
 * the state, not the buttons, so a focus controlled by voice gets the same answers. The
 * person's motion choice counts, before it the system's reduced motion.
 */
export function useFocusStage({ session, finished, ticked }: FocusState) {
  const { focusMotion } = useSettings();
  const [cue, setCue] = useState<AuroraCue | null>(null);
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_MOTION).matches);
  const send = useCallback(
    (kind: AuroraCue["kind"]) => setCue((last) => ({ kind, id: (last?.id ?? 0) + 1 })),
    [],
  );

  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const follow = () => setReduced(query.matches);
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, []);

  const opened = useRef(false);
  const sessionId = session?.id;
  useEffect(() => {
    const isNew =
      opened.current ||
      (session && Math.abs(Date.now() - Date.parse(session.startedAt)) < JUST_STARTED_MS);
    opened.current = true;
    if (sessionId && isNew) {
      send("surge");
    }
  }, [sessionId, send]);

  useEffect(() => {
    if (finished) {
      send("surge");
    }
  }, [finished, send]);

  const before = useRef(ticked);
  useEffect(() => {
    if (before.current !== null && ticked !== null && ticked > before.current) {
      send("meteor");
    }
    before.current = ticked;
  }, [ticked, send]);

  const moving = focusMotion ?? !reduced;
  return { cue, moving, toggleMotion: () => updateSettings({ focusMotion: !moving }) };
}
