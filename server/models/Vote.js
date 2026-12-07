import mongoose from "mongoose";

// A single spectator vote for Player of the Match. Each user may vote once per
// match; changing a vote updates the existing document (enforced by the unique
// index on user+match).
const voteSchema = new mongoose.Schema(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Match",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    // The embedded player id (within a team's roster) being voted for.
    player: { type: mongoose.Schema.Types.ObjectId, required: true },
    playerName: { type: String, default: "" },
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
  },
  { timestamps: true }
);

voteSchema.index({ match: 1, user: 1 }, { unique: true });

export default mongoose.model("Vote", voteSchema);
