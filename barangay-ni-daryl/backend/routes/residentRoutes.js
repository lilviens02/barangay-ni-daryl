const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../db");
const { authenticateToken, authorizeRoles } = require("../middleware/auth");
const { sendEmail, emailShell } = require("../services/emailListener");
const { ROOT_DIR, REQUESTS_DIR } = require("../config/paths");
const { logAudit } = require("../utils/audit");

const router = express.Router();

if (!fs.existsSync(REQUESTS_DIR)) fs.mkdirSync(REQUESTS_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, REQUESTS_DIR),
    filename: (_req, file, cb) => {
      const safe = String(file.originalname || "upload")
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
        .replace(/\s+/g, "_");
      cb(null, `${Date.now()}-${safe}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ["image/jpeg", "image/png", "application/pdf"].includes(file.mimetype);
    cb(ok ? null : new Error("Invalid file type"), ok);
  }
});

function rel(filePath) {
  if (!filePath) return null;
  return path.relative(ROOT_DIR, filePath).replace(/\\/g, "/");
}

function cleanupFiles(files) {
  Object.values(files || {}).flat().forEach((f) => {
    if (f?.path) {
      try { fs.unlinkSync(f.path); } catch {}
    }
  });
}

router.get("/residents/me", authenticateToken, authorizeRoles(["resident"]), async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT ResidentID, Firstname, Middlename, Lastname, Address, DateOfBirth, Gender, ContactNo, Email, DateRegistered, AccountStatus, ValidIdPath
       FROM residents WHERE ResidentID = ? LIMIT 1`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: "Resident not found" });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

