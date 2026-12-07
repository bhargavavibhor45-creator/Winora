import { Router } from "express";
import { body } from "express-validator";
import Announcement from "../models/Announcement.js";
import Tournament from "../models/Tournament.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { sendEmail, isEmailConfigured } from "../services/email.js";
import { notifyTournament } from "../services/notifications.js";

const router = Router();

function canManage(user, tournament) {
  return user.role === "admin" || String(tournament.organizer) === String(user._id);
}

// Public: list announcements for a tournament.
router.get("/tournament/:tournamentId", async (req, res, next) => {
  try {
    const announcements = await Announcement.find({
      tournament: req.params.tournamentId,
    }).sort({ createdAt: -1 });
    res.json({ announcements });
  } catch (err) {
    next(err);
  }
});

// Create an announcement. Optionally emails a recipient if SMTP is configured.
router.post(
  "/",
  requireAuth,
  body("tournament").notEmpty(),
  body("title").trim().notEmpty(),
  validate,
  async (req, res, next) => {
    try {
      const tournament = await Tournament.findById(req.body.tournament);
      if (!tournament) return res.status(404).json({ message: "Tournament not found" });
      if (!canManage(req.user, tournament)) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      const announcement = await Announcement.create({
        tournament: tournament._id,
        title: req.body.title,
        body: req.body.body || "",
        createdBy: req.user._id,
      });

      let email = { sent: false, reason: "no recipient" };
      if (req.body.notifyEmail) {
        email = await sendEmail({
          to: req.body.notifyEmail,
          subject: `[${tournament.name}] ${announcement.title}`,
          text: announcement.body || announcement.title,
        });
      }

      // Fan out an in-app notification to tournament followers.
      await notifyTournament(tournament._id, {
        type: "announcement",
        title: announcement.title,
        body: announcement.body || "",
        tournament: tournament._id,
      });

      res.status(201).json({ announcement, email, emailConfigured: isEmailConfigured() });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
