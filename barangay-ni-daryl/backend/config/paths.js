const path = require("path");

/* =========================
   ROOT DIRECTORY (backend)
========================= */
const ROOT_DIR = path.resolve(__dirname, "..");
/* =========================
   STORAGE DIRECTORIES
========================= */
const UPLOADS_DIR = path.join(ROOT_DIR, "upload");
const REQUESTS_DIR = path.join(UPLOADS_DIR, "requests");
const RESIDENTS_DIR = path.join(UPLOADS_DIR, "residents");
const STAFF_DIR = path.join(UPLOADS_DIR, "staff");
const CERTIFICATES_DIR = path.join(ROOT_DIR, "certificates");

module.exports = {
  ROOT_DIR,
  UPLOADS_DIR,
  REQUESTS_DIR,
  RESIDENTS_DIR,
  STAFF_DIR,
  CERTIFICATES_DIR
};
