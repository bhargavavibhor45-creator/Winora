import { test } from "node:test";
import assert from "node:assert/strict";
import { scheduleMatches } from "../services/scheduler.js";

const START = new Date("2026-01-01T00:00:00.000Z");

test("scheduler: assigns a time and venue to every real match", () => {
  const matches = [
    { _id: "m1", round: 1, slot: 0, homeTeam: "a", awayTeam: "b" },
    { _id: "m2", round: 1, slot: 1, homeTeam: "c", awayTeam: "d" },
  ];
  const result = scheduleMatches(matches, {
    venues: ["V1", "V2"],
    startDate: START,
    restHours: 24,
    matchesPerDay: 4,
  });
  assert.equal(result.length, 2);
  for (const a of result) {
    assert.ok(a.scheduledAt instanceof Date);
    assert.ok(a.venue);
  }
});

test("scheduler: skips BYE and placeholder matches", () => {
  const matches = [
    { _id: "m1", round: 1, slot: 0, homeTeam: "a", awayTeam: "b" },
    { _id: "bye", round: 1, slot: 1, homeTeam: "c", awayTeam: null, isBye: true },
    { _id: "ph", round: 2, slot: 0, homeTeam: null, awayTeam: null },
  ];
  const result = scheduleMatches(matches, { venues: ["V1"], startDate: START });
  assert.equal(result.length, 1);
  assert.equal(result[0]._id, "m1");
});

test("scheduler: a team gets the required rest between matches", () => {
  // Team "a" plays twice; with a single venue and 24h rest the two matches
  // must be at least 24h apart.
  const matches = [
    { _id: "m1", round: 1, slot: 0, homeTeam: "a", awayTeam: "b" },
    { _id: "m2", round: 2, slot: 0, homeTeam: "a", awayTeam: "c" },
  ];
  const result = scheduleMatches(matches, {
    venues: ["V1"],
    startDate: START,
    restHours: 24,
    matchesPerDay: 4,
  });
  const t1 = result.find((r) => r._id === "m1").scheduledAt.getTime();
  const t2 = result.find((r) => r._id === "m2").scheduledAt.getTime();
  assert.ok(Math.abs(t2 - t1) >= 24 * 60 * 60 * 1000);
});

test("scheduler: one venue hosts at most one match per slot", () => {
  const matches = [
    { _id: "m1", round: 1, slot: 0, homeTeam: "a", awayTeam: "b" },
    { _id: "m2", round: 1, slot: 1, homeTeam: "c", awayTeam: "d" },
  ];
  // Single venue -> the two independent matches cannot share a slot.
  const result = scheduleMatches(matches, {
    venues: ["Only"],
    startDate: START,
    restHours: 1,
    matchesPerDay: 4,
  });
  const times = result.map((r) => r.scheduledAt.getTime());
  assert.notEqual(times[0], times[1]);
});

test("scheduler: two venues let independent matches run in the same slot", () => {
  const matches = [
    { _id: "m1", round: 1, slot: 0, homeTeam: "a", awayTeam: "b" },
    { _id: "m2", round: 1, slot: 1, homeTeam: "c", awayTeam: "d" },
  ];
  const result = scheduleMatches(matches, {
    venues: ["V1", "V2"],
    startDate: START,
    restHours: 1,
    matchesPerDay: 4,
  });
  const times = result.map((r) => r.scheduledAt.getTime());
  const venues = result.map((r) => r.venue);
  // Same earliest slot, different venues.
  assert.equal(times[0], times[1]);
  assert.notEqual(venues[0], venues[1]);
});
