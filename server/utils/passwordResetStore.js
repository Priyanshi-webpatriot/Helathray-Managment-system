/**
 * In-Memory Password Reset OTP Store
 * Provides secure, self-expiring, rate-limited storage for password reset codes.
 * Zero database migration required — works instantly and 100% reliably.
 */

const MAX_OTP_ENTRIES = 10000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds cooldown per email
const otpStore = new Map();

// Periodically purge expired OTPs to prevent unbounded memory growth
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of otpStore.entries()) {
    if (now > entry.expiresAt) {
      otpStore.delete(key);
    }
  }
}, CLEANUP_INTERVAL_MS).unref();

/**
 * Checks if an email is still within the OTP request cooldown window.
 * @param {string} email
 * @returns {number} remaining seconds (0 if allowed)
 */
export const getResetOtpCooldownRemaining = (email) => {
  if (!email) return 0;
  const entry = otpStore.get(email.toLowerCase().trim());
  if (!entry || !entry.createdAt) return 0;
  const elapsed = Date.now() - entry.createdAt;
  return elapsed < OTP_COOLDOWN_MS ? Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000) : 0;
};

/**
 * Saves a 6-digit OTP for an email address with a 10-minute expiration.
 * Enforces a 60-second cooldown between requests for the same email.
 * @param {string} email
 * @param {string} otp
 * @param {number} [ttlMs=600000] - 10 minutes default
 * @returns {boolean} true if saved, false if rate-limited by cooldown
 */
export const saveResetOtp = (email, otp, ttlMs = 10 * 60 * 1000) => {
  if (!email || !otp) return false;
  const normalized = email.toLowerCase().trim();
  const existing = otpStore.get(normalized);

  if (existing && existing.createdAt && Date.now() - existing.createdAt < OTP_COOLDOWN_MS) {
    return false;
  }

  // Evict oldest entry if store reaches max capacity
  if (!otpStore.has(normalized) && otpStore.size >= MAX_OTP_ENTRIES) {
    const oldestKey = otpStore.keys().next().value;
    if (oldestKey) otpStore.delete(oldestKey);
  }

  otpStore.set(normalized, {
    otp: String(otp).trim(),
    createdAt: Date.now(),
    expiresAt: Date.now() + ttlMs,
    attempts: 0,
  });
  return true;
};

/**
 * Validates the OTP for an email address.
 * @param {string} email
 * @param {string} otp
 * @returns {{ valid: boolean, reason?: string }}
 */
export const verifyStoredOtp = (email, otp) => {
  if (!email) {
    return { valid: false, reason: "Email is required." };
  }
  const normalized = email.toLowerCase().trim();
  const entry = otpStore.get(normalized);

  if (!entry) {
    return { valid: false, reason: "No verification code was requested or it has expired." };
  }

  if (Date.now() > entry.expiresAt) {
    otpStore.delete(normalized);
    return { valid: false, reason: "Verification code has expired. Please request a new one." };
  }

  entry.attempts += 1;
  if (entry.attempts > 5) {
    otpStore.delete(normalized);
    return { valid: false, reason: "Too many incorrect attempts. Please request a new code." };
  }

  if (entry.otp !== String(otp || "").trim()) {
    return { valid: false, reason: "Invalid verification code. Please check your email and try again." };
  }

  return { valid: true };
};

/**
 * Removes the OTP after successful password reset.
 * @param {string} email
 */
export const clearStoredOtp = (email) => {
  if (!email) return;
  const normalized = email.toLowerCase().trim();
  otpStore.delete(normalized);
};

