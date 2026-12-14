import assert from "node:assert/strict";
import { test } from "node:test";
import { GOAL_COLORS, type GoalColor } from "../src/contracts.ts";
import {
  DAY_TRACKS,
  nextFocusTrack,
  openingTrack,
  SOUNDTRACK_START,
  tracksForHour,
  type FocusTrack,
} from "../src/soundtrack.ts";

/** A small seeded generator, so shuffles are the same on every run. */
function seeded(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1_103_515_245 + 12_345) % 2 ** 31;
    return value / 2 ** 31;
  };
}

function playlist(goalColors: GoalColor[], hour: number, length: number, seed = 1): FocusTrack[] {
  const random = seeded(seed);
  let state = SOUNDTRACK_START;
  const tracks: FocusTrack[] = [];
  for (let index = 0; index < length; index++) {
    const next = nextFocusTrack(state, goalColors, hour, random);
    tracks.push(next.track);
    state = next.state;
  }
  return tracks;
}

const isDay = (track: FocusTrack) => (DAY_TRACKS as readonly string[]).includes(track);

test("soundtrack: eight time-of-day pieces, at least three for each time", () => {
  assert.equal(DAY_TRACKS.length, 8);
  for (const hour of [6, 14, 22]) {
    assert.ok(tracksForHour(hour).length >= 3, `hour ${hour}`);
  }
  const used = new Set([6, 14, 22].flatMap((hour) => tracksForHour(hour)));
  assert.deepEqual([...used].sort(), [...DAY_TRACKS].sort());
  assert.equal(openingTrack(6), "bright");
  assert.equal(openingTrack(14), "ticker");
  assert.equal(openingTrack(22), "night");
});

test("soundtrack: free focus at night opens with the night piece and stays at night", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const tracks = playlist([], 22, 30, seed);
    assert.equal(tracks[0], "night");
    assert.ok(tracks.every((track) => tracksForHour(22).includes(track as never)));
    tracks
      .slice(1)
      .forEach((track, index) => assert.notEqual(track, tracks[index], `seed ${seed}`));
  }
});

test("soundtrack: free focus in the afternoon rotates through several pieces", () => {
  const tracks = playlist([], 14, 12);
  assert.ok(new Set(tracks).size >= 3);
});

test("soundtrack: a single goal opens with its piece and alternates with the time of day", () => {
  const tracks = playlist(["teal"], 14, 9);
  assert.equal(tracks[0], "teal");
  tracks.forEach((track, index) => {
    if (index % 2 === 0) {
      assert.equal(track, "teal");
    } else {
      assert.ok(tracksForHour(14).includes(track as never), `${index}: ${track}`);
    }
  });
});

test("soundtrack: a multiple focus takes its goals in turn", () => {
  const tracks = playlist(["apple", "sky"], 9, 9);
  assert.deepEqual(
    tracks.filter((_, index) => index % 2 === 0),
    ["apple", "sky", "apple", "sky", "apple"],
  );
  assert.ok(tracks.filter((_, index) => index % 2 === 1).every(isDay));
});

test("soundtrack: time-of-day pieces between goal pieces do not repeat back to back", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const days = playlist(["leaf"], 22, 40, seed).filter(isDay);
    days.slice(1).forEach((track, index) => assert.notEqual(track, days[index], `seed ${seed}`));
  }
});

test("soundtrack: every goal colour is a track", () => {
  for (const color of GOAL_COLORS) {
    assert.equal(playlist([color], 14, 1)[0], color);
  }
});
