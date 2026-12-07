import mongoose from "mongoose";

const playerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    position: { type: String, trim: true, default: "" },
    goals: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    // Shirt number (optional, 0 means unset).
    jerseyNumber: { type: Number, default: 0, min: 0 },
    // Whether the player is in the starting lineup (vs a substitute).
    starter: { type: Boolean, default: false },
  },
  { _id: true }
);

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    tournament: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tournament",
      required: true,
    },
    players: { type: [playerSchema], default: [] },
    // Tactical formation, e.g. "4-4-2" or "4-3-3".
    formation: { type: String, trim: true, default: "4-4-2" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

teamSchema.index({ tournament: 1, name: 1 }, { unique: true });

export default mongoose.model("Team", teamSchema);
