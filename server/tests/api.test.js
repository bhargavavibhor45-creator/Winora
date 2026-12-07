import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../app.js";
import User from "../models/User.js";

// Registers a user and promotes them to admin directly in the DB, returning an
// auth header. Only the first-ever registration is admin via the API, so tests
// that each need their own admin promote explicitly to stay independent.
async function registerAdmin(name, email) {
  const reg = await request(app)
    .post("/api/auth/register")
    .send({ name, email, password: "secret1" });
  await User.updateOne({ email: email.toLowerCase() }, { $set: { role: "admin" } });
  return { Authorization: `Bearer ${reg.body.token}` };
}

// End-to-end API tests against a real (in-memory) MongoDB. These are skipped
// automatically if the Mongo binary cannot be provisioned in the environment.
let mongod;
let app;
// DB-backed tests are opt-in: they download a MongoDB binary on first run,
// which is not always possible. Enable with RUN_DB_TESTS=1 npm test.
let available = process.env.RUN_DB_TESTS === "1";

before(async () => {
  if (!available) return;
  process.env.JWT_SECRET = "test_secret";
  try {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    app = createApp();
  } catch (err) {
    available = false;
    console.warn("Skipping API tests, MongoDB unavailable:", err.message);
  }
});

after(async () => {
  await mongoose.disconnect().catch(() => { });
  if (mongod) await mongod.stop();
});

test("full tournament flow: register, create, teams, fixtures, result, standings", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  // First registered user becomes admin.
  const reg = await request(app)
    .post("/api/auth/register")
    .send({ name: "Admin", email: "admin@test.com", password: "secret1" });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.role, "admin");
  const token = reg.body.token;
  const auth = { Authorization: `Bearer ${token}` };

  // Create a round-robin tournament.
  const tour = await request(app)
    .post("/api/tournaments")
    .set(auth)
    .send({ name: "Test Cup", format: "round-robin", sport: "football", maxTeams: 4 });
  assert.equal(tour.status, 201);
  const tid = tour.body.tournament._id;

  // Register three teams.
  for (const name of ["Alpha", "Beta", "Gamma"]) {
    const res = await request(app)
      .post("/api/teams")
      .set(auth)
      .send({ name, tournament: tid });
    assert.equal(res.status, 201);
  }

  // Generate fixtures: 3 teams round-robin => 3 matches.
  const fix = await request(app).post(`/api/fixtures/generate/${tid}`).set(auth);
  assert.equal(fix.status, 201);
  assert.equal(fix.body.matches.length, 3);

  // Record a result on the first match.
  const first = fix.body.matches[0];
  const result = await request(app)
    .put(`/api/matches/${first._id}/result`)
    .set(auth)
    .send({ homeScore: 2, awayScore: 1 });
  assert.equal(result.status, 200);
  assert.equal(result.body.match.status, "completed");

  // Standings should reflect one completed match (one team on 3 points).
  const standings = await request(app).get(`/api/standings/${tid}`);
  assert.equal(standings.status, 200);
  const leader = standings.body.standings[0];
  assert.equal(leader.points, 3);
  assert.equal(leader.rank, 1);
});

test("authorization: viewer cannot create tournaments", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  const reg = await request(app)
    .post("/api/auth/register")
    .send({ name: "Viewer", email: "viewer@test.com", password: "secret1" });
  // Not the first user, so role is viewer.
  assert.equal(reg.body.user.role, "viewer");

  const res = await request(app)
    .post("/api/tournaments")
    .set({ Authorization: `Bearer ${reg.body.token}` })
    .send({ name: "Nope", format: "knockout" });
  assert.equal(res.status, 403);
});

test("unauthenticated requests to protected routes are rejected", async (t) => {
  if (!available) return t.skip("MongoDB not available");
  const res = await request(app).post("/api/tournaments").send({ name: "X", format: "knockout" });
  assert.equal(res.status, 401);
});

test("knockout: BYE auto-advances and winner progresses to the final", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  const auth = await registerAdmin("KO Admin", "ko@test.com");

  const tour = await request(app)
    .post("/api/tournaments")
    .set(auth)
    .send({ name: "KO Cup", format: "knockout", maxTeams: 8 });
  const tid = tour.body.tournament._id;

  for (const name of ["T1", "T2", "T3"]) {
    await request(app).post("/api/teams").set(auth).send({ name, tournament: tid });
  }

  const fix = await request(app).post(`/api/fixtures/generate/${tid}`).set(auth);
  assert.equal(fix.status, 201);
  // 3 teams pad to 4: round 1 has 2 matches (one a BYE), round 2 the final.
  const round1 = fix.body.matches.filter((m) => m.round === 1);
  const round2 = fix.body.matches.filter((m) => m.round === 2);
  assert.equal(round1.length, 2);
  assert.equal(round2.length, 1);
  assert.equal(round1.filter((m) => m.isBye).length, 1);
  // The BYE match is already completed with a winner.
  const bye = round1.find((m) => m.isBye);
  assert.equal(bye.status, "completed");
  assert.ok(bye.winner);
});

