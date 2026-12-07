import mongoose from "mongoose";

export const MATCH_STATUS = ["scheduled", "live", "completed"];
export const EVENT_TYPES = ["goal", "yellow_card", "red_card", "substitution"];
export const MATCH_PHASES = ["group", "knockout", "league"];

// A single timeline event within a match (goal, card, substitution).
const matchEventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: EVENT_TYPES, required: true },
    // Minute of play the event occurred at.
    minute: { type: Number, default: 0, min: 0 },
    // The team the event belongs to.
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
    // Player id within the team's embedded roster (the main player involved:
    // scorer, carded player, or player coming off in a substitution).
    player: { type: mongoose.Schema.Types.ObjectId, default: null },
    playerName: { type: String, default: "" },
    // For substitutions: the player coming on.
    relatedPlayer: { type: mongoose.Schema.Types.ObjectId, default: null },
    relatedPlayerName: { type: String, default: "" },
    note: { type: String, trim: true, default: "" },
  },
  { _id: true, timestamps: true }
);

const matchSchema = new mongoose.Schema(
  {
    tournament: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tournament",
      required: true,
      index: true,
    },
    round: { type: Number, default: 1 },
    // For knockout: position within the round, used to seed the next round.
    slot: { type: Number, default: 0 },
    // Phase of play. "league" for a plain round-robin or knockout tournament;
    // "group"/"knockout" distinguish the two phases of a group-knockout format.
    phase: { type: String, enum: MATCH_PHASES, default: "league" },
    // Group label (e.g. "A", "B") for group-phase matches; empty otherwise.
    group: { type: String, default: "" },
    homeTeam: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
    awayTeam: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
    homeScore: { type: Number, default: 0 },
    awayScore: { type: Number, default: 0 },
    // null until a completed match has a decided result; set to a team id or "draw".
    winner: { type: mongoose.Schema.Types.Mixed, default: null },
    isBye: { type: Boolean, default: false },
    venue: { type: String, trim: true, default: "" },
    scheduledAt: { type: Date, default: null },
    status: { type: String, enum: MATCH_STATUS, default: "scheduled" },
    events: { type: [matchEventSchema], default: [] },

    // Free-text live commentary entries (play-by-play notes), newest appended.
    commentary: {
      type: [
        new mongoose.Schema(
          {
            minute: { type: Number, default: 0, min: 0 },
            text: { type: String, required: true, trim: true },
            author: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          },
          { _id: true, timestamps: true }
        ),
      ],
      default: [],
    },

    // Player of the Match: set once voting is resolved (either finalized by an
    // organizer or derived from the vote tally).
    playerOfTheMatch: { type: mongoose.Schema.Types.ObjectId, default: null },
    playerOfTheMatchName: { type: String, default: "" },
    // Whether spectator voting is currently open for this match.
    votingOpen: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model("Match", matchSchema);
