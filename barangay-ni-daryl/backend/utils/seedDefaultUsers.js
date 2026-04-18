const bcrypt = require("bcryptjs");
const db = require("../db");

async function seedDefaultUsers() {
  try {
    const [roles] = await db.query("SELECT RoleID, RoleName FROM roles");
    const roleMap = {};
    roles.forEach((r) => {
      roleMap[String(r.RoleName || "").toLowerCase()] = r.RoleID;
    });

    const staffRoleId = roleMap.staff || null;
    const superadminRoleId = roleMap.superadmin || null;

    if (!staffRoleId || !superadminRoleId) return;

    const seedUsers = [
      {
        email: "admin@barangay.com",
        password: "admin123",
        fullname: "System Administrator",
        roleId: superadminRoleId,
        roleName: "superadmin"
      },
      {
        email: "staff@barangay.com",
        password: "staff123",
        fullname: "Default Staff",
        roleId: staffRoleId,
        roleName: "staff"
      }
    ];

    for (const user of seedUsers) {
      const table = "barangay_staff";
      const [exists] = await db.query(
        `SELECT StaffID FROM ${table} WHERE LOWER(Email) = LOWER(?) LIMIT 1`,
        [user.email]
      );
      if (exists.length === 0) {
        const hash = await bcrypt.hash(user.password, 10);
        await db.query(
          `INSERT INTO barangay_staff
            (RoleID, FullName, Email, PasswordHash, MustChangePassword, RoleName, AccountStatus)
           VALUES (?, ?, ?, ?, 0, ?, 'Approved')`,
          [user.roleId, user.fullname, user.email, hash, user.roleName]
        );
      }
    }
  } catch (error) {
    console.error("Seed error:", error.message);
  }
}

module.exports = seedDefaultUsers;
