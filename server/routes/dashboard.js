import { Router } from "express";
import Tournament from "../models/Tournament.js";
import Team from "../models/Team.js";
import Match from "../models/Match.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Aggregate stats. Admins see everything; organizers see their own tournaments.
router.get("/stats", requireAuth, async (req, res, next) => {
  try {
    const tournamentFilter =
      req.user.role === "admin" ? {} : { organizer: req.user._id };
    const tournaments = await Tournament.find(tournamentFilter).select("_id status");
    const tournamentIds = tournaments.map((t) => t._id);

    const [teamCount, matchAgg] = await Promise.all([
      Team.countDocuments({ tournament: { $in: tournamentIds } }),
      Match.aggregate([
        { $match: { tournament: { $in: tournamentIds } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const matchesByStatus = { scheduled: 0, live: 0, completed: 0 };
    for (const row of matchAgg) matchesByStatus[row._id] = row.count;

    const byStatus = { draft: 0, registration: 0, ongoing: 0, completed: 0 };
    for (const t of tournaments) byStatus[t.status] = (byStatus[t.status] || 0) + 1;

    res.json({
      totals: {
        tournaments: tournaments.length,
        teams: teamCount,
        matches: matchesByStatus.scheduled + matchesByStatus.live + matchesByStatus.completed,
      },
      tournamentsByStatus: byStatus,
      matchesByStatus,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
