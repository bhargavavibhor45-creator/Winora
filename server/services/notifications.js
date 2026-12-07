import Notification from "../models/Notification.js";
import TournamentFollow from "../models/TournamentFollow.js";

// Creates a notification for a single user.
export async function notifyUser(userId, payload) {
  try {
    return await Notification.create({ user: userId, ...payload });
  } catch (err) {
    console.warn("notifyUser failed:", err.message);
    return null;
  }
}

// Fans a tournament-wide event out to every follower of the tournament,
// creating one notification each. Best-effort: never throws into the caller.
export async function notifyTournament(tournamentId, payload) {
  try {
    const follows = await TournamentFollow.find({ tournament: tournamentId }).select("user");
    if (follows.length === 0) return 0;
    const docs = follows.map((f) => ({
      user: f.user,
      type: payload.type,
      title: payload.title,
      body: payload.body || "",
      tournament: payload.tournament || tournamentId,
      match: payload.match || null,
    }));
    await Notification.insertMany(docs, { ordered: false });
    return docs.length;
  } catch (err) {
    console.warn("notifyTournament failed:", err.message);
    return 0;
  }
}
