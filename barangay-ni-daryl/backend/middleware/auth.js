const jwt = require("jsonwebtoken");

// ✅ AUTHENTICATE TOKEN (improved)
function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";

    // ✅ check format
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized: Missing token" });
    }

    const token = authHeader.split(" ")[1];

    // ✅ verify token (with expiration)
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // ✅ validate payload
    if (!decoded || !decoded.id || !decoded.role) {
      return res.status(401).json({ message: "Invalid token payload" });
    }

    // ✅ attach clean user object
    req.user = {
      id: decoded.id,
      role: decoded.role
    };

    next();

  } catch (err) {
    console.error("Auth error:", err);

    // ✅ handle expired token specifically
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Session expired. Please login again." });
    }

    return res.status(401).json({ message: "Invalid token" });
  }
}

// ✅ ROLE AUTHORIZATION (your version, improved)
function authorizeRoles(allowedRoles = []) {
  const normalized = allowedRoles.map((role) => String(role).toLowerCase());

  return (req, res, next) => {
    const role = String(req.user?.role || "").toLowerCase();

    if (allowedRoles.length > 0 && !normalized.includes(role)) {
      return res.status(403).json({ message: "Forbidden: Access denied" });
    }

    next();
  };
}

module.exports = { authenticateToken, authorizeRoles };