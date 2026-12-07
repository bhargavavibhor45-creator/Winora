import { Router } from "express";
import Notification from "../models/Notification.js";
import TournamentFollow from "../models/TournamentFollow.js";
import Tournament from "../models/Tournament.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// List the current user's notifications (most recent first), with unread count.
router.get("/", requireAuth, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const [notifications, unread] = await Promise.all([
      Notification.find({ user: req.user._id })
        .populate("tournament", "name")
        .sort({ createdAt: -1 })
        .limit(limit),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);
    res.json({ notifications, unread });
  } catch (err) {
    next(err);
  }
});

// Lightweight unread count, for polling a badge.
router.get("/unread-count", requireAuth, async (req, res, next) => {
  try {
    const unread = await Notification.countDocuments({
      user: req.user._id,
      read: false,
    });
    res.json({ unread });
  } catch (err) {
    next(err);
  }
});

// Mark one notification read.
router.put("/:id/read", requireAuth, async (req, res, next) => {
  try {
    const n = await Notification.findOne({ _id: req.params.id, user: req.user._id });
    if (!n) return res.status(404).json({ message: "Notification not found" });
    n.read = true;
    await n.save();
    res.json({ notification: n });
  } catch (err) {
    next(err);
  }
});

// Mark all of the current user's notifications read.
router.put("/read-all", requireAuth, async (req, res, next) => {
  try {
    await Notification.updateMany(
      { user: req.user._id, read: false },
      { $set: { read: true } }
    );
    res.json({ message: "All notifications marked read" });
  } catch (err) {
    next(err);
  }
});

// Follow a tournament (subscribe to its notifications). Idempotent.
router.post("/follow/:tournamentId", requireAuth, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    await TournamentFollow.updateOne(
      { user: req.user._id, tournament: tournament._id },
      { $setOnInsert: { user: req.user._id, tournament: tournament._id } },
      { upsert: true }
    );
    res.json({ following: true });
  } catch (err) {
    next(err);
  }
});

// Unfollow a tournament.
router.delete("/follow/:tournamentId", requireAuth, async (req, res, next) => {
  try {
    await TournamentFollow.deleteOne({
      user: req.user._id,
      tournament: req.params.tournamentId,
    });
    res.json({ following: false });
  } catch (err) {
    next(err);
  }
});

// Whether the current user follows a given tournament.
router.get("/follow/:tournamentId", requireAuth, async (req, res, next) => {
  try {
    const follow = await TournamentFollow.findOne({
      user: req.user._id,
      tournament: req.params.tournamentId,
    });
    res.json({ following: Boolean(follow) });
  } catch (err) {
    next(err);
  }
});

export default router;
