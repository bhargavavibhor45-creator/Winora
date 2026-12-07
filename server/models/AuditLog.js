import mongoose from "mongoose";

// A lightweight, append-only record of noteworthy actions (who did what, to
// which resource, when). Used for accountability on writes like score changes,
// status transitions, role changes, and deletions.
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    actorName: { type: String, default: "" },
    action: { type: String, required: true, index: true },
    // The kind of resource acted upon, e.g. "match", "tournament", "user".
    resourceType: { type: String, default: "", index: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId },
    // Optional tournament scope so logs can be filtered per tournament.
    tournament: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tournament",
      index: true,
    },
    // Free-form structured detail (old/new values, etc.).
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });

export default mongoose.model("AuditLog", auditLogSchema);
