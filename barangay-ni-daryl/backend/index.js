const fs = require("fs");
const http = require("http");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const db = require("./db");
const seedDefaultUsers = require("./utils/seedDefaultUsers");
const { startEmailListener } = require("./services/emailListener");
const {
  ROOT_DIR,
  UPLOADS_DIR,
  REQUESTS_DIR,
  RESIDENTS_DIR,
  STAFF_DIR,
  CERTIFICATES_DIR
} = require("./config/paths");

const authRoutes = require("./routes/authRoutes");
const residentRoutes = require("./routes/residentRoutes");
const staffRoutes = require("./routes/staffRoutes");
const messageRoutes = require("./routes/messageRoutes");
const fileRoutes = require("./routes/fileRoutes");

const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT) || 5000;

for (const dir of [UPLOADS_DIR, REQUESTS_DIR, RESIDENTS_DIR, STAFF_DIR, CERTIFICATES_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const allowedOrigins = new Set(
  [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
    process.env.FRONTEND_URL
  ].filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        if (String(process.env.ALLOW_NO_ORIGIN || "true").toLowerCase() === "true") {
          return callback(null, true);
        }
        return callback(new Error("Origin required"));
      }

      if (allowedOrigins.has(origin)) return callback(null, true);
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true
  })
);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);

app.use(morgan("dev"));
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));

// If you want static access later, you can uncomment these:
// app.use("/uploads", express.static(UPLOADS_DIR));
// app.use("/certificates", express.static(CERTIFICATES_DIR));

app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1000,
    standardHeaders: true,
    legacyHeaders: false
  })
);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "barangay-e-docs-api" });
});

app.use("/api", authRoutes);
app.use("/api", residentRoutes);
app.use("/api", staffRoutes);
app.use("/api", messageRoutes);
app.use("/api", fileRoutes);

app.use((_req, res) => res.status(404).json({ message: "Route not found" }));

app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  res
    .status(err.statusCode || 500)
    .json({ message: err.expose ? err.message : err.message || "Internal server error" });
});

async function start() {
  try {
    const connection = await db.getConnection();
    connection.release();

    if (process.env.NODE_ENV !== "production") {
      await seedDefaultUsers();
    }

    try {
      await startEmailListener();
    } catch (error) {
      console.warn("Email listener not started:", error.message);
    }

    server.listen(PORT, () => {
      console.log(`Barangay E-Docs API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

start();