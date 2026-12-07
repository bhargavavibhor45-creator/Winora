import { Router } from "express";
import { body } from "express-validator";
import Tournament, { FORMATS, SPORTS, TOURNAMENT_STATUS } from "../models/Tournament.js";
import Team from "../models/Team.js";
import Match from "../models/Match.js";
import { validate } from "../middleware/validate.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// Allow the action if the user is admin or the organizer who owns it.
function canManage(user, tournament) {
  return user.role === "admin" || String(tournament.organizer) === String(user._id);
}

// Public: list tournaments with optional search and filters.
router.get("/", async (req, res, next) => {
  try {
    const { q, sport, status, format } = req.query;
    const filter = {};
    if (q) filter.name = { $regex: q, $options: "i" };
    if (sport) filter.sport = sport;
    if (status) filter.status = status;
    if (format) filter.format = format;
    const tournaments = await Tournament.find(filter)
      .populate("organizer", "name email")
      .sort({ createdAt: -1 });
    res.json({ tournaments });
  } catch (err) {
    next(err);
  }
});

// Public: single tournament with team count.
router.get("/:id", async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id).populate(
      "organizer",
      "name email"
    );
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    const teamCount = await Team.countDocuments({ tournament: tournament._id });
    res.json({ tournament, teamCount });
  } catch (err) {
    next(err);
  }
});

// Create: admin or organizer.
router.post(
  "/",
  requireAuth,
  requireRole("admin", "organizer"),
  body("name").trim().notEmpty(),
  body("format").isIn(FORMATS),
  body("sport").optional().isIn(SPORTS),
  body("maxTeams").optional().isInt({ min: 2 }),
  body("numGroups").optional().isInt({ min: 1 }),
  body("teamsAdvancingPerGroup").optional().isInt({ min: 1 }),
  validate,
  async (req, res, next) => {
    try {
      const data = { ...req.body, organizer: req.user._id };
      const tournament = await Tournament.create(data);
      res.status(201).json({ tournament });
    } catch (err) {
      next(err);
    }
  }
);

// Update: owner or admin.
router.put("/:id", requireAuth, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    if (!canManage(req.user, tournament)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    const editable = [
      "name", "sport", "format", "venue", "description",
      "startDate", "endDate", "maxTeams",
      "pointsWin", "pointsDraw", "pointsLoss", "status",
      "numGroups", "teamsAdvancingPerGroup",
    ];
    for (const key of editable) {
      if (req.body[key] !== undefined) tournament[key] = req.body[key];
    }
    await tournament.save();
    res.json({ tournament });
  } catch (err) {
    next(err);
  }
});

// Delete: owner or admin. Cascades teams and matches.
router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    if (!canManage(req.user, tournament)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    await Team.deleteMany({ tournament: tournament._id });
    await Match.deleteMany({ tournament: tournament._id });
    await tournament.deleteOne();
    res.json({ message: "Tournament deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;