router.put("/residents/me", authenticateToken, authorizeRoles(["resident"]), async (req, res, next) => {
  try {
    const allowed = ["firstname", "middlename", "lastname", "address", "contactno", "gender", "dateofbirth"];
    const data = {};
    for (const [key, value] of Object.entries(req.body || {})) {
      const lower = String(key).toLowerCase();
      if (allowed.includes(lower)) data[lower] = value;
    }

    await db.query(
      `UPDATE residents
       SET Firstname = COALESCE(?, Firstname),
           Middlename = COALESCE(?, Middlename),
           Lastname = COALESCE(?, Lastname),
           Address = COALESCE(?, Address),
           ContactNo = COALESCE(?, ContactNo),
           Gender = COALESCE(?, Gender),
           DateOfBirth = COALESCE(?, DateOfBirth)
       WHERE ResidentID = ?`,
      [
        data.firstname || null,
        data.middlename || null,
        data.lastname || null,
        data.address || null,
        data.contactno || null,
        data.gender || null,
        data.dateofbirth || null,
        req.user.id
      ]
    );

    await logAudit({
      actorId: req.user.id,
      actorRole: "resident",
      action: "UPDATE_PROFILE",
      entityType: "resident",
      entityId: req.user.id,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    const [rows] = await db.query(
      `SELECT ResidentID, Firstname, Middlename, Lastname, Address, DateOfBirth, Gender, ContactNo, Email, DateRegistered, AccountStatus, ValidIdPath
       FROM residents WHERE ResidentID = ? LIMIT 1`,
      [req.user.id]
    );
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

router.get("/resident-requests/:id", authenticateToken, async (req, res, next) => {
  try {
    const requestedId = Number(req.params.id);
    const role = String(req.user.role || "").toLowerCase();
    if (role === "resident" && requestedId !== Number(req.user.id)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const [rows] = await db.query(
      `SELECT RequestID, ResidentID, DocumentType, Purpose, Status, DateSubmitted, ReferenceNo, ProcessedBy, DateProcessed,
              FilePath, IsOnBehalf, RequestedForName, AuthorizationLetterPath, OwnerValidIdPath
       FROM requests
       WHERE ResidentID = ?
       ORDER BY DateSubmitted DESC`,
      [requestedId]
    );

    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.post(
  "/requests",
  authenticateToken,
  authorizeRoles(["resident"]),
  upload.fields([
    { name: "validId", maxCount: 1 },
    { name: "authorizationLetter", maxCount: 1 },
    { name: "ownerValidId", maxCount: 1 }
  ]),
  async (req, res, next) => {
    let conn;
    try {
      const residentId = Number(req.user.id);
      const documentType = String(req.body.documentType || "").trim();
      const purpose = String(req.body.purpose || "").trim();
      const onBehalf = String(req.body.onBehalf || "").toLowerCase() === "true" || String(req.body.onBehalf || "") === "1";
      const requestedForName = String(req.body.requestedForName || "").trim();
      const validId = req.files?.validId?.[0];
      const authorizationLetter = req.files?.authorizationLetter?.[0];
      const ownerValidId = req.files?.ownerValidId?.[0];

      if (!documentType || !purpose) {
        cleanupFiles(req.files);
        return res.status(400).json({ message: "Document type and purpose are required" });
      }
      if (!validId) {
        cleanupFiles(req.files);
        return res.status(400).json({ message: "Valid ID is required" });
      }
      if (onBehalf && (!authorizationLetter || !ownerValidId || !requestedForName)) {
        cleanupFiles(req.files);
        return res.status(400).json({ message: "On-behalf requests require authorization letter, owner's ID, and name" });
      }

      conn = await db.getConnection();
      await conn.beginTransaction();

      const [residentRows] = await conn.query(
        `SELECT ResidentID, Firstname, Email
         FROM residents WHERE ResidentID = ? LIMIT 1`,
        [residentId]
      );
      const resident = residentRows[0];
      if (!resident) {
        await conn.rollback();
        cleanupFiles(req.files);
        return res.status(404).json({ message: "Resident not found" });
      }

      const [duplicate] = await conn.query(
        `SELECT RequestID FROM requests
         WHERE ResidentID = ?
           AND LOWER(TRIM(DocumentType)) = LOWER(TRIM(?))
           AND LOWER(TRIM(Purpose)) = LOWER(TRIM(?))
           AND Status = 'Pending'
         LIMIT 1`,
        [residentId, documentType, purpose]
      );
      if (duplicate.length > 0) {
        await conn.rollback();
        cleanupFiles(req.files);
        return res.status(409).json({ message: "Duplicate request detected" });
      }

      const filePath = rel(validId.path);
      const authPath = authorizationLetter ? rel(authorizationLetter.path) : null;
      const ownerPath = ownerValidId ? rel(ownerValidId.path) : null;

      const [insertResult] = await conn.query(
        `INSERT INTO requests
          (ResidentID, DocumentType, Purpose, Status, DateSubmitted, ReferenceNo, ProcessedBy, DateProcessed, FilePath, IsOnBehalf, RequestedForName, AuthorizationLetterPath, OwnerValidIdPath)
         VALUES (?, ?, ?, 'Pending', NOW(), ?, NULL, NULL, ?, ?, ?, ?, ?)`,
        [
          residentId,
          documentType,
          purpose,
          `TEMP-${Date.now()}`,
          filePath,
          onBehalf ? 1 : 0,
          onBehalf ? requestedForName : null,
          authPath,
          ownerPath
        ]
      );

      const requestId = insertResult.insertId;
      const referenceNo = `BRGY-${new Date().getFullYear()}-${String(requestId).padStart(4, "0")}`;
      await conn.query("UPDATE requests SET ReferenceNo = ? WHERE RequestID = ?", [referenceNo, requestId]);
      await conn.commit();

      await sendEmail({
        to: resident.Email,
        subject: "Barangay E-Docs - Request Submitted",
        html: emailShell({
          title: "Request Submitted",
          content: `
            <p>Hello <strong>${resident.Firstname}</strong>,</p>
            <p>Your request has been received.</p>
            <p><strong>Reference No:</strong> ${referenceNo}</p>
            <p><strong>Document:</strong> ${documentType}</p>
            <p><strong>Purpose:</strong> ${purpose}</p>
          `
        }),
        text: `Your request ${referenceNo} has been submitted.`,
        requestId,
        referenceNo
      }).catch(() => {});

      await logAudit({
        actorId: residentId,
        actorRole: "resident",
        action: "SUBMIT_REQUEST",
        entityType: "request",
        entityId: requestId,
        referenceNo,
        details: documentType,
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });

      res.status(201).json({ message: "Request submitted successfully", reference: referenceNo, requestId });
    } catch (error) {
      if (conn) {
        try { await conn.rollback(); } catch {}
      }
      cleanupFiles(req.files);
      next(error);
    } finally {
      if (conn) conn.release();
    }
  }
);

router.get("/resident/settings", authenticateToken, authorizeRoles(["resident"]), async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT EmailNotifications, SmsAlerts, DocumentReadyAlert, PublicProfile
       FROM resident_settings WHERE ResidentID = ? LIMIT 1`,
      [req.user.id]
    );
    if (rows[0]) return res.json(rows[0]);
    res.json({ EmailNotifications: 1, SmsAlerts: 0, DocumentReadyAlert: 1, PublicProfile: 0 });
  } catch (error) {
    next(error);
  }
});

router.put("/resident/settings", authenticateToken, authorizeRoles(["resident"]), async (req, res, next) => {
  try {
    const emailNotifications = req.body.emailNotifications ? 1 : 0;
    const smsAlerts = req.body.smsAlerts ? 1 : 0;
    const documentReadyAlert = req.body.documentReadyAlert ? 1 : 0;
    const publicProfile = req.body.publicProfile ? 1 : 0;

    await db.query(
      `INSERT INTO resident_settings (ResidentID, EmailNotifications, SmsAlerts, DocumentReadyAlert, PublicProfile, UpdatedAt)
       VALUES (?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         EmailNotifications = VALUES(EmailNotifications),
         SmsAlerts = VALUES(SmsAlerts),
         DocumentReadyAlert = VALUES(DocumentReadyAlert),
         PublicProfile = VALUES(PublicProfile),
         UpdatedAt = NOW()`,
      [req.user.id, emailNotifications, smsAlerts, documentReadyAlert, publicProfile]
    );
    res.json({ message: "Settings saved" });
  } catch (error) {
    next(error);
  }
});

router.get("/resident/export-data", authenticateToken, authorizeRoles(["resident"]), async (req, res, next) => {
  try {
    const [profileRows] = await db.query(
      `SELECT ResidentID, Firstname, Middlename, Lastname, Address, DateOfBirth, Gender, ContactNo, Email, DateRegistered, AccountStatus
       FROM residents WHERE ResidentID = ? LIMIT 1`,
      [req.user.id]
    );
    const [requestRows] = await db.query(
      `SELECT RequestID, DocumentType, Purpose, Status, DateSubmitted, ReferenceNo
       FROM requests WHERE ResidentID = ? ORDER BY DateSubmitted DESC`,
      [req.user.id]
    );
    res.json({
      profile: profileRows[0] || null,
      requests: requestRows,
      exportedAt: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/resident/delete-account", authenticateToken, authorizeRoles(["resident"]), async (req, res, next) => {
  try {
    await db.query("DELETE FROM residents WHERE ResidentID = ?", [req.user.id]);
    await logAudit({
      actorId: req.user.id,
      actorRole: "resident",
      action: "DELETE_ACCOUNT",
      entityType: "resident",
      entityId: req.user.id,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.json({ message: "Account deleted" });
  } catch (error) {
    next(error);
  }
});

router.post("/feedback", authenticateToken, authorizeRoles(["resident"]), async (req, res, next) => {
  try {
    const rating = Number(req.body.rating || 0);
    const comment = String(req.body.comment || "").trim();
    const anonymous = req.body.anonymous ? 1 : 0;

    await db.query(
      `INSERT INTO feedbacks (ResidentID, Name, Email, Rating, Comment, Anonymous, CreatedAt)
       VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [
        req.user.id,
        req.body.name || null,
        req.body.email || null,
        rating,
        comment,
        anonymous
      ]
    );

    await logAudit({
      actorId: req.user.id,
      actorRole: "resident",
      action: "SUBMIT_FEEDBACK",
      entityType: "feedback",
      details: `Rating: ${rating}`,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.status(201).json({ message: "Feedback submitted" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
