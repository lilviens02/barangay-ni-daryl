const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const db = require("../db");
const { authenticateToken } = require("../middleware/auth");
const { registerLimiter, loginLimiter, changePasswordLimiter } = require("../middleware/rateLimiter");
const { sendEmail, emailShell } = require("../services/emailListener");
const { ROOT_DIR, RESIDENTS_DIR, STAFF_DIR } = require("../config/paths");
const { logAudit } = require("../utils/audit");

const router = express.Router();

function signUser({ id, role, mustChangePassword = false }) {
  return jwt.sign(
    { id, role, mustChangePassword }, 
    process.env.JWT_SECRET, 
    { expiresIn: "1h" });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeRoleInput(role) {
  const value = String(role || "resident").toLowerCase();
  if (["staff", "superadmin"].includes(value)) return value;
  return "resident";
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

ensureDir(RESIDENTS_DIR);
ensureDir(STAFF_DIR);

const uploadResident = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, RESIDENTS_DIR),
    filename: (_req, file, cb) => {
      const safe = String(file.originalname || "id")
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

const uploadStaff = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, STAFF_DIR),
    filename: (_req, file, cb) => {
      const safe = String(file.originalname || "id")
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

async function getRoleId(roleName) {
  const [rows] = await db.query("SELECT RoleID FROM roles WHERE LOWER(RoleName) = LOWER(?) LIMIT 1", [roleName]);
  return rows[0]?.RoleID || null;
}

async function getProfileByRole(id, role) {
  if (role === "resident") {
    const [rows] = await db.query(
      `SELECT ResidentID AS id, Firstname, Middlename, Lastname, Address, DateOfBirth, Gender, ContactNo, Email, DateRegistered, AccountStatus, ValidIdPath
       FROM residents WHERE ResidentID = ? LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  const [rows] = await db.query(
    `SELECT s.StaffID AS id, s.FullName, s.Email, s.DateOfBirth, s.Gender, s.CreatedAt, s.AccountStatus, s.MustChangePassword, s.RoleName
     FROM barangay_staff s WHERE s.StaffID = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

router.get("/me", authenticateToken, async (req, res, next) => {
  try {
    const profile = await getProfileByRole(req.user.id, req.user.role);
    if (!profile) return res.status(404).json({ message: "User not found" });
    res.json(profile);
  } catch (error) {
    next(error);
  }
});

router.post("/register", registerLimiter, uploadResident.single("validId"), async (req, res, next) => {
  try {
    const firstname = String(req.body.firstname || "").trim();
    const middlename = String(req.body.middlename || "").trim() || null;
    const lastname = String(req.body.lastname || "").trim();
    const genderRaw = String(req.body.gender || "").trim();
    const birthdate = String(req.body.birthdate || "").trim();
    const contact = String(req.body.contact || "").trim();
    const address = String(req.body.address || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const validIdFile = req.file || req.files?.validId?.[0] || req.files?.barangayId?.[0] || null;

    if (!firstname || !lastname || !genderRaw || !birthdate || !contact || !address || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (!validIdFile) return res.status(400).json({ message: "Valid ID is required" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }
    if (password.length < 8 || !/\d/.test(password)) {
      return res.status(400).json({ message: "Password must be at least 8 characters and contain a number" });
    }
    if (!/^[0-9]{10,15}$/.test(contact)) {
      return res.status(400).json({ message: "Invalid contact number" });
    }

    const gender = ["male", "female", "other"].includes(genderRaw.toLowerCase())
      ? genderRaw.charAt(0).toUpperCase() + genderRaw.slice(1).toLowerCase()
      : null;
    if (!gender) return res.status(400).json({ message: "Invalid gender value" });

    const [existing] = await db.query("SELECT ResidentID FROM residents WHERE LOWER(Email)=LOWER(?) LIMIT 1", [email]);
    if (existing.length > 0) return res.status(409).json({ message: "Email is already registered" });

    const hash = await bcrypt.hash(password, 10);
    const validIdPath = path.relative(ROOT_DIR, validIdFile.path).replace(/\\/g, "/");

    const [result] = await db.query(
      `INSERT INTO residents
       (Firstname, Middlename, Lastname, Address, DateOfBirth, Gender, ContactNo, Email, PasswordHash, AccountStatus, ValidIdPath)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`,
      [firstname, middlename, lastname, address, birthdate, gender, contact, email, hash, validIdPath]
    );

    await sendEmail({
      to: email,
      subject: "Barangay E-Docs - Registration Received",
      html: emailShell({
        title: "Registration Received",
        content: `<p>Hello <strong>${escapeHtml(firstname)}</strong>,</p><p>Your registration has been received and is waiting for approval.</p>`
      }),
      text: `Hello ${firstname}, your registration has been received and is pending approval.`
    }).catch(() => {});

    await logAudit({
      actorId: result.insertId,
      actorRole: "resident",
      action: "REGISTER",
      entityType: "resident",
      entityId: result.insertId,
      details: "Resident registration submitted",
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.status(201).json({
      message: "Registration successful. Wait for account approval.",
      residentId: result.insertId
    });
  } catch (error) {
    if (req.file?.path) try { fs.unlinkSync(req.file.path); } catch {}
    next(error);
  }
});

router.post("/register/staff", registerLimiter, uploadStaff.single("staffId"), async (req, res, next) => {
  try {
    const fullname = String(req.body.fullname || `${req.body.firstname || ""} ${req.body.lastname || ""}`).trim().replace(/\s+/g, " ");
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const gender = String(req.body.gender || "").trim() || null;
    const birthdate = String(req.body.birthdate || "").trim() || null;
    const staffFile = req.file || req.files?.staffId?.[0] || null;

    if (!fullname || !email || !password) return res.status(400).json({ message: "Full name, email and password are required" });
    if (!staffFile) return res.status(400).json({ message: "Barangay Staff ID is required" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: "Invalid email format" });
    if (password.length < 8 || !/\d/.test(password)) return res.status(400).json({ message: "Password must be at least 8 characters and contain a number" });

    const [existing] = await db.query("SELECT StaffID FROM barangay_staff WHERE LOWER(Email)=LOWER(?) LIMIT 1", [email]);
    if (existing.length > 0) return res.status(409).json({ message: "Staff email already exists" });

    const roleId = await getRoleId("staff");
    const hash = await bcrypt.hash(password, 10);
    const staffIdPath = path.relative(ROOT_DIR, staffFile.path).replace(/\\/g, "/");

    const [result] = await db.query(
      `INSERT INTO barangay_staff
       (RoleID, FullName, Email, PasswordHash, MustChangePassword, DateOfBirth, Gender, RoleName, AccountStatus, StaffIdPath)
       VALUES (?, ?, ?, ?, 1, ?, ?, 'staff', 'Pending', ?)`,
      [roleId, fullname, email, hash, birthdate, gender, staffIdPath]
    );

    const [admins] = await db.query("SELECT Email FROM barangay_staff WHERE LOWER(RoleName)=LOWER('superadmin') AND AccountStatus='Approved'");
    await Promise.all(admins.map((admin) => sendEmail({
      to: admin.Email,
      subject: "Barangay E-Docs - Staff Account Pending Review",
      html: emailShell({
        title: "Staff Account Pending Review",
        content: `<p>A new staff account has been submitted for verification.</p><p><strong>Name:</strong> ${escapeHtml(fullname)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p>`
      }),
      text: `A new staff account was submitted: ${fullname} (${email})`
    }).catch(() => {})));

    await logAudit({
      actorRole: "staff",
      action: "REGISTER_STAFF",
      entityType: "barangay_staff",
      entityId: result.insertId,
      details: "Staff registration submitted",
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    res.status(201).json({
      message: "Staff registration submitted for approval.",
      staffId: result.insertId
    });
  } catch (error) {
    if (req.file?.path) try { fs.unlinkSync(req.file.path); } catch {}
    next(error);
  }
});

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const roleHint = normalizeRoleInput(req.body.role);

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    if (roleHint === "resident") {
      const [rows] = await db.query(
        `SELECT ResidentID, Firstname, Middlename, Lastname, Email, PasswordHash, AccountStatus, ValidIdPath
         FROM residents WHERE LOWER(Email)=LOWER(?) LIMIT 1`,
        [email]
      );
      const resident = rows[0];
      if (!resident) return res.status(401).json({ message: "Invalid credentials" });
      if (resident.AccountStatus !== "Approved") return res.status(403).json({ message: "Account is not approved yet" });
      const ok = await bcrypt.compare(password, resident.PasswordHash);
      if (!ok) return res.status(401).json({ message: "Invalid credentials" });

      const token = signUser({ id: resident.ResidentID, role: "resident", mustChangePassword: false });
      return res.json({
        token,
        user: {
          id: resident.ResidentID,
          role: "resident",
          firstname: resident.Firstname,
          middlename: resident.Middlename,
          lastname: resident.Lastname,
          email: resident.Email,
          accountStatus: resident.AccountStatus,
          mustChangePassword: false
        }
      });
    }

    const [rows] = await db.query(
      `SELECT s.StaffID, s.FullName, s.Email, s.PasswordHash, s.AccountStatus, s.MustChangePassword, s.RoleName, r.RoleName AS RoleLabel
       FROM barangay_staff s
       LEFT JOIN roles r ON r.RoleID = s.RoleID
       WHERE LOWER(s.Email)=LOWER(?) LIMIT 1`,
      [email]
    );
    const staff = rows[0];
    if (!staff) return res.status(401).json({ message: "Invalid credentials" });

    const actualRole = String(staff.RoleName || staff.RoleLabel || "staff").toLowerCase();
    if (actualRole !== roleHint) return res.status(401).json({ message: "Invalid credentials" });
    if (staff.AccountStatus !== "Approved") return res.status(403).json({ message: "Account is not approved yet" });

    const ok = await bcrypt.compare(password, staff.PasswordHash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });

    const token = signUser({ id: staff.StaffID, role: actualRole, mustChangePassword: Boolean(staff.MustChangePassword) });
    return res.json({
      token,
      user: {
        id: staff.StaffID,
        role: actualRole,
        fullname: staff.FullName,
        email: staff.Email,
        accountStatus: staff.AccountStatus,
        mustChangePassword: Boolean(staff.MustChangePassword)
      }
    });
  } catch (error) {
    next(error);
  }
});

router.put("/change-password", authenticateToken, changePasswordLimiter, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const role = String(req.user.role || "").toLowerCase();
    const userId = Number(req.user.id);

    if (!newPassword || newPassword.length < 8 || !/\d/.test(newPassword)) {
      return res.status(400).json({ message: "Password must be at least 8 characters and contain a number" });
    }

    const isResident = role === "resident";
    const table = isResident ? "residents" : "barangay_staff";
    const idField = isResident ? "ResidentID" : "StaffID";

    const [rows] = await db.query(
      `SELECT PasswordHash, MustChangePassword FROM ${table} WHERE ${idField} = ? LIMIT 1`,
      [userId]
    );
    const user = rows[0];
    if (!user) return res.status(404).json({ message: "User not found" });

    if (!user.MustChangePassword) {
      if (!currentPassword) return res.status(400).json({ message: "Current password is required" });
      const match = await bcrypt.compare(currentPassword, user.PasswordHash);
      if (!match) return res.status(401).json({ message: "Current password is incorrect" });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await db.query(
      `UPDATE ${table} SET PasswordHash = ?, MustChangePassword = 0 WHERE ${idField} = ?`,
      [hash, userId]
    );

    const token = signUser({ id: userId, role, mustChangePassword: false });
    res.json({
      message: "Password updated successfully",
      token,
      user: { id: userId, role, mustChangePassword: false }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
