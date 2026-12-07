import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import { io as ioClient } from "socket.io-client";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../app.js";
import User from "../models/User.js";
import { registerSocketHandlers, setIo } from "../services/realtime.js";

// Opt-in like the other DB tests: needs an in-memory MongoDB plus a live socket
// server on a real port.
let available = process.env.RUN_DB_TESTS === "1";
let mongod;
let httpServer;
let baseUrl;

before(async () => {
  if (!available) return;
  process.env.JWT_SECRET = "test_secret";
  try {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    const app = createApp();
    httpServer = createServer(app);
    const io = new SocketServer(httpServer, { cors: { origin: "*" } });
    registerSocketHandlers(io);
    await new Promise((resolve) => httpServer.listen(0, resolve));
    const { port } = httpServer.address();
    baseUrl = `http://localhost:${port}`;
  } catch (err) {
    available = false;
    console.warn("Skipping realtime tests:", err.message);
  }
});

after(async () => {
  setIo(null);
  if (httpServer) await new Promise((r) => httpServer.close(r));
  await mongoose.disconnect().catch(() => {});
  if (mongod) await mongod.stop();
});

test("realtime: score update is pushed to tournament subscribers", async (t) => {
  if (!available) return t.skip("MongoDB/socket not available");

  // Set up an admin, a tournament, two teams, and fixtures over HTTP.
  const reg = await request(baseUrl)
    .post("/api/auth/register")
    .send({ name: "RT Admin", email: "rt@test.com", password: "secret1" });
  await User.updateOne({ email: "rt@test.com" }, { $set: { role: "admin" } });
  const auth = { Authorization: `Bearer ${reg.body.token}` };

  const tour = await request(baseUrl)
    .post("/api/tournaments")
    .set(auth)
    .send({ name: "RT Cup", format: "round-robin", maxTeams: 4 });
  const tid = tour.body.tournament._id;

  for (const name of ["RA", "RB"]) {
    await request(baseUrl).post("/api/teams").set(auth).send({ name, tournament: tid });
  }
  const fix = await request(baseUrl).post(`/api/fixtures/generate/${tid}`).set(auth);
  const matchId = fix.body.matches[0]._id;

  // Connect a socket client and join the tournament room.
  const client = ioClient(baseUrl, { transports: ["websocket"] });
  await new Promise((resolve, reject) => {
    client.on("connect", resolve);
    client.on("connect_error", reject);
  });
  client.emit("join:tournament", tid);
  // Give the join a moment to take effect.
  await new Promise((r) => setTimeout(r, 100));

  // Listen for the score event while triggering a score update over HTTP.
  const received = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("no match:score event received")), 3000);
    client.on("match:score", (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

  await request(baseUrl)
    .put(`/api/matches/${matchId}/score`)
    .set(auth)
    .send({ homeScore: 3, awayScore: 1 });

  const payload = await received;
  assert.equal(payload.matchId, String(matchId));
  assert.equal(payload.homeScore, 3);
  assert.equal(payload.awayScore, 1);

  client.close();
});
