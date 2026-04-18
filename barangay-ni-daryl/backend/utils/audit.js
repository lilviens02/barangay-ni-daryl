const db = require("../db");

async function logAudit({
  actorId = null,
  actorRole = null,
  action,
  entityType = null,
  entityId = null,
  referenceNo = null,
  details = null,
  ipAddress = null,
  userAgent = null
}) {
  try {
    await db.query(
      `INSERT INTO audit_logs
        (ActorID, ActorRole, ActionType, EntityType, EntityID, ReferenceNo, Details, IPAddress, UserAgent, CreatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [actorId, actorRole, action, entityType, entityId, referenceNo, details, ipAddress, userAgent]
    );
  } catch (error) {
    // ignore if table is not created yet
  }
}

module.exports = { logAudit };
