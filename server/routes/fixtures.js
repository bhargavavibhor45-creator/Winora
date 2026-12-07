import { Router } from "express";
import Tournament from "../models/Tournament.js";
import Team from "../models/Team.js";
import Match from "../models/Match.js";
import { requireAuth } from "../middleware/auth.js";
import {
  generateRoundRobin,
  generateKnockout,
  generateGroupStage,
  generateKnockoutPhase,
  splitIntoGroups,
} from "../services/fixtures.js";
import { computeStandings } from "../services/standings.js";
import { scheduleMatches } from "../services/scheduler.js";
import { recordAudit } from "../services/audit.js";

const router = Router();

function canManage(user, tournament) {
  return user.role === "admin" || String(tournament.organizer) === String(user._id);
}

// Seeds knockout qualifiers from completed group results. For each group,
// ranks teams by the tournament's points config and takes the top N. Qualifiers
// are interleaved (1st of A, 1st of B, ... then 2nd of A, 2nd of B, ...) so
// group winners are spread across the bracket.
function seedQualifiers(groups, matches, tournament) {
  const perGroupRanked = groups.map((group) => {
    const groupMatches = matches.filter(
      (m) => m.phase === "group" && m.group === group.label
    );
    const rows = computeStandings(group.teamIds, groupMatches, {
      win: tournament.pointsWin,
      draw: tournament.pointsDraw,
      loss: tournament.pointsLoss,
    });
    return rows.slice(0, tournament.teamsAdvancingPerGroup).map((r) => r.team);
  });

  const qualifiers = [];
  const maxRank = tournament.teamsAdvancingPerGroup;
  for (let rank = 0; rank < maxRank; rank++) {
    for (const ranked of perGroupRanked) {
      if (ranked[rank]) qualifiers.push(ranked[rank]);
    }
  }
  return qualifiers;
}

// Generate fixtures for a tournament based on its format.
router.post("/generate/:tournamentId", requireAuth, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    if (!canManage(req.user, tournament)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    if (tournament.fixturesGenerated) {
      return res.status(409).json({ message: "Fixtures already generated" });
    }

    const teams = await Team.find({ tournament: tournament._id }).sort({ name: 1 });
    if (teams.length < 2) {
      return res.status(400).json({ message: "At least 2 teams are required" });
    }

    const teamIds = teams.map((t) => String(t._id));

    let raw;
    if (tournament.format === "knockout") {
      raw = generateKnockout(teamIds);
    } else if (tournament.format === "group-knockout") {
      if (teams.length < tournament.numGroups * 2) {
        return res.status(400).json({
          message: `Need at least ${tournament.numGroups * 2} teams for ${tournament.numGroups} groups`,
        });
      }
      // Only the group phase is generated now; the knockout phase is generated
      // later from the group results via /generate-knockout.
      raw = generateGroupStage(teamIds, tournament.numGroups);
    } else {
      raw = generateRoundRobin(teamIds);
    }

    const docs = raw.map((m) => ({
      tournament: tournament._id,
      round: m.round,
      slot: m.slot,
      phase: m.phase || "league",
      group: m.group || "",
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      isBye: m.isBye || false,
      status: m.status || "scheduled",
      winner: m.winner ?? null,
      venue: tournament.venue || "",
    }));

    await Match.insertMany(docs);
    tournament.fixturesGenerated = true;
    tournament.status = "ongoing";
    await tournament.save();

    const matches = await Match.find({ tournament: tournament._id }).sort({ round: 1, slot: 1 });
    res.status(201).json({ matches });
  } catch (err) {
    next(err);
  }
});

