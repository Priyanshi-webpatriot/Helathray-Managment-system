import express from "express";
import {
  createAppointment,
  getAppointments,
  cancelAppointment,
  rescheduleAppointment,
} from "../controllers/appointmentController.js";
import { checkRole } from "../middleware/roleMiddleware.js";

const router = express.Router();

// Book appointment
router.post("/", checkRole(["admin", "doctor"]), createAppointment);

// Get all appointments
router.get("/", checkRole(["admin", "doctor", "patient"]), getAppointments);

// Cancel or Reschedule appointment (Admin, Doctor, or Patient for own appointment)
router.patch("/:id/cancel", checkRole(["admin", "doctor", "patient"]), cancelAppointment);
router.put("/:id/reschedule", checkRole(["admin", "doctor", "patient"]), rescheduleAppointment);

export default router;