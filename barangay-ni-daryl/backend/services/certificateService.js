const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const db = require("../db");
const { CERTIFICATES_DIR, ROOT_DIR } = require("../config/paths");

function ensureDirs() {
  if (!fs.existsSync(CERTIFICATES_DIR)) fs.mkdirSync(CERTIFICATES_DIR, { recursive: true });
}

function safeName(input) {
  return String(input || "")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 120);
}

async function generateCertificatePdf({ referenceNo, request, resident, staff, certName, dateProcessed }) {
  ensureDirs();
  const fileName = `${safeName(referenceNo)}-${Date.now()}.pdf`;
  const filePath = path.join(CERTIFICATES_DIR, fileName);
  const issuedDate = dateProcessed ? new Date(dateProcessed) : new Date();

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
    });

    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.rect(36, 36, 523, 770).lineWidth(2).stroke("#2563eb");
    doc.fontSize(22).fillColor("#111827").text("BARANGAY E-Docs", { align: "center" });
    doc.moveDown(0.25);
    doc.fontSize(12).fillColor("#6b7280").text("Official Barangay Certificate", { align: "center" });
    doc.moveDown(2);
    doc
      .fontSize(18)
      .fillColor("#2563eb")
      .text(certName || request.DocumentType || "Certificate", { align: "center" });
    doc.moveDown(2);

    doc
      .fontSize(12)
      .fillColor("#111827")
      .text(`Reference No: ${referenceNo}`)
      .text(
        `Resident: ${resident.Firstname || ""} ${resident.Middlename || ""} ${resident.Lastname || ""}`.trim()
      )
      .text(`Address: ${resident.Address || "N/A"}`)
      .text(`Document Type: ${request.DocumentType}`)
      .text(`Purpose: ${request.Purpose}`)
      .text(`Date Issued: ${issuedDate.toLocaleDateString()}`);

    doc.moveDown(2);
    doc.text(
      "This certifies that the above-named resident has an approved request on file in the barangay records.",
      { align: "justify" }
    );
    doc.moveDown(4);
    doc.text("______________________________", { align: "right" });
    doc.text(`Signed by: ${staff?.FullName || "Barangay Staff"}`, { align: "right" });
    doc.text(`Position: ${staff?.RoleLabel || staff?.RoleName || "staff"}`, { align: "right" });

    doc.end();
    stream.on("finish", resolve);
    stream.on("error", reject);
  });

  return path.relative(ROOT_DIR, filePath).replace(/\\/g, "/");
}

async function createCertificateRecord({ conn = db, requestId, referenceNo, certName, description, staffId, filePath }) {
  const [result] = await conn.query(
    `INSERT INTO certificates
      (RequestID, ReferenceNo, CertName, Description, SignedBy, FilePath, DateIssued)
     VALUES (?, ?, ?, ?, ?, ?, NOW())`,
    [requestId, referenceNo, certName, description || null, staffId || null, filePath]
  );
  return result.insertId;
}

async function getCertificateByReference(referenceNo) {
  const [rows] = await db.query(
    "SELECT FilePath FROM certificates WHERE ReferenceNo = ? LIMIT 1",
    [referenceNo]
  );
  return rows[0]?.FilePath || null;
}

module.exports = {
  generateCertificatePdf,
  createCertificateRecord,
  getCertificateByReference,
};