// Generate the knockout phase for a group-knockout tournament, seeding it from
// the completed group-stage standings. Requires every group match to be done.
router.post("/generate-knockout/:tournamentId", requireAuth, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    if (!canManage(req.user, tournament)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    if (tournament.format !== "group-knockout") {
      return res.status(400).json({ message: "Not a group-knockout tournament" });
    }
    if (!tournament.fixturesGenerated) {
      return res.status(400).json({ message: "Generate the group stage first" });
    }
    if (tournament.knockoutGenerated) {
      return res.status(409).json({ message: "Knockout phase already generated" });
    }

    const allMatches = await Match.find({ tournament: tournament._id });
    const groupMatches = allMatches.filter((m) => m.phase === "group");
    const pending = groupMatches.filter((m) => m.status !== "completed" && !m.isBye);
    if (pending.length > 0) {
      return res.status(400).json({
        message: `All group matches must be completed first (${pending.length} remaining)`,
      });
    }

    const teams = await Team.find({ tournament: tournament._id }).sort({ name: 1 });
    const groups = splitIntoGroups(
      teams.map((t) => String(t._id)),
      tournament.numGroups
    );
    const qualifiers = seedQualifiers(groups, allMatches, tournament);
    if (qualifiers.length < 2) {
      return res.status(400).json({ message: "Not enough qualifiers for a knockout" });
    }

    const raw = generateKnockoutPhase(qualifiers);
    const docs = raw.map((m) => ({
      tournament: tournament._id,
      round: m.round,
      slot: m.slot,
      phase: "knockout",
      group: "",
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      isBye: m.isBye || false,
      status: m.status || "scheduled",
      winner: m.winner ?? null,
      venue: tournament.venue || "",
    }));
    await Match.insertMany(docs);
    tournament.knockoutGenerated = true;
    await tournament.save();

    const matches = await Match.find({ tournament: tournament._id }).sort({
      phase: 1,
      round: 1,
      slot: 1,
    });
    res.status(201).json({ matches, qualifiers });
  } catch (err) {
    next(err);
  }
});

// Auto-schedule a tournament's matches, respecting venue availability and team
// rest periods. Accepts scheduling options in the body and writes scheduledAt +
// venue onto each schedulable match.
router.post("/schedule/:tournamentId", requireAuth, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    if (!canManage(req.user, tournament)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    const matches = await Match.find({ tournament: tournament._id });
    if (matches.length === 0) {
      return res.status(400).json({ message: "Generate fixtures first" });
    }

    const {
      venues,
      startDate,
      slotMinutes,
      restHours,
      matchesPerDay,
      firstSlotHour,
    } = req.body || {};

    const venueList =
      Array.isArray(venues) && venues.length
        ? venues.map((v) => String(v).trim()).filter(Boolean)
        : tournament.venue
          ? [tournament.venue]
          : ["Main Venue"];

    const assignments = scheduleMatches(matches, {
      venues: venueList,
      startDate: startDate ? new Date(startDate) : new Date(),
      slotMinutes: Number(slotMinutes) || 120,
      restHours: Number(restHours) || 24,
      matchesPerDay: Number(matchesPerDay) || 4,
      firstSlotHour: firstSlotHour === undefined ? 10 : Number(firstSlotHour),
    });

    // Apply the assignments.
    const byId = new Map(assignments.map((a) => [a._id, a]));
    await Promise.all(
      matches.map((m) => {
        const a = byId.get(String(m._id));
        if (!a) return Promise.resolve();
        m.scheduledAt = a.scheduledAt;
        m.venue = a.venue;
        return m.save();
      })
    );

    await recordAudit({
      actor: req.user,
      action: "fixtures.auto_scheduled",
      resourceType: "tournament",
      resourceId: tournament._id,
      tournament: tournament._id,
      meta: { scheduled: assignments.length, venues: venueList.length },
    });

    const updated = await Match.find({ tournament: tournament._id })
      .populate("homeTeam", "name")
      .populate("awayTeam", "name")
      .sort({ scheduledAt: 1 });
    res.json({ matches: updated, scheduled: assignments.length });
  } catch (err) {
    next(err);
  }
});

// Reset fixtures (admin or owner). Deletes all matches and clears the flag.
router.delete("/:tournamentId", requireAuth, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    if (!canManage(req.user, tournament)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    await Match.deleteMany({ tournament: tournament._id });
    tournament.fixturesGenerated = false;
    tournament.knockoutGenerated = false;
    tournament.status = "registration";
    await tournament.save();
    res.json({ message: "Fixtures reset" });
  } catch (err) {
    next(err);
  }
});

export default router;
