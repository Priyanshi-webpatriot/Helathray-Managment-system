import express from "express";
import { checkRole } from "../middleware/roleMiddleware.js";
import { createMedicalRecord, getMedicalRecordsByPatient } from "../controllers/medicalRecordController.js";
import { generateMedicalPDFController } from "../controllers/generateMedicalPDFController.js";
const router = express.Router();

router.post("/", checkRole(["doctor", "admin"]), createMedicalRecord);
router.get("/patient/:patientId", checkRole(["doctor", "admin", "patient"]), getMedicalRecordsByPatient);
router.post("/doctor/report/pdf", checkRole(["doctor", "admin"]), generateMedicalPDFController);

export default router;
