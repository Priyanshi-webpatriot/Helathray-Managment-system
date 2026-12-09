import express from "express";
import { createRateLimiter } from "../middleware/rateLimiter.js";
import { verifyToken } from "../middleware/roleMiddleware.js";

import {
  registerUser,
  loginUser,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  getCurrentUser,
  sendRegisterOtp,
  verifyRegisterOtp,
} from "../controllers/authController.js";

const router = express.Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many authentication attempts. Please wait 15 minutes and try again.",
});

const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Too many password reset requests. Please wait 15 minutes and try again.",
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateEmailField = (req, res, next) => {
  const { email } = req.body || {};
  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({ error: "A valid email address is required." });
  }
  next();
};

const validateOtpField = (req, res, next) => {
  const { otp } = req.body || {};
  if (typeof otp !== "string" && typeof otp !== "number") {
    return res.status(400).json({ error: "A 6-digit verification code is required." });
  }
  if (!/^\d{6}$/.test(String(otp).trim())) {
    return res.status(400).json({ error: "Verification code must be 6 digits." });
  }
  next();
};

// Register & Email Verification
router.post("/send-register-otp", otpLimiter, validateEmailField, sendRegisterOtp);
router.post("/verify-register-otp", otpLimiter, validateEmailField, validateOtpField, verifyRegisterOtp);
router.post("/register", authLimiter, validateEmailField, registerUser);

// Login
router.post("/login", authLimiter, validateEmailField, loginUser);

// Current authenticated user from verified JWT
router.get("/me", verifyToken, getCurrentUser);

// Forgot & Reset Password
router.post("/forgot-password", otpLimiter, validateEmailField, forgotPassword);
router.post("/verify-otp", otpLimiter, validateEmailField, validateOtpField, verifyResetOtp);
router.post("/reset-password", otpLimiter, validateEmailField, validateOtpField, resetPassword);

export default router; 