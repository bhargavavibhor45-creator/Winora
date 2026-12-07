import { Router } from "express";
import PDFDocument from "pdfkit";
import { stringify } from "csv-stringify/sync";
import Tournament from "../models/Tournament.js";
import Team from "../models/Team.js";
import Match from "../models/Match.js";
import { computeStandings } from "../services/standings.js";

const router = Router();

async function buildStandings(tournamentId) {
  const tournament = await Tournament.findById(tournamentId);
  if (!tournament) return null;
  const teams = await Team.find({ tournament: tournamentId });
  const matches = await Match.find({ tournament: tournamentId });
  const teamIds = teams.map((t) => String(t._id));
  const rows = computeStandings(teamIds, matches, {
    win: tournament.pointsWin,
    draw: tournament.pointsDraw,
    loss: tournament.pointsLoss,
  });
  const nameById = new Map(teams.map((t) => [String(t._id), t.name]));
  return {
    tournament,
    rows: rows.map((r) => ({ ...r, teamName: nameById.get(r.team) || "Unknown" })),
  };
}

// JSON standings.
router.get("/:tournamentId", async (req, res, next) => {
  try {
    const result = await buildStandings(req.params.tournamentId);
    if (!result) return res.status(404).json({ message: "Tournament not found" });
    res.json({ standings: result.rows });
  } catch (err) {
    next(err);
  }
});

// CSV export of standings.
router.get("/:tournamentId/export/csv", async (req, res, next) => {
  try {
    const result = await buildStandings(req.params.tournamentId);
    if (!result) return res.status(404).json({ message: "Tournament not found" });
    const records = result.rows.map((r) => ({
      Rank: r.rank,
      Team: r.teamName,
      Played: r.played,
      Won: r.won,
      Drawn: r.drawn,
      Lost: r.lost,
      GF: r.goalsFor,
      GA: r.goalsAgainst,
      GD: r.goalDiff,
      Points: r.points,
    }));
    const csv = stringify(records, { header: true });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="standings-${req.params.tournamentId}.csv"`
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

// PDF export of the fixture list.
router.get("/:tournamentId/export/fixtures.pdf", async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    const matches = await Match.find({ tournament: tournament._id })
      .populate("homeTeam", "name")
      .populate("awayTeam", "name")
      .sort({ round: 1, slot: 1 });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="fixtures-${tournament._id}.pdf"`
    );

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);
    doc.fontSize(20).text(`${tournament.name} - Fixtures`, { underline: true });
    doc.moveDown();

    let currentRound = null;
    for (const m of matches) {
      if (m.round !== currentRound) {
        currentRound = m.round;
        doc.moveDown(0.5).fontSize(14).fillColor("black").text(`Round ${currentRound}`);
        doc.fontSize(11);
      }
      const home = m.isBye ? (m.homeTeam?.name || "BYE") : (m.homeTeam?.name || "TBD");
      const away = m.isBye ? "BYE" : (m.awayTeam?.name || "TBD");
      const score =
        m.status === "completed" ? `  (${m.homeScore} - ${m.awayScore})` : "";
      doc.text(`  ${home} vs ${away}${score}`);
    }
    doc.end();
  } catch (err) {
    next(err);
  }
});

export default router;
