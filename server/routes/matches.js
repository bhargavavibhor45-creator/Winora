import { Router } from "express";
import { body } from "express-validator";
import Tournament from "../models/Tournament.js";
import Team from "../models/Team.js";
import Match, { MATCH_STATUS, EVENT_TYPES } from "../models/Match.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { nextKnockoutPosition } from "../services/fixtures.js";
import { recordAudit } from "../services/audit.js";
import { notifyTournament } from "../services/notifications.js";
import { emitToTournament } from "../services/realtime.js";

const router = Router();

function canManage(user, tournament) {
  return user.role === "admin" || String(tournament.organizer) === String(user._id);
}

// Public: list matches for a tournament (populated team names).
router.get("/tournament/:tournamentId", async (req, res, next) => {
  try {
    const matches = await Match.find({ tournament: req.params.tournamentId })
      .populate("homeTeam", "name")
      .populate("awayTeam", "name")
      .sort({ round: 1, slot: 1 });
    res.json({ matches });
  } catch (err) {
    next(err);
  }
});

async function loadMatchAndCheck(req, res) {
  const match = await Match.findById(req.params.id);
  if (!match) {
    res.status(404).json({ message: "Match not found" });
    return null;
  }
  const tournament = await Tournament.findById(match.tournament);
  if (!tournament || !canManage(req.user, tournament)) {
    res.status(403).json({ message: "Insufficient permissions" });
    return null;
  }
  return { match, tournament };
}

// Schedule: set venue and kickoff time.
router.put("/:id/schedule", requireAuth, async (req, res, next) => {
  try {
    const ctx = await loadMatchAndCheck(req, res);
    if (!ctx) return;
    if (req.body.venue !== undefined) ctx.match.venue = req.body.venue;
    if (req.body.scheduledAt !== undefined) ctx.match.scheduledAt = req.body.scheduledAt;
    await ctx.match.save();
    res.json({ match: ctx.match });
  } catch (err) {
    next(err);
  }
});

// Live score update: set scores and mark the match live.
router.put(
  "/:id/score",
  requireAuth,
  body("homeScore").isInt({ min: 0 }),
  body("awayScore").isInt({ min: 0 }),
  validate,
  async (req, res, next) => {
    try {
      const ctx = await loadMatchAndCheck(req, res);
      if (!ctx) return;
      if (ctx.match.isBye) {
        return res.status(400).json({ message: "Cannot score a BYE match" });
      }
      ctx.match.homeScore = req.body.homeScore;
      ctx.match.awayScore = req.body.awayScore;
      if (ctx.match.status === "scheduled") ctx.match.status = "live";
      await ctx.match.save();
      await recordAudit({
        actor: req.user,
        action: "match.score_updated",
        resourceType: "match",
        resourceId: ctx.match._id,
        tournament: ctx.tournament._id,
        meta: { homeScore: ctx.match.homeScore, awayScore: ctx.match.awayScore },
      });
      emitToTournament(ctx.tournament._id, "match:score", {
        matchId: String(ctx.match._id),
        homeScore: ctx.match.homeScore,
        awayScore: ctx.match.awayScore,
        status: ctx.match.status,
      });
      res.json({ match: ctx.match });
    } catch (err) {
      next(err);
    }
  }
);

// Status transition (scheduled -> live -> completed).
router.put(
  "/:id/status",
  requireAuth,
  body("status").isIn(MATCH_STATUS),
  validate,
  async (req, res, next) => {
    try {
      const ctx = await loadMatchAndCheck(req, res);
      if (!ctx) return;
      const previousStatus = ctx.match.status;
      ctx.match.status = req.body.status;
      await ctx.match.save();
      await recordAudit({
        actor: req.user,
        action: "match.status_changed",
        resourceType: "match",
        resourceId: ctx.match._id,
        tournament: ctx.tournament._id,
        meta: { from: previousStatus, to: ctx.match.status },
      });
      emitToTournament(ctx.tournament._id, "match:status", {
        matchId: String(ctx.match._id),
        status: ctx.match.status,
      });
      res.json({ match: ctx.match });
    } catch (err) {
      next(err);
    }
  }
);

// Record a final result. For knockout, advances the winner to the next round.
router.put(
  "/:id/result",
  requireAuth,
  body("homeScore").isInt({ min: 0 }),
  body("awayScore").isInt({ min: 0 }),
  validate,
  async (req, res, next) => {
    try {
      const ctx = await loadMatchAndCheck(req, res);
      if (!ctx) return;
      const { match, tournament } = ctx;
      if (match.isBye) {
        return res.status(400).json({ message: "Cannot score a BYE match" });
      }

      const hs = req.body.homeScore;
      const as = req.body.awayScore;
      match.homeScore = hs;
      match.awayScore = as;
      match.status = "completed";

      let winner = null;
      if (hs > as) winner = match.homeTeam;
      else if (as > hs) winner = match.awayTeam;
      else winner = "draw";

      // A knockout-phase match (plain knockout tournament, or the knockout
      // phase of a group-knockout tournament) cannot end in a draw and feeds
      // its winner forward.
      const isKnockoutMatch =
        tournament.format === "knockout" || match.phase === "knockout";

      if (isKnockoutMatch && winner === "draw") {
        return res.status(400).json({ message: "Knockout matches cannot end in a draw" });
      }
      match.winner = winner;
      await match.save();

      if (isKnockoutMatch && winner && winner !== "draw") {
        await advanceWinner(match, winner, tournament);
      }

      await recordAudit({
        actor: req.user,
        action: "match.result_finalized",
        resourceType: "match",
        resourceId: match._id,
        tournament: tournament._id,
        meta: { homeScore: hs, awayScore: as, winner: String(winner) },
      });

      await notifyTournament(tournament._id, {
        type: "match.result",
        title: "Match result",
        body: `Final score: ${hs} - ${as}.`,
        tournament: tournament._id,
        match: match._id,
      });

      emitToTournament(tournament._id, "match:result", {
        matchId: String(match._id),
        homeScore: hs,
        awayScore: as,
        status: match.status,
        winner: String(match.winner),
      });

      res.json({ match });
    } catch (err) {
      next(err);
    }
  }
);