test("group-knockout: group stage then seeded knockout phase", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  const auth = await registerAdmin("GK Admin", "gk@test.com");

  // 2 groups, top 1 from each advances -> a 2-team knockout (one final).
  const tour = await request(app)
    .post("/api/tournaments")
    .set(auth)
    .send({
      name: "GK Cup",
      format: "group-knockout",
      maxTeams: 8,
      numGroups: 2,
      teamsAdvancingPerGroup: 1,
    });
  assert.equal(tour.status, 201);
  const tid = tour.body.tournament._id;

  for (const name of ["A1", "A2", "B1", "B2"]) {
    const res = await request(app).post("/api/teams").set(auth).send({ name, tournament: tid });
    assert.equal(res.status, 201);
  }

  // Group stage: 2 groups of 2 -> 1 match each -> 2 group matches total.
  const fix = await request(app).post(`/api/fixtures/generate/${tid}`).set(auth);
  assert.equal(fix.status, 201);
  const groupMatches = fix.body.matches.filter((m) => m.phase === "group");
  assert.equal(groupMatches.length, 2);

  // Cannot generate knockout before groups finish.
  const tooEarly = await request(app).post(`/api/fixtures/generate-knockout/${tid}`).set(auth);
  assert.equal(tooEarly.status, 400);

  // Finalize both group matches.
  for (const m of groupMatches) {
    const r = await request(app)
      .put(`/api/matches/${m._id}/result`)
      .set(auth)
      .send({ homeScore: 2, awayScore: 0 });
    assert.equal(r.status, 200);
  }

  // Now the knockout phase generates: 2 qualifiers -> 1 final.
  const ko = await request(app).post(`/api/fixtures/generate-knockout/${tid}`).set(auth);
  assert.equal(ko.status, 201);
  const knockoutMatches = ko.body.matches.filter((m) => m.phase === "knockout");
  assert.equal(knockoutMatches.length, 1);
  assert.equal(ko.body.qualifiers.length, 2);

  // Finalizing the final completes the tournament.
  const final = knockoutMatches[0];
  const fr = await request(app)
    .put(`/api/matches/${final._id}/result`)
    .set(auth)
    .send({ homeScore: 1, awayScore: 0 });
  assert.equal(fr.status, 200);
  assert.equal(fr.body.match.winner, String(fr.body.match.homeTeam));
});

test("match events drive player stats", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  const auth = await registerAdmin("Stats Admin", "stats@test.com");

  const tour = await request(app)
    .post("/api/tournaments")
    .set(auth)
    .send({ name: "Stats Cup", format: "round-robin", maxTeams: 4 });
  const tid = tour.body.tournament._id;

  const teamRes = [];
  for (const name of ["Reds", "Blues"]) {
    const res = await request(app).post("/api/teams").set(auth).send({ name, tournament: tid });
    teamRes.push(res.body.team);
  }
  // Add a player to the Reds.
  const withPlayer = await request(app)
    .post(`/api/teams/${teamRes[0]._id}/players`)
    .set(auth)
    .send({ name: "Scorer", position: "FW" });
  assert.equal(withPlayer.status, 201);
  const reds = withPlayer.body.team;
  const player = reds.players[0];

  const fix = await request(app).post(`/api/fixtures/generate/${tid}`).set(auth);
  const match = fix.body.matches[0];

  // Record a goal event for the player.
  const ev = await request(app)
    .post(`/api/matches/${match._id}/events`)
    .set(auth)
    .send({ type: "goal", team: reds._id, player: player._id, minute: 10 });
  assert.equal(ev.status, 201);

  // Stats should credit the player with one goal.
  const stats = await request(app).get(`/api/stats/tournament/${tid}`);
  assert.equal(stats.status, 200);
  const scorer = stats.body.players.find((p) => p.playerId === String(player._id));
  assert.ok(scorer);
  assert.equal(scorer.goals, 1);
});

test("player of the match: open voting, cast votes, finalize", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  const auth = await registerAdmin("Vote Admin", "vote@test.com");

  const tour = await request(app)
    .post("/api/tournaments")
    .set(auth)
    .send({ name: "Vote Cup", format: "round-robin", maxTeams: 4 });
  const tid = tour.body.tournament._id;

  // Two teams, one player each so vote targets are known.
  const teamDocs = [];
  for (const name of ["Home", "Away"]) {
    const res = await request(app).post("/api/teams").set(auth).send({ name, tournament: tid });
    const withPlayer = await request(app)
      .post(`/api/teams/${res.body.team._id}/players`)
      .set(auth)
      .send({ name: `${name} Star` });
    teamDocs.push(withPlayer.body.team);
  }
  const star = teamDocs[0].players[0];

  const fix = await request(app).post(`/api/fixtures/generate/${tid}`).set(auth);
  const match = fix.body.matches[0];

  // Voting is closed by default -> a vote is rejected.
  const earlyVote = await request(app)
    .post(`/api/votes/match/${match._id}`)
    .set(auth)
    .send({ player: star._id });
  assert.equal(earlyVote.status, 409);

  // Open voting, then cast a vote.
  const open = await request(app)
    .put(`/api/votes/match/${match._id}/voting`)
    .set(auth)
    .send({ open: true });
  assert.equal(open.status, 200);

  const vote = await request(app)
    .post(`/api/votes/match/${match._id}`)
    .set(auth)
    .send({ player: star._id });
  assert.equal(vote.status, 201);
  assert.equal(vote.body.total, 1);

  // Finalize picks the vote leader and closes voting.
  const fin = await request(app).put(`/api/votes/match/${match._id}/finalize`).set(auth).send({});
  assert.equal(fin.status, 200);
  assert.equal(String(fin.body.match.playerOfTheMatch), String(star._id));
  assert.equal(fin.body.match.votingOpen, false);
});

