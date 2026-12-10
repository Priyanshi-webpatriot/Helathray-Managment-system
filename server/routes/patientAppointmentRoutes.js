import express from "express";

import { checkRole } from "../middleware/roleMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";
import {
  bookAppointmentByPatient,
  getPatientAppointments,
  getDoctorBookedSlots,
} from "../controllers/patientAppointmentController.js";
const router = express.Router();

const patientBookingLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many appointment booking attempts. Please wait a minute and try again.",
});

// Get booked slots for doctor on a specific date (public / patient)
router.get("/booked-slots", getDoctorBookedSlots);

//only paient can book appointment
router.post("/book", patientBookingLimiter, checkRole(["patient"]), bookAppointmentByPatient);
router.post("/book-from-chat", patientBookingLimiter, checkRole(["patient"]), (req, res, next) => {
  req.bookingSource = "AI_CHATBOT";
  next();
}, bookAppointmentByPatient);
router.get('/my', checkRole(["patient"]), getPatientAppointments);
export default router;
