import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import authRoutes from "./routes/auth.js";
import tournamentRoutes from "./routes/tournaments.js";
import teamRoutes from "./routes/teams.js";
import fixtureRoutes from "./routes/fixtures.js";
import matchRoutes from "./routes/matches.js";
import standingsRoutes from "./routes/standings.js";
import dashboardRoutes from "./routes/dashboard.js";
import announcementRoutes from "./routes/announcements.js";
import auditRoutes from "./routes/audit.js";
import statsRoutes from "./routes/stats.js";
import notificationRoutes from "./routes/notifications.js";
import voteRoutes from "./routes/votes.js";
import playerRoutes from "./routes/players.js";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      credentials: true,
    })
  );
  app.use(express.json());

  // Health check: reports server status and MongoDB connection state.
  app.get("/api/health", (req, res) => {
    const states = ["disconnected", "connected", "connecting", "disconnecting"];
    res.json({
      status: "ok",
      db: states[mongoose.connection.readyState] || "unknown",
      time: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/tournaments", tournamentRoutes);
  app.use("/api/teams", teamRoutes);
  app.use("/api/fixtures", fixtureRoutes);
  app.use("/api/matches", matchRoutes);
  app.use("/api/standings", standingsRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/announcements", announcementRoutes);
  app.use("/api/audit", auditRoutes);
  app.use("/api/stats", statsRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/votes", voteRoutes);
  app.use("/api/players", playerRoutes);

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ message: "Not found" });
  });

  // Error handler
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.status || 500).json({ message: err.message || "Server error" });
  });

  return app;
}
