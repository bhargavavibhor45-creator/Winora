import mongoose from "mongoose";

// Links a user to a tournament they follow. Following subscribes the user to
// that tournament's in-app notifications (goals, results, announcements, etc.).
const tournamentFollowSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tournament: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tournament",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

// A user can follow a tournament at most once.
tournamentFollowSchema.index({ user: 1, tournament: 1 }, { unique: true });

export default mongoose.model("TournamentFollow", tournamentFollowSchema);
