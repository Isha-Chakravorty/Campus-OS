/**
 * Audit Service for SRM Campus OS
 * Standardizes recording of system activities: resource bookings, approvals, cancellations, and status updates.
 */

const prisma = require("../prismaClient");

async function recordAudit({ action, entity, entityId, actor, metadata = null }) {
  try {
    return await prisma.auditLog.create({
      data: {
        action,
        entity,
        entityId: entityId ? parseInt(entityId) : null,
        actorId: actor?.id ? parseInt(actor.id) : null,
        actorName: actor?.name || "System",
        actorRole: actor?.role || "SYSTEM",
        metadata: metadata ? (typeof metadata === "string" ? metadata : JSON.stringify(metadata)) : null,
      },
    });
  } catch (err) {
    console.error("Failed to write audit log:", err.message);
    return null;
  }
}

module.exports = {
  recordAudit,
};
