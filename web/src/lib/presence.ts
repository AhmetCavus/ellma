import { useEffect, useRef } from "react";
import { isRemindable, reminderDueAt, type GoalColor, type GuideStep } from "@ellma/shared";
import { useSettings } from "./settings";
import { playSound, setAmbienceColors, startAmbience, stopAmbience } from "./sound";

/**
 * Plays the focus soundscape for as long as a session runs and the person wants it, with
 * the pieces of the session's goal colours (see `focusColors`).
 */
export function useFocusAmbience(focusing: boolean, goalColors: readonly GoalColor[]): void {
  const { ambience } = useSettings();
  const colorsKey = goalColors.join(" ");
  const latestColors = useRef(goalColors);
  latestColors.current = goalColors;
  useEffect(() => {
    if (!focusing || !ambience) {
      return;
    }
    startAmbience(latestColors.current);
    return stopAmbience;
  }, [ambience, focusing]);
  useEffect(() => {
    setAmbienceColors(latestColors.current);
  }, [colorsKey]);
}

function isAway(): boolean {
  return document.hidden || !document.hasFocus();
}

/**
 * When the person has left the tab for a while and a step is waiting, Ellma plays a soft
 * sound and puts the step into the tab title. Coming back clears it and resets the count.
 */
export function useAwayReminder(step: GuideStep, title: string): void {
  const { reminders } = useSettings();
  const latest = useRef({ step, title });
  latest.current = { step, title };

  useEffect(() => {
    if (!reminders) {
      return;
    }
    let awaySince: number | null = isAway() ? Date.now() : null;
    let sent = 0;
    let originalTitle: string | null = null;

    const restoreTitle = () => {
      if (originalTitle !== null) {
        document.title = originalTitle;
        originalTitle = null;
      }
    };
    const onPresenceChange = () => {
      if (!isAway()) {
        awaySince = null;
        sent = 0;
        restoreTitle();
      } else if (awaySince === null) {
        awaySince = Date.now();
      }
    };
    // Background tabs throttle timers to about once a minute, which is precise enough here.
    const timer = window.setInterval(() => {
      if (awaySince === null) {
        return;
      }
      const due = reminderDueAt(awaySince, sent);
      if (due === null || Date.now() < due || !isRemindable(latest.current.step)) {
        return;
      }
      sent += 1;
      playSound("reminder");
      if (originalTitle === null) {
        originalTitle = document.title;
      }
      document.title = latest.current.title;
    }, 20_000);

    document.addEventListener("visibilitychange", onPresenceChange);
    window.addEventListener("blur", onPresenceChange);
    window.addEventListener("focus", onPresenceChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onPresenceChange);
      window.removeEventListener("blur", onPresenceChange);
      window.removeEventListener("focus", onPresenceChange);
      restoreTitle();
    };
  }, [reminders]);
}
