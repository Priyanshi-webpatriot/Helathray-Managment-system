import express from "express";
import { checkRole } from "../middleware/roleMiddleware.js";

import {
  getPatientReminders,
  getDoctorReminders,
  deleteReminder,
} from "../controllers/reminderController.js";

const router = express.Router();

// PATIENT
router.get(
  "/patient-reminders",
  checkRole(["patient", "admin"]),
  getPatientReminders
);

// DOCTOR
router.get(
  "/doctor-reminders",
  checkRole(["doctor", "admin"]),
  getDoctorReminders
);

// DELETE REMINDER
router.delete("/:id", checkRole(["patient", "doctor", "admin"]), deleteReminder);

export default router;