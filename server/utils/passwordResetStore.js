import crypto from "crypto";
import prisma from "../prisma/client.js";

/**
 * Persistent Database-Backed Password Reset OTP Store (Prisma / MySQL)
 * Survives server restarts, works across multiple instances, and prevents memory-exhaustion DoS.
 */

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds cooldown per email
const OTP_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes lockout after 5 failed attempts

const hashOtp = (otp) =>
  crypto.createHash("sha256").update(String(otp).trim()).digest("hex");

// Periodically purge expired OTP records from the database
setInterval(() => {
  prisma.passwordResetOtp
    .deleteMany({ where: { expiresAt: { lt: new Date() } } })
    .catch(() => {});
}, CLEANUP_INTERVAL_MS).unref();

/**
 * Checks if an email is still within the OTP request cooldown window.
 * @param {string} email
 * @returns {Promise<number>} remaining seconds (0 if allowed)
 */
export const getResetOtpCooldownRemaining = async (email) => {
  if (!email) return 0;
  const normalized = email.toLowerCase().trim();
  const entry = await prisma.passwordResetOtp.findUnique({ where: { email: normalized } });
  if (!entry || !entry.createdAt) return 0;
  const elapsed = Date.now() - new Date(entry.createdAt).getTime();
  return elapsed < OTP_COOLDOWN_MS ? Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000) : 0;
};

/**
 * Saves a hashed 6-digit OTP for an email address with a 10-minute expiration.
 * Enforces a 60-second cooldown between requests for the same email.
 * @param {string} email
 * @param {string} otp
 * @param {number} [ttlMs=600000] - 10 minutes default
 * @returns {Promise<boolean>} true if saved, false if rate-limited by cooldown
 */
export const saveResetOtp = async (email, otp, ttlMs = 10 * 60 * 1000) => {
  if (!email || !otp) return false;
  const otpString = String(otp).trim();
  if (!/^\d{6}$/.test(otpString)) {
    throw new Error("OTP must be a 6-digit numeric code");
  }
  const normalized = email.toLowerCase().trim();
  const existing = await prisma.passwordResetOtp.findUnique({ where: { email: normalized } });

  if (existing?.lockedUntil && Date.now() < new Date(existing.lockedUntil).getTime()) {
    return false;
  }

  if (existing && existing.createdAt && Date.now() - new Date(existing.createdAt).getTime() < OTP_COOLDOWN_MS) {
    return false;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);
  const otpHash = hashOtp(otpString);

  await prisma.passwordResetOtp.upsert({
    where: { email: normalized },
    update: { otpHash, attempts: 0, lockedUntil: null, createdAt: now, expiresAt },
    create: { email: normalized, otpHash, attempts: 0, lockedUntil: null, createdAt: now, expiresAt },
  });
  return true;
};

/**
 * Validates the OTP for an email address.
 * @param {string} email
 * @param {string} otp
 * @returns {Promise<{ valid: boolean, reason?: string }>}
 */
export const verifyStoredOtp = async (email, otp) => {
  if (!email) {
    return { valid: false, reason: "Email is required." };
  }
  const normalized = email.toLowerCase().trim();
  const entry = await prisma.passwordResetOtp.findUnique({ where: { email: normalized } });

  if (!entry) {
    return { valid: false, reason: "No verification code was requested or it has expired." };
  }

  if (entry.lockedUntil && Date.now() < new Date(entry.lockedUntil).getTime()) {
    return { valid: false, reason: "Too many failed attempts. Please try again in 15 minutes." };
  }

  if (Date.now() > new Date(entry.expiresAt).getTime()) {
    await prisma.passwordResetOtp.delete({ where: { email: normalized } }).catch(() => {});
    return { valid: false, reason: "Verification code has expired. Please request a new one." };
  }

  const nextAttempts = entry.attempts + 1;
  if (nextAttempts > 5) {
    await prisma.passwordResetOtp.update({
      where: { email: normalized },
      data: { attempts: nextAttempts, lockedUntil: new Date(Date.now() + OTP_LOCKOUT_MS) },
    }).catch(() => {});
    return { valid: false, reason: "Too many failed attempts. Please try again in 15 minutes." };
  }

  await prisma.passwordResetOtp.update({
    where: { email: normalized },
    data: { attempts: nextAttempts },
  });

  const storedBuf = Buffer.from(entry.otpHash, "hex");
  const inputBuf = Buffer.from(hashOtp(otp || ""), "hex");
  let isValid = false;
  if (storedBuf.length === inputBuf.length) {
    isValid = crypto.timingSafeEqual(storedBuf, inputBuf);
  }
  if (!isValid) {
    return { valid: false, reason: "Invalid verification code. Please check and try again." };
  }

  return { valid: true };
};

/**
 * Clears the stored OTP after a successful password reset.
 * @param {string} email
 */
export const clearStoredOtp = async (email) => {
  if (!email) return;
  const normalized = email.toLowerCase().trim();
  await prisma.passwordResetOtp.delete({ where: { email: normalized } }).catch(() => {});
};
