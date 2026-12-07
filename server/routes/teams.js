import { Router } from "express";
import { body } from "express-validator";
import Team from "../models/Team.js";
import Tournament from "../models/Tournament.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

function canManage(user, tournament) {
  return user.role === "admin" || String(tournament.organizer) === String(user._id);
}

// Public: list teams in a tournament.
router.get("/tournament/:tournamentId", async (req, res, next) => {
  try {
    const teams = await Team.find({ tournament: req.params.tournamentId }).sort({ name: 1 });
    res.json({ teams });
  } catch (err) {
    next(err);
  }
});

// Register a team. Owner or admin only, and not after fixtures are generated.
router.post(
  "/",
  requireAuth,
  body("name").trim().notEmpty(),
  body("tournament").notEmpty(),
  validate,
  async (req, res, next) => {
    try {
      const tournament = await Tournament.findById(req.body.tournament);
      if (!tournament) return res.status(404).json({ message: "Tournament not found" });
      if (!canManage(req.user, tournament)) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      if (tournament.fixturesGenerated) {
        return res.status(409).json({ message: "Cannot add teams after fixtures are generated" });
      }
      const count = await Team.countDocuments({ tournament: tournament._id });
      if (count >= tournament.maxTeams) {
        return res.status(409).json({ message: "Tournament is full" });
      }
      const team = await Team.create({
        name: req.body.name,
        tournament: tournament._id,
        players: req.body.players || [],
        createdBy: req.user._id,
      });
      res.status(201).json({ team });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ message: "A team with that name already exists in this tournament" });
      }
      next(err);
    }
  }
);

async function loadTeamAndCheck(req, res) {
  const team = await Team.findById(req.params.id);
  if (!team) {
    res.status(404).json({ message: "Team not found" });
    return null;
  }
  const tournament = await Tournament.findById(team.tournament);
  if (!tournament || !canManage(req.user, tournament)) {
    res.status(403).json({ message: "Insufficient permissions" });
    return null;
  }
  return { team, tournament };
}

// Update team name / players.
router.put("/:id", requireAuth, async (req, res, next) => {
  try {
    const ctx = await loadTeamAndCheck(req, res);
    if (!ctx) return;
    if (req.body.name !== undefined) ctx.team.name = req.body.name;
    if (req.body.players !== undefined) ctx.team.players = req.body.players;
    await ctx.team.save();
    res.json({ team: ctx.team });
  } catch (err) {
    next(err);
  }
});

// Delete team (blocked after fixtures generated).
router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const ctx = await loadTeamAndCheck(req, res);
    if (!ctx) return;
    if (ctx.tournament.fixturesGenerated) {
      return res.status(409).json({ message: "Cannot remove teams after fixtures are generated" });
    }
    await ctx.team.deleteOne();
    res.json({ message: "Team deleted" });
  } catch (err) {
    next(err);
  }
});

// Save a team's formation and lineup. Body: { formation, lineup: [{ playerId,
// jerseyNumber, starter }] }. Only the listed players are updated; others are
// left unchanged. Owner or admin only.
router.put("/:id/formation", requireAuth, async (req, res, next) => {
  try {
    const ctx = await loadTeamAndCheck(req, res);
    if (!ctx) return;
    const { team } = ctx;

    if (req.body.formation !== undefined) {
      team.formation = String(req.body.formation);
    }

    const lineup = Array.isArray(req.body.lineup) ? req.body.lineup : [];
    for (const entry of lineup) {
      const player = team.players.id(entry.playerId);
      if (!player) continue;
      if (entry.jerseyNumber !== undefined) {
        player.jerseyNumber = Math.max(0, Number(entry.jerseyNumber) || 0);
      }
      if (entry.starter !== undefined) {
        player.starter = Boolean(entry.starter);
      }
    }
    await team.save();
    res.json({ team });
  } catch (err) {
    next(err);
  }
});

// Add a player to a team.
router.post(
  "/:id/players",
  requireAuth,
  body("name").trim().notEmpty(),
  validate,
  async (req, res, next) => {
    try {
      const ctx = await loadTeamAndCheck(req, res);
      if (!ctx) return;
      ctx.team.players.push({
        name: req.body.name,
        position: req.body.position || "",
        jerseyNumber: Math.max(0, Number(req.body.jerseyNumber) || 0),
      });
      await ctx.team.save();
      res.status(201).json({ team: ctx.team });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
