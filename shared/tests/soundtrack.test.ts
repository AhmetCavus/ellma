import assert from "node:assert/strict";
import { test } from "node:test";
import { de } from "../src/locales/de.ts";
import { en } from "../src/locales/en.ts";
import {
  DEFAULT_FOCUS_SOUND,
  FOCUS_SOUNDS,
  isFocusSound,
  nextFocusSound,
  type FocusSound,
} from "../src/soundtrack.ts";

test("focus sounds: next goes through every sound once and starts again", () => {
  const heard: FocusSound[] = [DEFAULT_FOCUS_SOUND];
  for (let step = 1; step < FOCUS_SOUNDS.length; step++) {
    heard.push(nextFocusSound(heard[step - 1] as FocusSound));
  }
  assert.equal(new Set(heard).size, FOCUS_SOUNDS.length);
  assert.equal(nextFocusSound(heard[heard.length - 1] as FocusSound), DEFAULT_FOCUS_SOUND);
});

test("focus sounds: only known names are accepted from storage", () => {
  assert.ok(FOCUS_SOUNDS.every(isFocusSound));
  for (const value of ["ticker", "", null, undefined, 3, "toString"]) {
    assert.equal(isFocusSound(value), false, String(value));
  }
});

test("focus sounds: every sound has its own name in both languages", () => {
  for (const copy of [en, de]) {
    const names = FOCUS_SOUNDS.map((sound) => copy.focus.soundNames[sound]);
    assert.ok(names.every(Boolean));
    assert.equal(new Set(names).size, FOCUS_SOUNDS.length);
  }
});
