const express = require("express");
const db = require("../db");
const { authenticateToken, authorizeRoles } = require("../middleware/auth");
const { logAudit } = require("../utils/audit");

const router = express.Router();

async function canAccessRequest(requestId, user) {
  const [rows] = await db.query(
    `SELECT r.RequestID, r.ResidentID, r.ReferenceNo, r.DocumentType, r.Status,
            res.Firstname, res.Middlename, res.Lastname, res.Email
     FROM requests r
     INNER JOIN residents res ON res.ResidentID = r.ResidentID
     WHERE r.RequestID = ? LIMIT 1`,
    [requestId]
  );
  const request = rows[0];
  if (!request) return { request: null, allowed: false };
  const role = String(user.role || "").toLowerCase();
  const isAllowed = role !== "resident" || Number(request.ResidentID) === Number(user.id);
  return { request, allowed: isAllowed };
}

router.get("/messages/conversations", authenticateToken, authorizeRoles(["resident", "staff", "superadmin"]), async (req, res, next) => {
  try {
    const role = String(req.user.role || "").toLowerCase();
    const params = [];

    let where = "";
    if (role === "resident") {
      where = "WHERE r.ResidentID = ?";
      params.push(req.user.id);
    }

    const [rows] = await db.query(
      `SELECT r.RequestID, r.ReferenceNo, r.DocumentType, r.Status, r.DateSubmitted, r.ResidentID,
              CONCAT(res.Firstname, ' ', COALESCE(res.Middlename,''), ' ', res.Lastname) AS ResidentName,
              (SELECT COUNT(*) FROM messages m2 WHERE m2.RequestID = r.RequestID AND m2.IsRead = 0 AND m2.SenderRole <> ?) AS unreadCount,
              (SELECT MAX(Timestamp) FROM messages m3 WHERE m3.RequestID = r.RequestID) AS lastMessage
       FROM requests r
       INNER JOIN residents res ON res.ResidentID = r.ResidentID
       ${where}
       ORDER BY COALESCE(lastMessage, r.DateSubmitted) DESC
       LIMIT 200`,
      [role, ...params]
    );

    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.get("/messages/:id", authenticateToken, authorizeRoles(["resident", "staff", "superadmin"]), async (req, res, next) => {
  try {
    const requestId = Number(req.params.id);
    if (!requestId) return res.status(400).json({ message: "Invalid request ID" });

    const { request, allowed } = await canAccessRequest(requestId, req.user);
    if (!request) return res.status(404).json({ message: "Request not found" });
    if (!allowed) return res.status(403).json({ message: "Access denied" });

    const [messages] = await db.query(
      `SELECT MessageID, RequestID, Sender, SenderRole, SenderEmail, Body, Timestamp, IsRead, ReadAt
       FROM messages
       WHERE RequestID = ?
       ORDER BY Timestamp ASC`,
      [requestId]
    );

    const [emailLogs] = await db.query(
      `SELECT EmailLogID, RequestID, ReferenceNo, RecipientEmail, Subject, Direction, Status, CreatedAt
       FROM email_audit_logs
       WHERE RequestID = ?
       ORDER BY CreatedAt ASC`,
      [requestId]
    );

    res.json({
      request,
      messages,
      emailLogs: emailLogs.map(({ EmailLogID, Subject, Direction, Status, CreatedAt }) => ({ EmailLogID, Subject, Direction, Status, CreatedAt }))
    });
  } catch (error) {
    next(error);
  }
});

router.post("/messages/send", authenticateToken, authorizeRoles(["resident", "staff", "superadmin"]), async (req, res, next) => {
  try {
    const requestId = Number(req.body.requestId);
    const content = String(req.body.content || "").trim();
    if (!requestId || !content) return res.status(400).json({ message: "Request ID and message content are required" });

    const { request, allowed } = await canAccessRequest(requestId, req.user);
    if (!request) return res.status(404).json({ message: "Request not found" });
    if (!allowed) return res.status(403).json({ message: "Access denied" });

    const role = String(req.user.role || "").toLowerCase();
    const sender = role === "resident"
      ? `${request.Firstname} ${request.Middlename || ""} ${request.Lastname}`.replace(/\s+/g, " ").trim()
      : role === "superadmin"
        ? "Super Admin"
        : "Barangay Staff";

    await db.query(
      `INSERT INTO messages (RequestID, Sender, SenderRole, SenderEmail, Body, Timestamp, IsRead)
       VALUES (?, ?, ?, ?, ?, NOW(), 0)`,
      [requestId, sender, role === "resident" ? "resident" : "staff", req.user.email || null, content]
    );

    await logAudit({
      actorId: req.user.id,
      actorRole: role,
      action: "SEND_MESSAGE",
      entityType: "message",
      entityId: requestId,
      referenceNo: request.ReferenceNo,
      details: content.slice(0, 120),
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.status(201).json({ message: "Message sent" });
  } catch (error) {
    next(error);
  }
});

router.put("/messages/:id/read", authenticateToken, authorizeRoles(["resident", "staff", "superadmin"]), async (req, res, next) => {
  try {
    const requestId = Number(req.params.id);
    if (!requestId) return res.status(400).json({ message: "Invalid request ID" });

    const role = String(req.user.role || "").toLowerCase();
    await db.query(
      `UPDATE messages
       SET IsRead = 1, ReadAt = NOW()
       WHERE RequestID = ? AND SenderRole <> ?`,
      [requestId, role]
    );
    res.json({ message: "Marked as read" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
