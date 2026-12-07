import { Router } from "express";
import { body } from "express-validator";
import Match from "../models/Match.js";
import Team from "../models/Team.js";
import Tournament from "../models/Tournament.js";
import Vote from "../models/Vote.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { recordAudit } from "../services/audit.js";

const router = Router();

function canManage(user, tournament) {
  return user.role === "admin" || String(tournament.organizer) === String(user._id);
}

async function loadMatch(req, res) {
  const match = await Match.findById(req.params.matchId);
  if (!match) {
    res.status(404).json({ message: "Match not found" });
    return null;
  }
  const tournament = await Tournament.findById(match.tournament);
  if (!tournament) {
    res.status(404).json({ message: "Tournament not found" });
    return null;
  }
  return { match, tournament };
}

// Aggregate the vote tally for a match into a sorted array of candidates.
async function tally(matchId) {
  const votes = await Vote.find({ match: matchId });
  const counts = new Map();
  for (const v of votes) {
    const key = String(v.player);
    const row = counts.get(key) || { player: key, playerName: v.playerName, votes: 0 };
    row.votes += 1;
    counts.set(key, row);
  }
  const rows = [...counts.values()].sort((a, b) => b.votes - a.votes);
  return { rows, total: votes.length };
}

// Public: current voting results for a match.
router.get("/match/:matchId/results", async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });
    const { rows, total } = await tally(match._id);
    res.json({
      results: rows,
      total,
      votingOpen: match.votingOpen,
      playerOfTheMatch: match.playerOfTheMatch,
      playerOfTheMatchName: match.playerOfTheMatchName,
    });
  } catch (err) {
    next(err);
  }
});

// The current user's vote for a match (null if not voted).
router.get("/match/:matchId/mine", requireAuth, async (req, res, next) => {
  try {
    const vote = await Vote.findOne({ match: req.params.matchId, user: req.user._id });
    res.json({ vote });
  } catch (err) {
    next(err);
  }
});

// Organizer/admin: open or close voting for a match.
router.put(
  "/match/:matchId/voting",
  requireAuth,
  body("open").isBoolean(),
  validate,
  async (req, res, next) => {
    try {
      const ctx = await loadMatch(req, res);
      if (!ctx) return;
      if (!canManage(req.user, ctx.tournament)) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      ctx.match.votingOpen = req.body.open;
      await ctx.match.save();
      await recordAudit({
        actor: req.user,
        action: req.body.open ? "match.voting_opened" : "match.voting_closed",
        resourceType: "match",
        resourceId: ctx.match._id,
        tournament: ctx.tournament._id,
      });
      res.json({ match: ctx.match });
    } catch (err) {
      next(err);
    }
  }
);

// Cast or change a vote. Any authenticated user may vote once per match while
// voting is open. The player must belong to one of the two teams in the match.
router.post(
  "/match/:matchId",
  requireAuth,
  body("player").notEmpty().withMessage("Player is required"),
  validate,
  async (req, res, next) => {
    try {
      const ctx = await loadMatch(req, res);
      if (!ctx) return;
      const { match } = ctx;
      if (!match.votingOpen) {
        return res.status(409).json({ message: "Voting is not open for this match" });
      }

      // Validate the player belongs to one of the match's teams.
      const teamIds = [match.homeTeam, match.awayTeam].filter(Boolean).map(String);
      const teams = await Team.find({ _id: { $in: teamIds } });
      let found = null;
      let foundTeam = null;
      for (const team of teams) {
        const p = team.players.id(req.body.player);
        if (p) {
          found = p;
          foundTeam = team;
          break;
        }
      }
      if (!found) {
        return res.status(400).json({ message: "Player is not in this match" });
      }

      const vote = await Vote.findOneAndUpdate(
        { match: match._id, user: req.user._id },
        {
          $set: {
            player: found._id,
            playerName: found.name,
            team: foundTeam._id,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      const { rows, total } = await tally(match._id);
      res.status(201).json({ vote, results: rows, total });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ message: "You have already voted" });
      }
      next(err);
    }
  }
);

// Organizer/admin: finalize Player of the Match. If a player id is supplied it
// is used directly; otherwise the current vote leader is chosen. Closes voting.
router.put("/match/:matchId/finalize", requireAuth, async (req, res, next) => {
  try {
    const ctx = await loadMatch(req, res);
    if (!ctx) return;
    if (!canManage(req.user, ctx.tournament)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const { match } = ctx;

    let playerId = req.body.player || null;
    let playerName = "";

    if (playerId) {
      const teamIds = [match.homeTeam, match.awayTeam].filter(Boolean).map(String);
      const teams = await Team.find({ _id: { $in: teamIds } });
      let found = null;
      for (const team of teams) {
        const p = team.players.id(playerId);
        if (p) {
          found = p;
          break;
        }
      }
      if (!found) return res.status(400).json({ message: "Player is not in this match" });
      playerName = found.name;
    } else {
      const { rows } = await tally(match._id);
      if (rows.length === 0) {
        return res.status(400).json({ message: "No votes to finalize" });
      }
      playerId = rows[0].player;
      playerName = rows[0].playerName;
    }

    match.playerOfTheMatch = playerId;
    match.playerOfTheMatchName = playerName;
    match.votingOpen = false;
    await match.save();

    await recordAudit({
      actor: req.user,
      action: "match.potm_finalized",
      resourceType: "match",
      resourceId: match._id,
      tournament: ctx.tournament._id,
      meta: { player: playerName },
    });

    res.json({ match });
  } catch (err) {
    next(err);
  }
});

export default router;
