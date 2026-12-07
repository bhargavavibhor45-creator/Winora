import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateRoundRobin,
  generateKnockout,
  nextKnockoutPosition,
} from "../services/fixtures.js";

test("round-robin: 4 teams produce 6 unique matches over 3 rounds", () => {
  const teams = ["a", "b", "c", "d"];
  const matches = generateRoundRobin(teams);
  assert.equal(matches.length, 6);
  assert.equal(Math.max(...matches.map((m) => m.round)), 3);

  const pairs = new Set();
  for (const m of matches) {
    const key = [m.homeTeam, m.awayTeam].sort().join("-");
    assert.ok(!pairs.has(key), `duplicate pairing ${key}`);
    pairs.add(key);
  }
  // Every team meets every other team exactly once: C(4,2) = 6.
  assert.equal(pairs.size, 6);
});

test("round-robin: odd team count skips bye pairings", () => {
  const teams = ["a", "b", "c"];
  const matches = generateRoundRobin(teams);
  // C(3,2) = 3 real matches, no match should contain a null team.
  assert.equal(matches.length, 3);
  for (const m of matches) {
    assert.ok(m.homeTeam !== null && m.awayTeam !== null);
  }
});

test("round-robin: fewer than 2 teams yields no matches", () => {
  assert.deepEqual(generateRoundRobin(["a"]), []);
  assert.deepEqual(generateRoundRobin([]), []);
});

test("knockout: 4 teams produce a full balanced bracket", () => {
  const matches = generateKnockout(["a", "b", "c", "d"]);
  const round1 = matches.filter((m) => m.round === 1);
  const round2 = matches.filter((m) => m.round === 2);
  assert.equal(round1.length, 2);
  assert.equal(round2.length, 1);
  // No byes needed for a power of two.
  assert.equal(round1.filter((m) => m.isBye).length, 0);
});

test("knockout: 3 teams pads to 4 with one auto-completed BYE", () => {
  const matches = generateKnockout(["a", "b", "c"]);
  const round1 = matches.filter((m) => m.round === 1);
  assert.equal(round1.length, 2);
  const byes = round1.filter((m) => m.isBye);
  assert.equal(byes.length, 1);
  // The bye match is pre-completed with the present team as winner.
  const bye = byes[0];
  assert.equal(bye.status, "completed");
  assert.ok(bye.winner === "a" || bye.winner === "b" || bye.winner === "c");
});

test("knockout: 5 teams pad to 8 with 3 byes and 3 rounds", () => {
  const matches = generateKnockout(["a", "b", "c", "d", "e"]);
  const round1 = matches.filter((m) => m.round === 1);
  assert.equal(round1.length, 4);
  assert.equal(round1.filter((m) => m.isBye).length, 3);
  assert.equal(Math.max(...matches.map((m) => m.round)), 3);
});

test("nextKnockoutPosition maps slots to the correct parent slot and side", () => {
  assert.deepEqual(nextKnockoutPosition(1, 0), { round: 2, slot: 0, side: "home" });
  assert.deepEqual(nextKnockoutPosition(1, 1), { round: 2, slot: 0, side: "away" });
  assert.deepEqual(nextKnockoutPosition(1, 2), { round: 2, slot: 1, side: "home" });
  assert.deepEqual(nextKnockoutPosition(1, 3), { round: 2, slot: 1, side: "away" });
});

import {
  splitIntoGroups,
  generateGroupStage,
  generateKnockoutPhase,
} from "../services/fixtures.js";

test("splitIntoGroups distributes teams round-robin with balanced sizes", () => {
  const groups = splitIntoGroups(["a", "b", "c", "d", "e"], 2);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((g) => g.label), ["A", "B"]);
  // 5 teams across 2 groups -> sizes 3 and 2.
  const sizes = groups.map((g) => g.teamIds.length).sort();
  assert.deepEqual(sizes, [2, 3]);
  // No team appears twice.
  const all = groups.flatMap((g) => g.teamIds);
  assert.equal(new Set(all).size, 5);
});

test("splitIntoGroups caps group count at team count", () => {
  const groups = splitIntoGroups(["a", "b"], 5);
  assert.equal(groups.length, 2);
});

test("generateGroupStage: 2 groups of 3 produce 3 matches each, tagged by group", () => {
  const matches = generateGroupStage(["a", "b", "c", "d", "e", "f"], 2);
  // Each group of 3 -> C(3,2) = 3 matches, so 6 total.
  assert.equal(matches.length, 6);
  for (const m of matches) {
    assert.equal(m.phase, "group");
    assert.ok(m.group === "A" || m.group === "B");
  }
  assert.equal(matches.filter((m) => m.group === "A").length, 3);
  assert.equal(matches.filter((m) => m.group === "B").length, 3);
});

test("generateKnockoutPhase tags bracket matches with phase knockout", () => {
  const matches = generateKnockoutPhase(["a", "b", "c", "d"]);
  assert.equal(matches.filter((m) => m.round === 1).length, 2);
  for (const m of matches) assert.equal(m.phase, "knockout");
});