test("player directory aggregates goals across tournaments by name", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  const auth = await registerAdmin("Dir Admin", "dir@test.com");

  // Create two tournaments, each with a team containing a player named "Jordan".
  async function makeTournamentWithGoal(tname) {
    const tour = await request(app)
      .post("/api/tournaments")
      .set(auth)
      .send({ name: tname, format: "round-robin", maxTeams: 4 });
    const tid = tour.body.tournament._id;
    const t1 = await request(app).post("/api/teams").set(auth).send({ name: "T1", tournament: tid });
    await request(app).post("/api/teams").set(auth).send({ name: "T2", tournament: tid });
    const withPlayer = await request(app)
      .post(`/api/teams/${t1.body.team._id}/players`)
      .set(auth)
      .send({ name: "Jordan" });
    const jordan = withPlayer.body.team.players[0];
    const fix = await request(app).post(`/api/fixtures/generate/${tid}`).set(auth);
    const match = fix.body.matches[0];
    await request(app)
      .post(`/api/matches/${match._id}/events`)
      .set(auth)
      .send({ type: "goal", team: t1.body.team._id, player: jordan._id, minute: 5 });
  }

  await makeTournamentWithGoal("Dir Cup A");
  await makeTournamentWithGoal("Dir Cup B");

  const dir = await request(app).get("/api/players?q=jordan");
  assert.equal(dir.status, 200);
  const jordan = dir.body.players.find((p) => p.name === "Jordan");
  assert.ok(jordan);
  // One goal in each of the two tournaments, aggregated to two.
  assert.equal(jordan.goals, 2);
  assert.equal(jordan.appearances, 2);
});

test("auto-schedule assigns kickoff times and venues to matches", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  const auth = await registerAdmin("Sched Admin", "sched@test.com");
  const tour = await request(app)
    .post("/api/tournaments")
    .set(auth)
    .send({ name: "Sched Cup", format: "round-robin", maxTeams: 4 });
  const tid = tour.body.tournament._id;

  for (const name of ["S1", "S2", "S3", "S4"]) {
    await request(app).post("/api/teams").set(auth).send({ name, tournament: tid });
  }
  await request(app).post(`/api/fixtures/generate/${tid}`).set(auth);

  const sched = await request(app)
    .post(`/api/fixtures/schedule/${tid}`)
    .set(auth)
    .send({
      venues: ["Alpha Arena", "Beta Field"],
      startDate: "2026-06-01T00:00:00.000Z",
      restHours: 24,
      matchesPerDay: 3,
    });
  assert.equal(sched.status, 200);
  assert.ok(sched.body.scheduled > 0);
  // Every scheduled match has a time and a venue.
  const scheduledMatches = sched.body.matches.filter((m) => m.scheduledAt);
  assert.equal(scheduledMatches.length, sched.body.scheduled);
  for (const m of scheduledMatches) assert.ok(m.venue);
});

test("formation: save lineup sets formation, jersey numbers and starters", async (t) => {
  if (!available) return t.skip("MongoDB not available");

  const auth = await registerAdmin("Form Admin", "form@test.com");
  const tour = await request(app)
    .post("/api/tournaments")
    .set(auth)
    .send({ name: "Form Cup", format: "round-robin", maxTeams: 4 });
  const tid = tour.body.tournament._id;

  const teamRes = await request(app)
    .post("/api/teams")
    .set(auth)
    .send({ name: "Formers", tournament: tid });
  let team = teamRes.body.team;
  for (const name of ["GK", "DF", "MF", "FW"]) {
    const r = await request(app)
      .post(`/api/teams/${team._id}/players`)
      .set(auth)
      .send({ name });
    team = r.body.team;
  }

  const save = await request(app)
    .put(`/api/teams/${team._id}/formation`)
    .set(auth)
    .send({
      formation: "4-3-3",
      lineup: [
        { playerId: team.players[0]._id, jerseyNumber: 1, starter: true },
        { playerId: team.players[1]._id, jerseyNumber: 4, starter: true },
        { playerId: team.players[3]._id, jerseyNumber: 9, starter: false },
      ],
    });
  assert.equal(save.status, 200);
  assert.equal(save.body.team.formation, "4-3-3");
  const gk = save.body.team.players.find((p) => String(p._id) === String(team.players[0]._id));
  assert.equal(gk.jerseyNumber, 1);
  assert.equal(gk.starter, true);
  const fw = save.body.team.players.find((p) => String(p._id) === String(team.players[3]._id));
  assert.equal(fw.jerseyNumber, 9);
  assert.equal(fw.starter, false);
});
