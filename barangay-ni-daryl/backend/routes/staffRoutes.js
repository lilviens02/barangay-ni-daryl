const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const db = require("../db");
const { authenticateToken, authorizeRoles } = require("../middleware/auth");
const { sendEmail, emailShell } = require("../services/emailListener");
const { generateCertificatePdf, createCertificateRecord } = require("../services/certificateService");
const { ROOT_DIR } = require("../config/paths");
const { logAudit } = require("../utils/audit");

const router = express.Router();

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function listChangedKeys(before = {}, after = {}) {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  return [...keys].filter((key) => String(before?.[key] ?? "") !== String(after?.[key] ?? ""));
}

async function getStaffProfile(staffId) {
  const [rows] = await db.query(
    `SELECT s.StaffID, s.FullName, s.Email, s.DateOfBirth, s.Gender, s.AccountStatus, s.MustChangePassword, s.RoleName,
            r.RoleName AS RoleLabel
     FROM barangay_staff s
     LEFT JOIN roles r ON r.RoleID = s.RoleID
     WHERE s.StaffID = ? LIMIT 1`,
    [staffId]
  );
  return rows[0] || null;
}

router.get("/requests", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "").trim();
    const dateFrom = String(req.query.dateFrom || "").trim();
    const dateTo = String(req.query.dateTo || "").trim();
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const offset = (page - 1) * limit;

    const params = [];
    const where = [];

    if (status) {
      where.push("r.Status = ?");
      params.push(status);
    }

    if (dateFrom) {
      where.push("r.DateSubmitted >= ?");
      params.push(`${dateFrom} 00:00:00`);
    }

    if (dateTo) {
      where.push("r.DateSubmitted <= ?");
      params.push(`${dateTo} 23:59:59`);
    }

    if (search) {
      const like = `%${search}%`;
      where.push(`(
        r.ReferenceNo LIKE ? OR r.DocumentType LIKE ? OR r.Purpose LIKE ? OR
        CONCAT(res.Firstname, ' ', COALESCE(res.Middlename, ''), ' ', res.Lastname) LIKE ? OR
        res.Email LIKE ?
      )`);
      params.push(like, like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [countRows] = await db.query(
      `SELECT COUNT(*) AS total
       FROM requests r
       INNER JOIN residents res ON res.ResidentID = r.ResidentID
       ${whereSql}`,
      params
    );

    const total = Number(countRows[0]?.total || 0);

    const [rows] = await db.query(
      `SELECT r.RequestID, r.ResidentID, r.DocumentType, r.Purpose, r.Status, r.DateSubmitted, r.ReferenceNo,
              r.ProcessedBy, r.DateProcessed, r.FilePath, r.IsOnBehalf, r.RequestedForName,
              r.AuthorizationLetterPath, r.OwnerValidIdPath,
              res.Firstname, res.Middlename, res.Lastname, res.Email, res.Address, res.ContactNo, res.Gender, res.DateOfBirth
       FROM requests r
       INNER JOIN residents res ON res.ResidentID = r.ResidentID
       ${whereSql}
       ORDER BY r.DateSubmitted DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data: rows
    });
  } catch (error) {
    next(error);
  }
});

router.get("/requests/:id", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (req, res, next) => {
  try {
    const requestId = Number(req.params.id);
    if (!requestId) return res.status(400).json({ message: "Invalid request ID" });

    const [rows] = await db.query(
      `SELECT r.RequestID, r.ResidentID, r.DocumentType, r.Purpose, r.Status, r.DateSubmitted, r.ReferenceNo,
              r.ProcessedBy, r.DateProcessed, r.FilePath, r.IsOnBehalf, r.RequestedForName,
              r.AuthorizationLetterPath, r.OwnerValidIdPath,
              res.Firstname, res.Middlename, res.Lastname, res.Email, res.ContactNo, res.Address, res.Gender, res.DateOfBirth
       FROM requests r
       INNER JOIN residents res ON res.ResidentID = r.ResidentID
       WHERE r.RequestID = ? LIMIT 1`,
      [requestId]
    );

    if (!rows[0]) return res.status(404).json({ message: "Request not found" });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

router.put("/requests/:id/approve", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (req, res, next) => {
  let conn;
  let generatedFilePath = null;

  try {
    const requestId = Number(req.params.id);
    const staffId = Number(req.user.id);

    if (!requestId) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    conn = await db.getConnection();
    await conn.beginTransaction();

    const [requestRows] = await conn.query(
      `SELECT r.*, res.Firstname, res.Middlename, res.Lastname, res.Address, res.Email, res.ContactNo, res.Gender, res.DateOfBirth
       FROM requests r
       INNER JOIN residents res ON res.ResidentID = r.ResidentID
       WHERE r.RequestID = ? LIMIT 1`,
      [requestId]
    );

    const request = requestRows[0];
    if (!request) {
      await conn.rollback();
      return res.status(404).json({ message: "Request not found" });
    }

    if (String(request.Status) !== "Pending") {
      await conn.rollback();
      return res.status(400).json({ message: "Only pending requests can be approved" });
    }

    const staff = await getStaffProfile(staffId);
    if (!staff) {
      await conn.rollback();
      return res.status(404).json({ message: "Staff not found" });
    }

    const referenceNo = String(request.ReferenceNo || "").trim().toUpperCase();
    if (!referenceNo) {
      await conn.rollback();
      return res.status(500).json({ message: "Missing reference number" });
    }

    await conn.query(
      `UPDATE requests
       SET Status = 'Approved',
           ProcessedBy = ?,
           DateProcessed = NOW()
       WHERE RequestID = ?`,
      [staffId, requestId]
    );

    await conn.query(
      `INSERT INTO request_logs (RequestID, StaffID, Status, ActionType, Remarks, ActionDate, IPAddress, UserAgent)
       VALUES (?, ?, 'Approved', 'Approve', ?, NOW(), ?, ?)`,
      [requestId, staffId, `Approved by ${staff.FullName}`, req.ip, req.get("user-agent")]
    );

    generatedFilePath = await generateCertificatePdf({
      referenceNo,
      request,
      resident: request,
      staff,
      certName: `Certificate of ${request.DocumentType}`,
      dateProcessed: new Date()
    });

    await createCertificateRecord({
      conn,
      requestId,
      referenceNo,
      certName: `Certificate of ${request.DocumentType}`,
      description: request.Purpose,
      staffId,
      filePath: generatedFilePath
    });

    await conn.commit();

    await sendEmail({
      to: request.Email,
      subject: "Barangay E-Docs - Request Approved",
      html: emailShell({
        title: "Request Approved",
        content: `
          <p>Hello <strong>${escapeHtml(request.Firstname)}</strong>,</p>
          <p>Your request <strong>${escapeHtml(referenceNo)}</strong> has been approved.</p>
          <p>You may now print your certificate.</p>
        `
      }),
      text: `Hello ${request.Firstname}, your request ${referenceNo} has been approved.`,
      requestId,
      referenceNo
    }).catch(() => {});

    await logAudit({
      actorId: staffId,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "APPROVE_REQUEST",
      entityType: "request",
      entityId: requestId,
      referenceNo,
      details: request.DocumentType,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.json({ message: "Request approved and certificate generated", referenceNo });
  } catch (error) {
    if (conn) {
      try { await conn.rollback(); } catch {}
    }

    if (generatedFilePath) {
      const absolute = path.resolve(ROOT_DIR, generatedFilePath);
      if (fs.existsSync(absolute)) {
        try { fs.unlinkSync(absolute); } catch {}
      }
    }

    next(error);
  } finally {
    if (conn) conn.release();
  }
});

router.put("/requests/:id/reject", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (req, res, next) => {
  let conn;

  try {
    const requestId = Number(req.params.id);
    const staffId = Number(req.user.id);

    if (!requestId) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    conn = await db.getConnection();
    await conn.beginTransaction();

    const [requestRows] = await conn.query(
      `SELECT r.*, res.Firstname, res.Email
       FROM requests r
       INNER JOIN residents res ON res.ResidentID = r.ResidentID
       WHERE r.RequestID = ? LIMIT 1`,
      [requestId]
    );

    const request = requestRows[0];
    if (!request) {
      await conn.rollback();
      return res.status(404).json({ message: "Request not found" });
    }

    if (String(request.Status) !== "Pending") {
      await conn.rollback();
      return res.status(400).json({ message: "Only pending requests can be rejected" });
    }

    await conn.query(
      `UPDATE requests
       SET Status = 'Rejected',
           ProcessedBy = ?,
           DateProcessed = NOW()
       WHERE RequestID = ?`,
      [staffId, requestId]
    );

    await conn.query(
      `INSERT INTO request_logs (RequestID, StaffID, Status, ActionType, Remarks, ActionDate, IPAddress, UserAgent)
       VALUES (?, ?, 'Rejected', 'Reject', ?, NOW(), ?, ?)`,
      [requestId, staffId, "Rejected by staff", req.ip, req.get("user-agent")]
    );

    await conn.commit();

    await sendEmail({
      to: request.Email,
      subject: "Barangay E-Docs - Request Rejected",
      html: emailShell({
        title: "Request Rejected",
        content: `
          <p>Hello <strong>${escapeHtml(request.Firstname)}</strong>,</p>
          <p>Your request has been rejected. Please contact the barangay office for details.</p>
        `
      }),
      text: `Hello ${request.Firstname}, your request has been rejected.`,
      requestId,
      referenceNo: request.ReferenceNo
    }).catch(() => {});

    await logAudit({
      actorId: staffId,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "REJECT_REQUEST",
      entityType: "request",
      entityId: requestId,
      referenceNo: request.ReferenceNo,
      details: request.DocumentType,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.json({ message: "Request rejected" });
  } catch (error) {
    if (conn) {
      try { await conn.rollback(); } catch {}
    }
    next(error);
  } finally {
    if (conn) conn.release();
  }
});

router.get("/pending-residents", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (_req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT ResidentID, Firstname, Middlename, Lastname, Address, DateRegistered, Email, ContactNo, Gender, DateOfBirth, AccountStatus
       FROM residents
       WHERE AccountStatus = 'Pending'
       ORDER BY DateRegistered DESC
       LIMIT 100`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.put("/residents/:id/:action", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (req, res, next) => {
  try {
    const residentId = Number(req.params.id);
    const action = String(req.params.action || "").toLowerCase();
    const staffId = Number(req.user.id);

    if (!residentId) return res.status(400).json({ message: "Invalid resident ID" });
    if (!["approve", "reject"].includes(action)) return res.status(400).json({ message: "Invalid action" });

    const [rows] = await db.query(
      `SELECT ResidentID, Firstname, Email, AccountStatus
       FROM residents
       WHERE ResidentID = ? LIMIT 1`,
      [residentId]
    );

    const resident = rows[0];
    if (!resident) return res.status(404).json({ message: "Resident not found" });
    if (resident.AccountStatus !== "Pending") {
      return res.status(400).json({ message: "Resident account is already processed" });
    }

    if (action === "approve") {
      await db.query(
        `UPDATE residents
         SET AccountStatus = 'Approved', ApprovedBy = ?, ApprovedAt = NOW()
         WHERE ResidentID = ?`,
        [staffId, residentId]
      );

      await sendEmail({
        to: resident.Email,
        subject: "Barangay E-Docs - Account Approved",
        html: emailShell({
          title: "Account Approved",
          content: `<p>Hello <strong>${escapeHtml(resident.Firstname)}</strong>, your account has been approved.</p>`
        }),
        text: `Hello ${resident.Firstname}, your account has been approved.`
      }).catch(() => {});

      await logAudit({
        actorId: staffId,
        actorRole: String(req.user.role || "").toLowerCase(),
        action: "APPROVE_RESIDENT",
        entityType: "resident",
        entityId: residentId,
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });

      return res.json({ message: "Resident approved" });
    }

    await db.query(
      `UPDATE residents
       SET AccountStatus = 'Rejected', ApprovedBy = ?, ApprovedAt = NOW()
       WHERE ResidentID = ?`,
      [staffId, residentId]
    );

    await sendEmail({
      to: resident.Email,
      subject: "Barangay E-Docs - Account Rejected",
      html: emailShell({
        title: "Account Rejected",
        content: `<p>Hello <strong>${escapeHtml(resident.Firstname)}</strong>, your registration was not approved.</p>`
      }),
      text: `Hello ${resident.Firstname}, your account has been rejected.`
    }).catch(() => {});

    await logAudit({
      actorId: staffId,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "REJECT_RESIDENT",
      entityType: "resident",
      entityId: residentId,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.json({ message: "Resident rejected" });
  } catch (error) {
    next(error);
  }
});

router.get("/users", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim();
    const role = String(req.query.role || "").trim().toLowerCase();
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const offset = (page - 1) * limit;

    const data = [];

    if (!role || role === "resident") {
      const residentParams = [];
      let residentWhere = "";

      if (search) {
        const like = `%${search}%`;
        residentWhere = "WHERE (Firstname LIKE ? OR Middlename LIKE ? OR Lastname LIKE ? OR Email LIKE ? OR Address LIKE ? OR ContactNo LIKE ?)";
        residentParams.push(like, like, like, like, like, like);
      }

      const [residentRows] = await db.query(
        `SELECT ResidentID AS id, Firstname, Middlename, Lastname, Address, ContactNo, Email,
                DateRegistered AS CreatedAt, AccountStatus AS Status, 'resident' AS role
         FROM residents
         ${residentWhere}
         ORDER BY DateRegistered DESC`,
        residentParams
      );

      data.push(...residentRows);
    }

    if (!role || role === "staff" || role === "superadmin") {
      const staffParams = [];
      let staffWhere = "";

      if (search) {
        const like = `%${search}%`;
        staffWhere = "WHERE (FullName LIKE ? OR Email LIKE ?)";
        staffParams.push(like, like);
      }

      const [staffRows] = await db.query(
        `SELECT StaffID AS id, FullName, Email, DateOfBirth, Gender, CreatedAt, AccountStatus AS Status, RoleName AS role
         FROM barangay_staff
         ${staffWhere}
         ORDER BY CreatedAt DESC`,
        staffParams
      );

      data.push(...staffRows);
    }

    data.sort((a, b) => new Date(b.CreatedAt || 0) - new Date(a.CreatedAt || 0));

    const total = data.length;
    const paged = data.slice(offset, offset + limit);

    res.json({
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data: paged
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/users/:id", authenticateToken, authorizeRoles(["superadmin"]), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const role = String(req.query.role || "").toLowerCase();

    if (!id) return res.status(400).json({ message: "Invalid user ID" });

    if (req.user.id === id) {
      return res.status(400).json({ message: "You cannot delete your own account" });
    }

    let entityType = null;
    let entityName = null;
    let entityEmail = null;

    if (role === "resident") {
      const [existing] = await db.query(
        `SELECT ResidentID, CONCAT(Firstname, ' ', Middlename, ' ', Lastname) AS FullName, Email
         FROM residents WHERE ResidentID = ? LIMIT 1`,
        [id]
      );
      entityType = "resident";
      entityName = existing[0]?.FullName || null;
      entityEmail = existing[0]?.Email || null;

      await db.query("DELETE FROM residents WHERE ResidentID = ?", [id]);

      await logAudit({
        actorId: req.user.id,
        actorRole: String(req.user.role || "").toLowerCase(),
        action: "DELETE_USER",
        entityType,
        entityId: id,
        details: `Deleted resident${entityName ? `: ${entityName}` : ""}${entityEmail ? ` <${entityEmail}>` : ""}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });

      return res.json({ message: "Resident deleted" });
    }

    if (role === "staff") {
      const [existing] = await db.query(
        `SELECT StaffID, FullName, Email FROM barangay_staff WHERE StaffID = ? LIMIT 1`,
        [id]
      );
      entityType = "staff";
      entityName = existing[0]?.FullName || null;
      entityEmail = existing[0]?.Email || null;

      await db.query("DELETE FROM barangay_staff WHERE StaffID = ?", [id]);

      await logAudit({
        actorId: req.user.id,
        actorRole: String(req.user.role || "").toLowerCase(),
        action: "DELETE_USER",
        entityType,
        entityId: id,
        details: `Deleted staff${entityName ? `: ${entityName}` : ""}${entityEmail ? ` <${entityEmail}>` : ""}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });

      return res.json({ message: "Staff deleted" });
    }

    const [residentExisting] = await db.query(
      `SELECT ResidentID, CONCAT(Firstname, ' ', Middlename, ' ', Lastname) AS FullName, Email
       FROM residents WHERE ResidentID = ? LIMIT 1`,
      [id]
    );
    if (residentExisting[0]) {
      entityType = "resident";
      entityName = residentExisting[0]?.FullName || null;
      entityEmail = residentExisting[0]?.Email || null;
      await db.query("DELETE FROM residents WHERE ResidentID = ?", [id]);

      await logAudit({
        actorId: req.user.id,
        actorRole: String(req.user.role || "").toLowerCase(),
        action: "DELETE_USER",
        entityType,
        entityId: id,
        details: `Deleted resident${entityName ? `: ${entityName}` : ""}${entityEmail ? ` <${entityEmail}>` : ""}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });

      return res.json({ message: "Resident deleted" });
    }

    const [staffExisting] = await db.query(
      `SELECT StaffID, FullName, Email FROM barangay_staff WHERE StaffID = ? LIMIT 1`,
      [id]
    );
    if (staffExisting[0]) {
      entityType = "staff";
      entityName = staffExisting[0]?.FullName || null;
      entityEmail = staffExisting[0]?.Email || null;
      await db.query("DELETE FROM barangay_staff WHERE StaffID = ?", [id]);

      await logAudit({
        actorId: req.user.id,
        actorRole: String(req.user.role || "").toLowerCase(),
        action: "DELETE_USER",
        entityType,
        entityId: id,
        details: `Deleted staff${entityName ? `: ${entityName}` : ""}${entityEmail ? ` <${entityEmail}>` : ""}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      });

      return res.json({ message: "Staff deleted" });
    }

    res.status(404).json({ message: "User not found" });
  } catch (error) {
    next(error);
  }
});

router.get("/analytics", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (req, res, next) => {
  try {
    const timeframe = String(req.query.timeframe || "monthly").toLowerCase();
    let groupExpr = "DATE(DateSubmitted)";
    if (timeframe === "weekly") groupExpr = "YEARWEEK(DateSubmitted, 1)";
    if (timeframe === "monthly") groupExpr = "DATE_FORMAT(DateSubmitted, '%Y-%m')";

    const [trendRows] = await db.query(
      `SELECT ${groupExpr} AS bucket, COUNT(*) AS count
       FROM requests
       GROUP BY bucket
       ORDER BY bucket DESC
       LIMIT 12`
    );

    const [genderRows] = await db.query(
      `SELECT COALESCE(Gender, 'Other') AS gender, COUNT(*) AS count
       FROM residents
       GROUP BY COALESCE(Gender, 'Other')`
    );

    const [ageRows] = await db.query(
      `SELECT
        CASE
          WHEN TIMESTAMPDIFF(YEAR, DateOfBirth, CURDATE()) < 26 THEN 'Youth'
          WHEN TIMESTAMPDIFF(YEAR, DateOfBirth, CURDATE()) BETWEEN 26 AND 50 THEN 'Adult'
          ELSE 'Senior'
        END AS age_group,
        COUNT(*) AS count
       FROM residents
       GROUP BY age_group`
    );

    const [statsRows] = await db.query(
      `SELECT
        (SELECT COUNT(*) FROM requests) AS total,
        (SELECT COUNT(*) FROM requests WHERE Status = 'Pending') AS pending,
        (SELECT COUNT(*) FROM requests WHERE Status = 'Approved') AS approved,
        (SELECT COUNT(*) FROM requests WHERE Status = 'Rejected') AS rejected`
    );

    res.json({
      trends: trendRows.map((row) => ({ date: row.bucket, count: Number(row.count) })),
      gender: {
        male: Number(genderRows.find((r) => String(r.gender).toLowerCase() === "male")?.count || 0),
        female: Number(genderRows.find((r) => String(r.gender).toLowerCase() === "female")?.count || 0),
        other: Number(genderRows.find((r) => String(r.gender).toLowerCase() === "other")?.count || 0)
      },
      ageGroups: {
        youth: Number(ageRows.find((r) => String(r.age_group).toLowerCase() === "youth")?.count || 0),
        adult: Number(ageRows.find((r) => String(r.age_group).toLowerCase() === "adult")?.count || 0),
        senior: Number(ageRows.find((r) => String(r.age_group).toLowerCase() === "senior")?.count || 0)
      },
      stats: statsRows[0] || { total: 0, pending: 0, approved: 0, rejected: 0 }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/history", authenticateToken, authorizeRoles(["staff", "superadmin"]), async (req, res, next) => {
  try {
    const [requestLogs] = await db.query(
      `SELECT ActionDate AS timestamp, StaffID AS userId, ActionType AS action, RequestID AS referenceNo, Status AS status, Remarks AS details
       FROM request_logs
       ORDER BY ActionDate DESC
       LIMIT 200`
    );

    const [emailLogs] = await db.query(
      `SELECT CreatedAt AS timestamp, RecipientEmail AS userId, Direction AS action, ReferenceNo AS referenceNo, Status AS status, Subject AS details
       FROM email_audit_logs
       ORDER BY CreatedAt DESC
       LIMIT 200`
    );

    const [auditLogs] = await db.query(
      `SELECT CreatedAt AS timestamp, ActorID AS userId, ActionType AS action, ReferenceNo AS referenceNo, NULL AS status, Details AS details
       FROM audit_logs
       ORDER BY CreatedAt DESC
       LIMIT 200`
    ).catch(() => [[]]);

    const combined = [...requestLogs, ...emailLogs, ...auditLogs]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 300);

    res.json(combined);
  } catch (error) {
    next(error);
  }
});

router.get("/announcements", authenticateToken, authorizeRoles(["resident", "staff", "superadmin"]), async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT AnnouncementID, Title, Content, IsActive, CreatedAt, CreatedBy
       FROM announcements
       WHERE IsActive = 1
       ORDER BY CreatedAt DESC`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

router.post("/announcements", authenticateToken, authorizeRoles(["superadmin"]), async (req, res, next) => {
  try {
    const title = String(req.body.title || "").trim();
    const content = String(req.body.content || "").trim();
    if (!title || !content) return res.status(400).json({ message: "Title and content are required" });

    await db.query(
      `INSERT INTO announcements (Title, Content, CreatedBy, IsActive, CreatedAt)
       VALUES (?, ?, ?, 1, NOW())`,
      [title, content, req.user.id]
    );

    await logAudit({
      actorId: req.user.id,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "CREATE_ANNOUNCEMENT",
      entityType: "announcement",
      details: title,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.status(201).json({ message: "Announcement created" });
  } catch (error) {
    next(error);
  }
});

router.put("/announcements/:id", authenticateToken, authorizeRoles(["superadmin"]), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid announcement ID" });

    const [beforeRows] = await db.query(
      `SELECT AnnouncementID, Title, Content, IsActive
       FROM announcements
       WHERE AnnouncementID = ? LIMIT 1`,
      [id]
    );

    const before = beforeRows[0];
    if (!before) return res.status(404).json({ message: "Announcement not found" });

    const nextTitle = req.body.title ?? null;
    const nextContent = req.body.content ?? null;
    const nextIsActive =
      typeof req.body.isActive === "boolean" ? (req.body.isActive ? 1 : 0) : null;

    await db.query(
      `UPDATE announcements
       SET Title = COALESCE(?, Title),
           Content = COALESCE(?, Content),
           IsActive = COALESCE(?, IsActive)
       WHERE AnnouncementID = ?`,
      [nextTitle, nextContent, nextIsActive, id]
    );

    await logAudit({
      actorId: req.user.id,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "UPDATE_ANNOUNCEMENT",
      entityType: "announcement",
      entityId: id,
      details: `Updated announcement: ${before.Title}`,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.json({ message: "Announcement updated" });
  } catch (error) {
    next(error);
  }
});

router.delete("/announcements/:id", authenticateToken, authorizeRoles(["superadmin"]), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid announcement ID" });

    const [beforeRows] = await db.query(
      `SELECT AnnouncementID, Title
       FROM announcements
       WHERE AnnouncementID = ? LIMIT 1`,
      [id]
    );

    const before = beforeRows[0];
    if (!before) return res.status(404).json({ message: "Announcement not found" });

    await db.query("DELETE FROM announcements WHERE AnnouncementID = ?", [id]);

    await logAudit({
      actorId: req.user.id,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "DELETE_ANNOUNCEMENT",
      entityType: "announcement",
      entityId: id,
      details: `Deleted announcement: ${before.Title}`,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.json({ message: "Announcement deleted" });
  } catch (error) {
    next(error);
  }
});

router.get("/system-settings", authenticateToken, authorizeRoles(["superadmin", "staff"]), async (_req, res, next) => {
  try {
    const [rows] = await db.query("SELECT SettingKey, SettingValue FROM system_settings");
    const settings = Object.fromEntries(rows.map((r) => [r.SettingKey, r.SettingValue]));

    res.json({
      barangayName: settings.barangayName || "Barangay Portal",
      cityMunicipality: settings.cityMunicipality || "Manila",
      province: settings.province || "NCR",
      captain: settings.captain || "Barangay Captain",
      secretary: settings.secretary || "Barangay Secretary",
      officeAddress: settings.officeAddress || "",
      emailNotifications: settings.emailNotifications !== "0",
      smsNotifications: settings.smsNotifications !== "0",
      autoApproveSimpleRequests: settings.autoApproveSimpleRequests === "1"
    });
  } catch (error) {
    next(error);
  }
});

router.put("/system-settings", authenticateToken, authorizeRoles(["superadmin"]), async (req, res, next) => {
  try {
    const entries = Object.entries(req.body || {});
    if (entries.length === 0) {
      return res.status(400).json({ message: "No settings provided" });
    }

    const changedKeys = [];

    for (const [key, value] of entries) {
      const stringValue = typeof value === "boolean" ? (value ? "1" : "0") : String(value ?? "");
      const [beforeRows] = await db.query(
        `SELECT SettingKey, SettingValue FROM system_settings WHERE SettingKey = ? LIMIT 1`,
        [key]
      );
      const beforeValue = beforeRows[0]?.SettingValue ?? null;

      await db.query(
        `INSERT INTO system_settings (SettingKey, SettingValue, UpdatedAt)
         VALUES (?, ?, NOW())
         ON DUPLICATE KEY UPDATE SettingValue = VALUES(SettingValue), UpdatedAt = NOW()`,
        [key, stringValue]
      );

      if (String(beforeValue ?? "") !== String(stringValue)) {
        changedKeys.push(key);
      }
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "UPDATE_SYSTEM_SETTINGS",
      entityType: "system_settings",
      details: `Updated settings: ${changedKeys.length ? changedKeys.join(", ") : "no effective changes"}`,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.json({ message: "System settings updated" });
  } catch (error) {
    next(error);
  }
});

router.get("/personal-profile", authenticateToken, authorizeRoles(["superadmin", "staff"]), async (req, res, next) => {
  try {
    const staff = await getStaffProfile(req.user.id);
    if (!staff) return res.status(404).json({ message: "Profile not found" });
    res.json(staff);
  } catch (error) {
    next(error);
  }
});

router.put("/personal-profile", authenticateToken, authorizeRoles(["superadmin", "staff"]), async (req, res, next) => {
  try {
    const fullname = String(req.body.fullname || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const gender = String(req.body.gender || "").trim() || null;
    const dateOfBirth = String(req.body.dateOfBirth || "").trim() || null;

    const before = await getStaffProfile(req.user.id);
    if (!before) return res.status(404).json({ message: "Profile not found" });

    await db.query(
      `UPDATE barangay_staff
       SET FullName = COALESCE(?, FullName),
           Email = COALESCE(?, Email),
           Gender = COALESCE(?, Gender),
           DateOfBirth = COALESCE(?, DateOfBirth)
       WHERE StaffID = ?`,
      [fullname || null, email || null, gender, dateOfBirth, req.user.id]
    );

    const after = {
      FullName: fullname || before.FullName,
      Email: email || before.Email,
      Gender: gender || before.Gender,
      DateOfBirth: dateOfBirth || before.DateOfBirth
    };

    const changed = listChangedKeys(before, after).filter((k) =>
      ["FullName", "Email", "Gender", "DateOfBirth"].includes(k)
    );

    await logAudit({
      actorId: req.user.id,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "UPDATE_PERSONAL_PROFILE",
      entityType: "staff",
      entityId: req.user.id,
      details: `Updated fields: ${changed.length ? changed.join(", ") : "none"}`,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.json({ message: "Profile updated" });
  } catch (error) {
    next(error);
  }
});

router.post("/create-staff", authenticateToken, authorizeRoles(["superadmin"]), async (req, res, next) => {
  try {
    const fullname = String(req.body.fullname || "").trim().replace(/\s+/g, " ");
    const email = String(req.body.email || "").trim().toLowerCase();
    const gender = String(req.body.gender || "").trim() || null;
    const birthdate = String(req.body.birthdate || "").trim() || null;

    if (!fullname || !email) {
      return res.status(400).json({ message: "Full name and email are required" });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const [existing] = await db.query(
      "SELECT StaffID FROM barangay_staff WHERE LOWER(Email)=LOWER(?) LIMIT 1",
      [email]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: "Staff email already exists" });
    }

    const [roleRows] = await db.query(
      "SELECT RoleID FROM roles WHERE LOWER(RoleName) = LOWER('staff') LIMIT 1"
    );
    const roleId = roleRows[0]?.RoleID || null;

    const tempPassword = crypto.randomBytes(6).toString("base64url");
    const hash = await bcrypt.hash(tempPassword, 10);

    const [result] = await db.query(
      `INSERT INTO barangay_staff
       (RoleID, FullName, Email, PasswordHash, MustChangePassword, DateOfBirth, Gender, RoleName, AccountStatus)
       VALUES (?, ?, ?, ?, 1, ?, ?, 'staff', 'Approved')`,
      [roleId, fullname, email, hash, birthdate || null, gender]
    );

    await sendEmail({
      to: email,
      subject: "Barangay E-Docs - Staff Account Created",
      html: emailShell({
        title: "Staff Account Created",
        content: `
          <p>Hello <strong>${escapeHtml(fullname)}</strong>,</p>
          <p>Your staff account has been created.</p>
          <p><strong>Temporary Password:</strong> ${escapeHtml(tempPassword)}</p>
          <p>Please change your password after first login.</p>
        `
      }),
      text: `Your temporary password is: ${tempPassword}`
    }).catch(() => {});

    await logAudit({
      actorId: req.user.id,
      actorRole: String(req.user.role || "").toLowerCase(),
      action: "CREATE_STAFF",
      entityType: "staff",
      entityId: result.insertId,
      details: email,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.status(201).json({ message: "Staff account created successfully", tempPassword });
  } catch (error) {
    next(error);
  }
});

module.exports = router;