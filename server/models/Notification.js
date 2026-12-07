import mongoose from "mongoose";

// An in-app notification delivered to a single user. Tournament-wide events
// (goals, results, announcements, schedule changes) fan out into one of these
// per follower of the tournament.
const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    tournament: { type: mongoose.Schema.Types.ObjectId, ref: "Tournament" },
    match: { type: mongoose.Schema.Types.ObjectId, ref: "Match" },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

export default mongoose.model("Notification", notificationSchema);
