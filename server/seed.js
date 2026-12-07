import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";
import Tournament from "./models/Tournament.js";
import Team from "./models/Team.js";
import Match from "./models/Match.js";
import Announcement from "./models/Announcement.js";
import Notification from "./models/Notification.js";
import TournamentFollow from "./models/TournamentFollow.js";
import AuditLog from "./models/AuditLog.js";
import {
  generateRoundRobin,
  generateGroupStage,
  generateKnockoutPhase,
  splitIntoGroups,
} from "./services/fixtures.js";
import { computeStandings } from "./services/standings.js";

// Seeds a demo dataset that exercises the full feature set: accounts and roles
// (including a pending organizer request), a round-robin league, a completed
// group-knockout tournament with a generated bracket, match events feeding
// player stats, a follower with notifications, and audit entries.
// Run with: npm run seed

async function run() {
  await connectDB(process.env.MONGODB_URI);

  await Promise.all([
    User.deleteMany({}),
    Tournament.deleteMany({}),
    Team.deleteMany({}),
    Match.deleteMany({}),
    Announcement.deleteMany({}),
    Notification.deleteMany({}),
    TournamentFollow.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  // --- Users -------------------------------------------------------------
  const admin = new User({
    name: "Admin",
    email: "admin@winora.test",
    role: "admin",
    bio: "Platform administrator.",
  });
  await admin.setPassword("admin123");
  await admin.save();

  const organizer = new User({
    name: "Organizer",
    email: "organizer@winora.test",
    role: "organizer",
    bio: "Runs the demo competitions.",
  });
  await organizer.setPassword("organizer123");
  await organizer.save();

  const viewer = new User({
    name: "Vera Viewer",
    email: "viewer@winora.test",
    role: "viewer",
    // A pending organizer request, so the admin's Users screen has something to act on.
    organizerRequest: "pending",
  });
  await viewer.setPassword("viewer123");
  await viewer.save();

  // --- Round-robin league (with a played match + events) -----------------
  const league = await Tournament.create({
    name: "Winora Demo League",
    sport: "football",
    format: "round-robin",
    venue: "Central Stadium",
    maxTeams: 8,
    status: "ongoing",
    organizer: organizer._id,
  });

  const leagueTeams = await Team.create(
    ["Lions", "Tigers", "Bears", "Wolves"].map((name) => ({
      name,
      tournament: league._id,
      createdBy: organizer._id,
      players: [
        { name: `${name} Striker`, position: "Forward" },
        { name: `${name} Keeper`, position: "Goalkeeper" },
      ],
    }))
  );

  const leagueFixtures = generateRoundRobin(leagueTeams.map((t) => String(t._id)));
  const leagueMatches = await Match.insertMany(
    leagueFixtures.map((m) => ({
      tournament: league._id,
      round: m.round,
      slot: m.slot,
      phase: "league",
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      venue: league.venue,
    }))
  );
  league.fixturesGenerated = true;
  await league.save();

  // Play the first league match with a couple of goal/card events.
  const opener = leagueMatches[0];
  const homeTeam = leagueTeams.find((t) => String(t._id) === String(opener.homeTeam));
  const awayTeam = leagueTeams.find((t) => String(t._id) === String(opener.awayTeam));
  const homeStriker = homeTeam.players[0];
  const awayStriker = awayTeam.players[0];

  opener.events.push(
    {
      type: "goal",
      minute: 23,
      team: homeTeam._id,
      player: homeStriker._id,
      playerName: homeStriker.name,
    },
    {
      type: "goal",
      minute: 67,
      team: homeTeam._id,
      player: homeStriker._id,
      playerName: homeStriker.name,
    },
    {
      type: "goal",
      minute: 81,
      team: awayTeam._id,
      player: awayStriker._id,
      playerName: awayStriker.name,
    },
    {
      type: "yellow_card",
      minute: 75,
      team: awayTeam._id,
      player: awayStriker._id,
      playerName: awayStriker.name,
    }
  );
  opener.homeScore = 2;
  opener.awayScore = 1;
  opener.status = "completed";
  opener.winner = homeTeam._id;
  await opener.save();

  await Announcement.create({
    tournament: league._id,
    title: "Kickoff weekend",
    body: "The demo league is underway. Good luck to all teams!",
    createdBy: organizer._id,
  });

  // --- Group + knockout tournament (groups completed, bracket generated) -
  const cup = await Tournament.create({
    name: "Winora Demo Cup",
    sport: "football",
    format: "group-knockout",
    venue: "North Arena",
    maxTeams: 8,
    numGroups: 2,
    teamsAdvancingPerGroup: 2,
    status: "ongoing",
    organizer: organizer._id,
  });

  const cupTeams = await Team.create(
    ["Comets", "Rockets", "Pulsars", "Novas", "Quasars", "Mesons", "Protons", "Photons"].map(
      (name) => ({
        name,
        tournament: cup._id,
        createdBy: organizer._id,
        players: [{ name: `${name} Captain`, position: "Midfield" }],
      })
    )
  );

  const cupTeamIds = cupTeams.map((t) => String(t._id));
  const groupFixtures = generateGroupStage(cupTeamIds, cup.numGroups);
  const groupMatches = await Match.insertMany(
    groupFixtures.map((m) => ({
      tournament: cup._id,
      round: m.round,
      slot: m.slot,
      phase: "group",
      group: m.group,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      venue: cup.venue,
    }))
  );
  cup.fixturesGenerated = true;
  await cup.save();

  // Complete every group match with a deterministic scoreline so standings
  // (and therefore the knockout seeding) are stable across seeds.
  for (const m of groupMatches) {
    m.homeScore = 2;
    m.awayScore = 1;
    m.status = "completed";
    m.winner = m.homeTeam;
    await m.save();
  }

  // Seed and generate the knockout phase from the completed group standings.
  const groups = splitIntoGroups(cupTeamIds, cup.numGroups);
  const allCupMatches = await Match.find({ tournament: cup._id });
  const perGroupRanked = groups.map((group) => {
    const gm = allCupMatches.filter((m) => m.phase === "group" && m.group === group.label);
    const rows = computeStandings(group.teamIds, gm, {
      win: cup.pointsWin,
      draw: cup.pointsDraw,
      loss: cup.pointsLoss,
    });
    return rows.slice(0, cup.teamsAdvancingPerGroup).map((r) => r.team);
  });
  const qualifiers = [];
  for (let rank = 0; rank < cup.teamsAdvancingPerGroup; rank++) {
    for (const ranked of perGroupRanked) if (ranked[rank]) qualifiers.push(ranked[rank]);
  }

  const koFixtures = generateKnockoutPhase(qualifiers);
  await Match.insertMany(
    koFixtures.map((m) => ({
      tournament: cup._id,
      round: m.round,
      slot: m.slot,
      phase: "knockout",
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      isBye: m.isBye || false,
      status: m.status || "scheduled",
      winner: m.winner ?? null,
      venue: cup.venue,
    }))
  );
  cup.knockoutGenerated = true;
  await cup.save();

  // --- Follows + notifications ------------------------------------------
  await TournamentFollow.create([
    { user: viewer._id, tournament: league._id },
    { user: viewer._id, tournament: cup._id },
  ]);

  await Notification.create([
    {
      user: viewer._id,
      type: "match.goal",
      title: `Goal for ${homeTeam.name}`,
      body: `${homeStriker.name} scored at 23'.`,
      tournament: league._id,
      match: opener._id,
    },
    {
      user: viewer._id,
      type: "match.result",
      title: "Match result",
      body: `Final score: 2 - 1.`,
      tournament: league._id,
      match: opener._id,
    },
    {
      user: viewer._id,
      type: "announcement",
      title: "Kickoff weekend",
      body: "The demo league is underway. Good luck to all teams!",
      tournament: league._id,
      read: true,
    },
  ]);

  // --- Audit log --------------------------------------------------------
  await AuditLog.create([
    {
      actor: organizer._id,
      actorName: organizer.name,
      action: "match.result_finalized",
      resourceType: "match",
      resourceId: opener._id,
      tournament: league._id,
      meta: { homeScore: 2, awayScore: 1 },
    },
    {
      actor: viewer._id,
      actorName: viewer.name,
      action: "user.organizer_requested",
      resourceType: "user",
      resourceId: viewer._id,
    },
  ]);

  console.log("Seed complete.");
  console.log("  admin@winora.test / admin123     (admin)");
  console.log("  organizer@winora.test / organizer123  (organizer)");
  console.log("  viewer@winora.test / viewer123   (viewer, pending organizer request)");

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
