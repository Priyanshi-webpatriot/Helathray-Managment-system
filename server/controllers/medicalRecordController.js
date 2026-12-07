import prisma from "../prisma/client.js";
import { encrypt, decryptMedicalRecord, decryptMedicalRecordsList } from "../utils/cryptoUtil.js";
import { idOrUuidWhere, isUuid } from "../utils/resolveId.js";

/**
 * HIPAA § 164.312(a)(2)(iv) Protected Health Information (EHR)
 * Encrypts clinical fields at rest using AES-256-GCM.
 */
export const createMedicalRecord = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    const role = String(req.user?.role || "").toLowerCase();
    if (!userId || isNaN(userId)) {
      return res.status(401).json({ error: "Unauthorized. Valid session required." });
    }
    if (!["doctor", "admin"].includes(role)) {
      return res.status(403).json({ error: "Access denied. Doctor or admin role required." });
    }

    const { patientId, symptoms, diagnosis, vitals, prescription, notes, riskLevel, redFlags, recommendations } = req.body;

    const numericPatientId = Number(patientId);
    if (!Number.isInteger(numericPatientId) || numericPatientId <= 0) {
      return res.status(400).json({ error: "Valid patientId is required" });
    }

    if (role === "doctor") {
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

    const stringFields = { symptoms, diagnosis, vitals, prescription, notes, riskLevel, recommendations };
    for (const [key, value] of Object.entries(stringFields)) {
      if (value !== undefined && value !== null && typeof value !== "string") {
        return res.status(400).json({ error: `${key} must be a string` });
      }
      if (typeof value === "string" && value.length > 10000) {
        return res.status(400).json({ error: `${key} exceeds maximum length` });
      }
    }

    const record = await prisma.medicalRecord.create({
      data: {
        patientId: numericPatientId,
        symptoms: encrypt(symptoms),
        diagnosis: encrypt(diagnosis),
        vitals: encrypt(vitals),
        prescription: encrypt(prescription),
        notes: encrypt(notes),
        riskLevel: riskLevel || null,
        redFlags: encrypt(redFlags),
        recommendations: encrypt(recommendations),
      },
    });

    return res.json(decryptMedicalRecord(record));

  } catch (err) {
    console.error("❌ [MedicalRecord] Create error:", err);
    return res.status(500).json({ error: "Failed to create record" });
  }
};

/**
 * Fetches and decrypts medical records for a specific patient.
 */
export const getMedicalRecordsByPatient = async (req, res) => {
  try {
    const { patientId } = req.params;
    const whereClause = idOrUuidWhere(patientId);
    if (!whereClause) {
      return res.status(400).json({ error: "Invalid patient ID or UUID" });
    }

    const role = (req.user?.role || "").toLowerCase();
    const requesterId = Number(req.user?.id);
    const validRoles = ["patient", "doctor", "admin"];
    if (!validRoles.includes(role) || !requesterId || isNaN(requesterId)) {
      return res.status(403).json({ error: "Access denied: Invalid role or session" });
    }

    const patient = await prisma.patient.findUnique({
      where: whereClause,
      select: { id: true, userId: true },
    });

    if (role === "patient") {
      if (!patient || patient.userId !== requesterId) {
        return res.status(403).json({ error: "Access denied: You can only view your own medical records" });
      }
    } else if (role === "doctor") {
      const doctor = await prisma.doctor.findUnique({
        where: { userId: requesterId },
        select: { id: true },
      });
      if (!doctor) {
        return res.status(403).json({ error: "Doctor profile not found" });
      }
      const hasAssignment = patient
        ? await prisma.appointment.findFirst({
            where: { doctorId: doctor.id, patientId: patient.id },
            select: { id: true },
          })
        : null;
      if (!hasAssignment) {
        return res.status(403).json({ error: "Access denied: Patient is not assigned to you" });
      }
    } else if (!patient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    const records = await prisma.medicalRecord.findMany({
      where: { patientId: patient.id },
      orderBy: { createdAt: "desc" },
    });
    return res.json(decryptMedicalRecordsList(records));
  } catch (err) {
    console.error("❌ [MedicalRecord] Fetch error:", err);
    return res.status(500).json({ error: "Failed to fetch medical records" });
  }
};
