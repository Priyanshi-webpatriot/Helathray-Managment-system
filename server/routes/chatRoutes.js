import express from "express";
import { chatWithAI, getChats, clearChats, saveBookingDecline } from "../controllers/chatController.js";
import { checkRole } from "../middleware/roleMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";
import { doctorAIChat, getDoctorChats, clearDoctorChats, generatePDFMedicalReport } from "../controllers/doctorAIController.js";
const router = express.Router();

const publicChatLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many chat requests. Please login or try again in a few minutes.",
});

const authChatLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many chat requests. Please wait a minute and try again.",
});

router.post("/public", publicChatLimiter, chatWithAI);
router.post("/", authChatLimiter, checkRole(["admin", "patient"]), chatWithAI);
router.get("/", checkRole(["admin", "patient"]), getChats);
router.post("/booking-decline", checkRole(["patient"]), saveBookingDecline);
router.delete("/", checkRole(["admin", "patient"]), clearChats);
router.post("/doctor", authChatLimiter, checkRole(["doctor", "admin"]), doctorAIChat);
router.get("/doctor", checkRole(["doctor", "admin"]), getDoctorChats);
router.delete("/doctor", checkRole(["doctor", "admin"]), clearDoctorChats);
router.post("/doctor/PDF-report", checkRole(["doctor", "admin"]), generatePDFMedicalReport);
export default router;
