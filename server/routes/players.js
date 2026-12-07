import { Router } from "express";
import Team from "../models/Team.js";
import Tournament from "../models/Tournament.js";
import Match from "../models/Match.js";
import { buildPlayerDirectory, buildPlayerProfile } from "../services/players.js";

const router = Router();

// Loads the raw collections needed to build cross-tournament player views.
async function loadAll() {
  const [teams, tournaments, matches] = await Promise.all([
    Team.find(),
    Tournament.find(),
    Match.find(),
  ]);
  return { teams, tournaments, matches };
}

// Public: the global player directory, optionally filtered by a name query.
router.get("/", async (req, res, next) => {
  try {
    const { teams, tournaments, matches } = await loadAll();
    let directory = buildPlayerDirectory(teams, tournaments, matches);
    const q = (req.query.q || "").trim().toLowerCase();
    if (q) directory = directory.filter((p) => p.name.toLowerCase().includes(q));
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    res.json({ players: directory.slice(0, limit), total: directory.length });
  } catch (err) {
    next(err);
  }
});

// Public: a single player's cross-tournament profile, keyed by name.
router.get("/:name", async (req, res, next) => {
  try {
    const { teams, tournaments, matches } = await loadAll();
    const profile = buildPlayerProfile(req.params.name, teams, tournaments, matches);
    if (!profile) return res.status(404).json({ message: "Player not found" });
    res.json({ player: profile });
  } catch (err) {
    next(err);
  }
});

export default router;
