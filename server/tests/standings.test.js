import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStandings } from "../services/standings.js";

const points = { win: 3, draw: 1, loss: 0 };

test("computeStandings: win, draw and loss are tallied correctly", () => {
  const teams = ["a", "b", "c"];
  const matches = [
    { status: "completed", homeTeam: "a", awayTeam: "b", homeScore: 2, awayScore: 0 },
    { status: "completed", homeTeam: "b", awayTeam: "c", homeScore: 1, awayScore: 1 },
    { status: "completed", homeTeam: "a", awayTeam: "c", homeScore: 0, awayScore: 3 },
  ];
  const rows = computeStandings(teams, matches, points);

  const a = rows.find((r) => r.team === "a");
  const b = rows.find((r) => r.team === "b");
  const c = rows.find((r) => r.team === "c");

  assert.equal(a.won, 1);
  assert.equal(a.lost, 1);
  assert.equal(a.points, 3);
  assert.equal(b.drawn, 1);
  assert.equal(b.points, 1);
  assert.equal(c.won, 1);
  assert.equal(c.drawn, 1);
  assert.equal(c.points, 4);
});

test("computeStandings: incomplete and bye matches are ignored", () => {
  const teams = ["a", "b"];
  const matches = [
    { status: "scheduled", homeTeam: "a", awayTeam: "b", homeScore: 0, awayScore: 0 },
    { status: "completed", isBye: true, homeTeam: "a", awayTeam: null, homeScore: 0, awayScore: 0 },
  ];
  const rows = computeStandings(teams, matches, points);
  assert.equal(rows.every((r) => r.played === 0), true);
});

test("computeStandings: ranking breaks ties by goal difference then goals for", () => {
  const teams = ["a", "b"];
  const matches = [
    // both end with 3 points each via separate wins would need more teams;
    // instead give equal points but different goal difference.
    { status: "completed", homeTeam: "a", awayTeam: "b", homeScore: 5, awayScore: 0 },
    { status: "completed", homeTeam: "b", awayTeam: "a", homeScore: 1, awayScore: 0 },
  ];
  const rows = computeStandings(teams, matches, points);
  // a: 1 win (3 pts, GD +4), b: 1 win (3 pts, GD -4). a ranks first.
  assert.equal(rows[0].team, "a");
  assert.equal(rows[0].rank, 1);
  assert.equal(rows[1].team, "b");
});
