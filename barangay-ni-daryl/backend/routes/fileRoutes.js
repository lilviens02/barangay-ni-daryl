const express = require("express");
const path = require("path");
const fs = require("fs");
const db = require("../db");
const { authenticateToken, authorizeRoles } = require("../middleware/auth");
const { ROOT_DIR } = require("../config/paths");
const { logAudit } = require("../utils/audit");

const router = express.Router();

function resolveSafePath(relativePath) {
  const absolutePath = path.resolve(ROOT_DIR, relativePath || "");
  if (!absolutePath.startsWith(ROOT_DIR)) return null;
  return absolutePath;
}

function sendDownload(res, relativePath, downloadName) {
  const absolutePath = resolveSafePath(relativePath);
  if (!absolutePath) {
    return res.status(403).json({ message: "Access denied" });
  }
  if (!fs.existsSync(absolutePath)) {
    return res.status(404).json({ message: "File not found" });
  }
  return res.download(absolutePath, downloadName || path.basename(absolutePath));
}

async function logFileAccess(req, entityType, entityId, referenceNo, details) {
  try {
    await logAudit({
      actorId: req.user?.id ?? null,
      actorRole: String(req.user?.role || "").toLowerCase() || null,
      action: "VIEW_FILE",
      entityType,
      entityId: entityId != null ? String(entityId) : null,
      referenceNo: referenceNo || null,
      details: details || null,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
  } catch {}
}

router.get(
  "/staff/requests/:id/file",
  authenticateToken,
  authorizeRoles(["staff", "superadmin"]),
  async (req, res, next) => {
    try {
      const requestId = Number(req.params.id);
      if (!requestId) return res.status(400).json({ message: "Invalid request ID" });

      const [rows] = await db.query(
        "SELECT FilePath, ReferenceNo FROM requests WHERE RequestID = ? LIMIT 1",
        [requestId]
      );

      const row = rows[0];
      const filePath = row?.FilePath;
      if (!filePath) return res.status(404).json({ message: "File not found" });

      await logFileAccess(req, "request", requestId, row.ReferenceNo, "Viewed request file");
      return sendDownload(res, filePath);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/staff/requests/:id/authorization-letter",
  authenticateToken,
  authorizeRoles(["staff", "superadmin"]),
  async (req, res, next) => {
    try {
      const requestId = Number(req.params.id);
      if (!requestId) return res.status(400).json({ message: "Invalid request ID" });

      const [rows] = await db.query(
        "SELECT AuthorizationLetterPath, ReferenceNo FROM requests WHERE RequestID = ? LIMIT 1",
        [requestId]
      );

      const row = rows[0];
      const filePath = row?.AuthorizationLetterPath;
      if (!filePath) return res.status(404).json({ message: "File not found" });

      await logFileAccess(req, "request", requestId, row.ReferenceNo, "Viewed authorization letter");
      return sendDownload(res, filePath);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/staff/requests/:id/owner-id",
  authenticateToken,
  authorizeRoles(["staff", "superadmin"]),
  async (req, res, next) => {
    try {
      const requestId = Number(req.params.id);
      if (!requestId) return res.status(400).json({ message: "Invalid request ID" });

      const [rows] = await db.query(
        "SELECT OwnerValidIdPath, ReferenceNo FROM requests WHERE RequestID = ? LIMIT 1",
        [requestId]
      );

      const row = rows[0];
      const filePath = row?.OwnerValidIdPath;
      if (!filePath) return res.status(404).json({ message: "File not found" });

      await logFileAccess(req, "request", requestId, row.ReferenceNo, "Viewed owner valid ID");
      return sendDownload(res, filePath);
    } catch (error) {
      next(error);
    }
  }
);

async function certificateHandler(req, res, next) {
  try {
    const raw = String(req.params.referenceNo || "").trim().toUpperCase();
    if (!raw) {
      return res.status(400).json({ message: "Reference number is required" });
    }

    let rows = [];

    if (/^\d+$/.test(raw)) {
      [rows] = await db.query(
        `SELECT c.FilePath, c.ReferenceNo, c.RequestID, r.Status
         FROM certificates c
         INNER JOIN requests r ON r.RequestID = c.RequestID
         WHERE c.RequestID = ? LIMIT 1`,
        [Number(raw)]
      );
    }

    if (!rows[0]) {
      [rows] = await db.query(
        `SELECT c.FilePath, c.ReferenceNo, c.RequestID, r.Status
         FROM certificates c
         INNER JOIN requests r ON r.RequestID = c.RequestID
         WHERE c.ReferenceNo = ? LIMIT 1`,
        [raw]
      );
    }

    const cert = rows[0];
    if (!cert) {
      return res.status(404).json({ message: "Certificate not found" });
    }

    const status = String(cert.Status || "").trim().toLowerCase();
    if (!["approved", "released"].includes(status)) {
      return res.status(403).json({ message: "Certificate is not available yet" });
    }

    const absolutePath = resolveSafePath(cert.FilePath);
    if (!absolutePath) {
      return res.status(403).json({ message: "Access denied" });
    }

    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ message: "Certificate file missing" });
    }

    await logFileAccess(
      req,
      "certificate",
      cert.RequestID,
      cert.ReferenceNo,
      "Viewed certificate"
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="Certificate-${cert.ReferenceNo || raw}.pdf"`
    );

    const stream = fs.createReadStream(absolutePath);
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

router.get(
  "/certificates/:referenceNo",
  authenticateToken,
  authorizeRoles(["staff", "superadmin"]),
  certificateHandler
);

router.get(
  "/staff/certificates/:referenceNo",
  authenticateToken,
  authorizeRoles(["staff", "superadmin"]),
  certificateHandler
);

router.get(
  "/certificate/:referenceNo",
  authenticateToken,
  authorizeRoles(["staff", "superadmin"]),
  certificateHandler
);

module.exports = router;