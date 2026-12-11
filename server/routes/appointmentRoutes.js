import express from "express";
import {
  createAppointment,
  getAppointments,
  getAppointmentTrendDates,
  cancelAppointment,
  rescheduleAppointment,
} from "../controllers/appointmentController.js";
import { checkRole } from "../middleware/roleMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

const bookingLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message: "Too many appointment requests. Please wait a minute and try again.",
});

// Book appointment
router.post("/", bookingLimiter, checkRole(["admin", "doctor"]), createAppointment);

// Get all appointments
router.get("/trend-dates", checkRole(["admin", "doctor", "patient"]), getAppointmentTrendDates);
router.get("/", checkRole(["admin", "doctor", "patient"]), getAppointments);

// Cancel or Reschedule appointment (Admin, Doctor, or Patient for own appointment)
router.patch("/:id/cancel", checkRole(["admin", "doctor", "patient"]), cancelAppointment);
router.put("/:id/reschedule", checkRole(["admin", "doctor", "patient"]), rescheduleAppointment);

export default router;
