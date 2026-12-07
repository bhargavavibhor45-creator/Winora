import { Router } from "express";
import { stringify } from "csv-stringify/sync";
import Tournament from "../models/Tournament.js";
import Team from "../models/Team.js";
import Match from "../models/Match.js";
import { computePlayerStats, computeTeamEventStats } from "../services/stats.js";

const router = Router();

async function loadStats(tournamentId) {
  const tournament = await Tournament.findById(tournamentId);
  if (!tournament) return null;
  const [teams, matches] = await Promise.all([
    Team.find({ tournament: tournamentId }),
    Match.find({ tournament: tournamentId }),
  ]);
  return {
    tournament,
    players: computePlayerStats(teams, matches),
    teams: computeTeamEventStats(teams, matches),
  };
}

// Public: full player and team stats for a tournament.
router.get("/tournament/:tournamentId", async (req, res, next) => {
  try {
    const result = await loadStats(req.params.tournamentId);
    if (!result) return res.status(404).json({ message: "Tournament not found" });
    res.json({ players: result.players, teams: result.teams });
  } catch (err) {
    next(err);
  }
});

// Public: top scorers leaderboard (players with at least one goal).
router.get("/tournament/:tournamentId/top-scorers", async (req, res, next) => {
  try {
    const result = await loadStats(req.params.tournamentId);
    if (!result) return res.status(404).json({ message: "Tournament not found" });
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const scorers = result.players.filter((p) => p.goals > 0).slice(0, limit);
    res.json({ scorers });
  } catch (err) {
    next(err);
  }
});

// Public: CSV export of player stats.
router.get("/tournament/:tournamentId/export/csv", async (req, res, next) => {
  try {
    const result = await loadStats(req.params.tournamentId);
    if (!result) return res.status(404).json({ message: "Tournament not found" });
    const records = result.players.map((p) => ({
      Rank: p.rank,
      Player: p.name,
      Team: p.teamName,
      Position: p.position,
      Goals: p.goals,
      Yellow: p.yellowCards,
      Red: p.redCards,
    }));
    const csv = stringify(records, { header: true });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="player-stats-${req.params.tournamentId}.csv"`
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