// Add a timeline event (goal, card, substitution) to a match. Resolves player
// names from the team roster so the timeline is self-describing.
router.post(
  "/:id/events",
  requireAuth,
  body("type").isIn(EVENT_TYPES).withMessage("Invalid event type"),
  body("team").notEmpty().withMessage("Team is required"),
  body("minute").optional().isInt({ min: 0 }),
  validate,
  async (req, res, next) => {
    try {
      const ctx = await loadMatchAndCheck(req, res);
      if (!ctx) return;
      const { match, tournament } = ctx;

      const teamId = String(req.body.team);
      // The event's team must be one of the two teams in this match.
      const inMatch =
        String(match.homeTeam) === teamId || String(match.awayTeam) === teamId;
      if (!inMatch) {
        return res.status(400).json({ message: "Team is not part of this match" });
      }

      const team = await Team.findById(teamId);
      if (!team) return res.status(404).json({ message: "Team not found" });

      function resolvePlayer(playerId) {
        if (!playerId) return { id: null, name: "" };
        const p = team.players.id(playerId);
        if (!p) return null;
        return { id: p._id, name: p.name };
      }

      const main = resolvePlayer(req.body.player);
      if (req.body.player && !main) {
        return res.status(400).json({ message: "Player not found in team" });
      }
      const related = resolvePlayer(req.body.relatedPlayer);
      if (req.body.relatedPlayer && !related) {
        return res.status(400).json({ message: "Related player not found in team" });
      }

      match.events.push({
        type: req.body.type,
        minute: req.body.minute || 0,
        team: team._id,
        player: main?.id || null,
        playerName: main?.name || "",
        relatedPlayer: related?.id || null,
        relatedPlayerName: related?.name || "",
        note: req.body.note || "",
      });
      await match.save();

      await recordAudit({
        actor: req.user,
        action: "match.event_added",
        resourceType: "match",
        resourceId: match._id,
        tournament: tournament._id,
        meta: { type: req.body.type, player: main?.name || "", minute: req.body.minute || 0 },
      });

      // Notify tournament followers of a goal.
      if (req.body.type === "goal") {
        await notifyTournament(tournament._id, {
          type: "match.goal",
          title: `Goal for ${team.name}`,
          body: main?.name
            ? `${main.name} scored${req.body.minute ? ` at ${req.body.minute}'` : ""}.`
            : `${team.name} scored.`,
          tournament: tournament._id,
          match: match._id,
        });
      }

      emitToTournament(tournament._id, "match:event", {
        matchId: String(match._id),
        event: match.events[match.events.length - 1],
      });

      res.status(201).json({ match });
    } catch (err) {
      next(err);
    }
  }
);

// Remove a timeline event from a match.
router.delete("/:id/events/:eventId", requireAuth, async (req, res, next) => {
  try {
    const ctx = await loadMatchAndCheck(req, res);
    if (!ctx) return;
    const { match, tournament } = ctx;
    const event = match.events.id(req.params.eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });
    event.deleteOne();
    await match.save();
    await recordAudit({
      actor: req.user,
      action: "match.event_removed",
      resourceType: "match",
      resourceId: match._id,
      tournament: tournament._id,
      meta: { eventId: req.params.eventId },
    });
    emitToTournament(tournament._id, "match:event_removed", {
      matchId: String(match._id),
      eventId: req.params.eventId,
    });
    res.json({ match });
  } catch (err) {
    next(err);
  }
});

// Add a live commentary line to a match. Pushed to watchers in real time.
router.post(
  "/:id/commentary",
  requireAuth,
  body("text").trim().notEmpty().withMessage("Commentary text is required"),
  body("minute").optional().isInt({ min: 0 }),
  validate,
  async (req, res, next) => {
    try {
      const ctx = await loadMatchAndCheck(req, res);
      if (!ctx) return;
      const { match, tournament } = ctx;
      match.commentary.push({
        minute: req.body.minute || 0,
        text: req.body.text,
        author: req.user._id,
      });
      await match.save();
      const line = match.commentary[match.commentary.length - 1];
      emitToTournament(tournament._id, "match:commentary", {
        matchId: String(match._id),
        commentary: line,
      });
      res.status(201).json({ match });
    } catch (err) {
      next(err);
    }
  }
);

// Public: fetch a single match with populated teams (used by the Live Center).
router.get("/:id", async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate("homeTeam", "name")
      .populate("awayTeam", "name");
    if (!match) return res.status(404).json({ message: "Match not found" });
    res.json({ match });
  } catch (err) {
    next(err);
  }
});

// Place the winner into the correct slot of the next round. Scoped to the
// match's phase so a group-knockout bracket only advances within its knockout
// matches.
async function advanceWinner(match, winnerId, tournament) {
  const pos = nextKnockoutPosition(match.round, match.slot);
  const next = await Match.findOne({
    tournament: tournament._id,
    phase: match.phase,
    round: pos.round,
    slot: pos.slot,
  });
  if (!next) {
    // No next round: this was the final. Mark tournament completed.
    tournament.status = "completed";
    await tournament.save();
    return;
  }
  if (pos.side === "home") next.homeTeam = winnerId;
  else next.awayTeam = winnerId;
  await next.save();
}

export default router;
