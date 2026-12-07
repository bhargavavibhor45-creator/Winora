import { Router } from "express";
import AuditLog from "../models/AuditLog.js";
import Tournament from "../models/Tournament.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// Admin: list recent audit entries across the whole system, with optional
// filters by action, resourceType, and actor. Paginated.
router.get("/", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const { action, resourceType, actor } = req.query;
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const page = Math.max(Number(req.query.page) || 1, 1);

    const query = {};
    if (action) query.action = action;
    if (resourceType) query.resourceType = resourceType;
    if (actor) query.actor = actor;

    const [entries, total] = await Promise.all([
      AuditLog.find(query)
        .populate("actor", "name email role")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments(query),
    ]);

    res.json({ entries, total, page, limit });
  } catch (err) {
    next(err);
  }
});

// Admin or the owning organizer: audit entries scoped to one tournament.
router.get("/tournament/:tournamentId", requireAuth, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }
    const isOwner = String(tournament.organizer) === String(req.user._id);
    if (req.user.role !== "admin" && !isOwner) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const page = Math.max(Number(req.query.page) || 1, 1);

    const query = { tournament: tournament._id };
    const [entries, total] = await Promise.all([
      AuditLog.find(query)
        .populate("actor", "name email role")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments(query),
    ]);

    res.json({ entries, total, page, limit });
  } catch (err) {
    next(err);
  }
});

export default router;
