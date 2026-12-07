import AuditLog from "../models/AuditLog.js";

// Records an audit entry. Best-effort: logging failures must never break the
// request that triggered them, so errors are swallowed with a console warning.
export async function recordAudit({
  actor,
  action,
  resourceType = "",
  resourceId = null,
  tournament = null,
  meta = {},
}) {
  try {
    const entry = await AuditLog.create({
      actor: actor?._id || actor || null,
      actorName: actor?.name || "",
      action,
      resourceType,
      resourceId,
      tournament,
      meta,
    });
    return entry;
  } catch (err) {
    console.warn("audit log failed:", err.message);
    return null;
  }
}
