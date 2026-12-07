import PDFDocument from "pdfkit";
import prisma from "../prisma/client.js";

export const generateMedicalPDFController = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const role = String(req.user?.role || "").toLowerCase();
    if (!userId || isNaN(userId)) {
      return res.status(401).json({ error: "Unauthorized. Valid session required." });
    }
    if (!["doctor", "admin"].includes(role)) {
      return res.status(403).json({ error: "Forbidden. Doctor or admin role required." });
    }

    const report = req.body;
    if (!report || typeof report !== "object" || Array.isArray(report)) {
      return res.status(400).json({ error: "Invalid report payload" });
    }

    const rawPatientId = report.patientId || report.patient?.id;
    const numericPatientId = rawPatientId !== undefined ? Number(rawPatientId) : null;
    if (role === "doctor") {
      if (!numericPatientId || !Number.isInteger(numericPatientId) || numericPatientId <= 0) {
        return res.status(400).json({ error: "Valid patientId is required" });
      }
      const doctor = await prisma.doctor.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!doctor) {
        return res.status(403).json({ error: "Doctor profile not found" });
      }
      const hasAssignment = await prisma.appointment.findFirst({
        where: { doctorId: doctor.id, patientId: numericPatientId },
        select: { id: true },
      });
      if (!hasAssignment) {
        return res.status(403).json({ error: "Access denied: Patient is not assigned to you" });
      }
    }

    let dbPatient = null;
    if (numericPatientId && Number.isInteger(numericPatientId) && numericPatientId > 0) {
      dbPatient = await prisma.patient.findUnique({
        where: { id: numericPatientId },
        select: { name: true },
      });
    }

    const safeName = String(dbPatient?.name || report.patientName || "patient")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 80);
    const fileName = `medical-report-${safeName}.pdf`;

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${fileName}"`
    );

    const doc = new PDFDocument({
      margin: 50,
      size: "A4",
    });

    // RESPONSE HEADERS
    res.setHeader("Content-Type", "application/pdf");


    // PIPE PDF
    doc.pipe(res);

    // =========================
    // HEADER
    // =========================

    doc
      .fontSize(22)
      .text("AI DOCTOR PRO", {
        align: "center",
      });

    doc
      .fontSize(16)
      .text("Medical Report", {
        align: "center",
      });

    doc.moveDown(2);

    // =========================
    // PATIENT INFORMATION
    // =========================

    doc
      .fontSize(16)
      .text("Patient Information", {
        underline: true,
      });

    doc.moveDown(0.5);

    doc.fontSize(12);

    doc.text(`Patient Name: ${report.patientName || "N/A"}`);
    doc.text(`Age: ${report.age || "N/A"}`);
    doc.text(`Gender: ${report.gender || "N/A"}`);
    doc.text(`Blood Group: ${report.bloodGroup || "N/A"}`);
    doc.text(`Status: ${report.status || "ACTIVE"}`);

    doc.moveDown(1.5);

    // =========================
    // CLINICAL SUMMARY
    // =========================

    doc
      .fontSize(16)
      .text("Clinical Summary", {
        underline: true,
      });

    doc.moveDown(0.5);

    doc.fontSize(12);

    doc.text(
      `Diagnosis: ${report.diagnosis ||
      "General clinical evaluation required"
      }`
    );

    doc.text(
      `Risk Level: ${report.risk_level || "MEDIUM"
      }`
    );

    doc.moveDown(1.5);

    // =========================
    // SYMPTOMS
    // =========================

    doc
      .fontSize(16)
      .text("Symptoms", {
        underline: true,
      });

    doc.moveDown(0.5);

    doc
      .fontSize(12)
      .text(
        report.symptoms ||
        "No significant symptoms reported."
      );

    doc.moveDown(1.5);

    // =========================
    // VITALS
    // =========================

    doc
      .fontSize(16)
      .text("Vitals", {
        underline: true,
      });

    doc.moveDown(0.5);

    doc
      .fontSize(12)
      .text(
        report.vitals ||
        "Vitals stable at assessment."
      );

    doc.moveDown(1.5);

    // =========================
    // RED FLAGS
    // =========================

    doc
      .fontSize(16)
      .text("Red Flags", {
        underline: true,
      });

    doc.moveDown(0.5);

    doc.fontSize(12);

    if (
      report.red_flags &&
      report.red_flags.length > 0
    ) {
      report.red_flags.forEach((flag) => {
        doc.text(`• ${flag}`);
      });
    } else {
      doc.text(
        "No immediate critical warning signs identified."
      );
    }

    doc.moveDown(1.5);

    // =========================
    // PRESCRIPTION
    // =========================

    doc
      .fontSize(16)
      .text("Prescription", {
        underline: true,
      });

    doc.moveDown(0.5);

    doc
      .fontSize(12)
      .text(
        report.prescription ||
        "Clinical prescription not required currently."
      );

    doc.moveDown(1.5);

    // =========================
    // RECOMMENDATIONS
    // =========================

    doc
      .fontSize(16)
      .text("Recommendations", {
        underline: true,
      });

    doc.moveDown(0.5);

    doc
      .fontSize(12)
      .text(
        report.recommendations ||
        "Regular monitoring and follow-up advised."
      );

    doc.moveDown(1.5);

    // =========================
    // NOTES
    // =========================

    doc
      .fontSize(16)
      .text("Clinical Notes", {
        underline: true,
      });

    doc.moveDown(0.5);

    doc
      .fontSize(12)
      .text(
        report.notes ||
        "No additional clinical notes."
      );

    doc.moveDown(2);

    // =========================
    // FOOTER
    // =========================

    doc
      .fontSize(10)
      .text(
        `Generated on: ${new Date().toLocaleString()}`,
        {
          align: "right",
        }
      );

    // FINALIZE PDF
    doc.end();

  } catch (err) {
    console.log(err);

    res.status(500).json({
      error: "PDF generation failed",
    });
  }
};