import bcrypt from "bcrypt";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import prisma from "../prisma/client.js";
import { sendEmail } from "../utils/sendEmail.js";
import { saveResetOtp, verifyStoredOtp, clearStoredOtp } from "../utils/passwordResetStore.js";
import { logAuditEvent } from "../utils/auditLogger.js";
import { validatePhoneNumber } from "../utils/phoneValidator.js";
import { validateProfileTextFields } from "../utils/profileTextValidation.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be defined and at least 32 characters long");
}

const logSafeAuthError = (context, error) => {
  console.error(`[Auth Error] ${context}:`, error?.message || "Unknown error");
};

export const validatePasswordStrength = (password) => {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return "Password must include uppercase, lowercase, a number, and a special character.";
  }
  return null;
};

// REGISTER
export const registerUser = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      age,
      gender,
      contact,
      specialty,
      experience,
      mobile,
      clinicName,
      city,
      state,
      address,
      timing,
      orgAction,
      organizationName,
      organizationType,
      organizationId,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required." });
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const normalizedRole = typeof role === "string" ? role.trim().toLowerCase() : "";
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    const profileTextError = validateProfileTextFields(
      { name, specialty, city, state, organizationName },
      normalizedRole === "doctor"
        ? [
            ["name", { required: true }], ["specialty"], ["city"], ["state"],
            ...(orgAction === "create" ? [["organizationName", { required: true }]] : []),
          ]
        : [["name", { required: true }]]
    );
    if (profileTextError) return res.status(400).json({ error: profileTextError });

    if (normalizedRole === "patient" && age !== undefined && age !== null && String(age).trim() !== "") {
      if (!Number.isInteger(Number(age)) || Number(age) < 0 || Number(age) > 150) {
        return res.status(400).json({ error: "Age must be a whole number between 0 and 150 years." });
      }
    }

    const phoneToCheck = normalizedRole === "doctor" ? (mobile || contact) : contact;
    const phoneValidation = validatePhoneNumber(phoneToCheck);
    if (!phoneValidation.valid) {
      return res.status(400).json({ error: phoneValidation.error });
    }

    if (normalizedRole === "doctor" && experience !== undefined && experience !== null && String(experience).trim() !== "") {
      if (!/^\d{1,2}(\.\d+)?$/.test(String(experience).trim())) {
        return res.status(400).json({ error: "Experience (years) must be max 2 digits (e.g. 12 or 0.5)." });
      }
    }

    const emailOtp = req.body?.emailOtp;
    if (!emailOtp || !/^\d{6}$/.test(String(emailOtp).trim())) {
      return res.status(400).json({ error: "Please verify your email address with the 6-digit code before registering." });
    }
    const emailOtpCheck = await verifyStoredOtp(`reg:${normalizedEmail}`, String(emailOtp).trim());
    if (!emailOtpCheck.valid) {
      return res.status(400).json({ error: emailOtpCheck.reason || "Invalid or expired email verification code." });
    }

    // Block admin registration through public endpoint
    if (normalizedRole === "admin") {
      return res.status(403).json({ error: "Admin accounts cannot be created through registration." });
    }

    // Only allow valid roles
    if (!["patient", "doctor"].includes(normalizedRole)) {
      return res.status(400).json({ error: "Invalid role. Only 'patient' or 'doctor' are allowed." });
    }

    const ALLOWED_ORG_TYPES = ["CLINIC", "MULTI_SPECIALTY_CLINIC"];
    let resolvedJoinOrg = null;

    if (normalizedRole === "doctor") {
      if (orgAction === "create") {
        if (!organizationName || String(organizationName).trim().length < 2) {
          return res.status(400).json({ error: "Organization name is required when creating a new organization." });
        }
        const normalizedOrgType = String(organizationType || "CLINIC").trim().toUpperCase();
        if (!ALLOWED_ORG_TYPES.includes(normalizedOrgType)) {
          return res.status(400).json({ error: "Invalid organization type. Choose Clinic or Multi-Specialty Clinic." });
        }
      } else if (orgAction === "join") {
        if (organizationId) {
          resolvedJoinOrg = await prisma.organization.findUnique({
            where: { id: Number(organizationId) },
          });
          if (!resolvedJoinOrg) {
            return res.status(404).json({ error: "Selected organization not found." });
          }
          if (resolvedJoinOrg.type !== "MULTI_SPECIALTY_CLINIC") {
            return res.status(400).json({ error: "Only Multi-Specialty Clinics allow additional doctors to join." });
          }
        } else {
          return res.status(400).json({ error: "Please select an organization to join." });
        }
      }
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    });

    if (existingUser) {
      return res.status(201).json({
        message: "Registration processed. If this email is new, your account has been created. Please proceed to login.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Create User + Profile (+ Organization/Membership if doctor) atomically
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email: normalizedEmail,
          password: hashedPassword,
          role: normalizedRole
        }
      });

      if (normalizedRole === "patient") {
        await tx.patient.create({
          data: {
            name,
            age: Number(age),
            gender,
            contact,
            userId: user.id
          }
        });
      }

      if (normalizedRole === "doctor") {
        const cleanOpt = (val) =>
          val !== undefined && val !== null && String(val).trim() !== "" ? String(val).trim() : "N/A";

        let targetOrgId = null;
        let resolvedClinicName = cleanOpt(clinicName);

        if (orgAction === "create") {
          const normalizedOrgType = String(organizationType || "CLINIC").trim().toUpperCase();
          const newOrg = await tx.organization.create({
            data: {
              name: String(organizationName).trim(),
              type: normalizedOrgType,
              city: cleanOpt(city) === "N/A" ? null : cleanOpt(city),
              state: cleanOpt(state) === "N/A" ? null : cleanOpt(state),
              address: cleanOpt(address) === "N/A" ? null : cleanOpt(address),
              phone: cleanOpt(mobile || contact) === "N/A" ? null : cleanOpt(mobile || contact),
              createdByUserId: user.id,
            },
          });
          targetOrgId = newOrg.id;
          resolvedClinicName = newOrg.name;
        } else if (orgAction === "join" && resolvedJoinOrg) {
          targetOrgId = resolvedJoinOrg.id;
          resolvedClinicName = resolvedJoinOrg.name;
        }

        const doctor = await tx.doctor.create({
          data: {
            name,
            specialty: cleanOpt(specialty),
            userId: user.id,
            organizationId: targetOrgId,
            experience: cleanOpt(experience),
            mobile: cleanOpt(mobile || contact),
            clinicName: resolvedClinicName,
            city: cleanOpt(city),
            state: cleanOpt(state),
            address: cleanOpt(address),
            timing: cleanOpt(timing),
          }
        });

        if (orgAction === "create" && targetOrgId) {
          await tx.organizationMember.create({
            data: {
              organizationId: targetOrgId,
              doctorId: doctor.id,
              userId: user.id,
              role: "ORG_ADMIN",
              status: "APPROVED",
            },
          });
        } else if (orgAction === "join" && targetOrgId) {
          await tx.organizationMember.create({
            data: {
              organizationId: targetOrgId,
              doctorId: doctor.id,
              userId: user.id,
              role: "DOCTOR",
              status: "PENDING",
            },
          });
        }
      }
    });

    await clearStoredOtp(`reg:${normalizedEmail}`);

    res.status(201).json({
      message: "Registration processed. If this email is new, your account has been created. Please proceed to login.",
    });

  } catch (error) {
    logSafeAuthError("Registration", error);
    res.status(500).json({ error: "Registration failed" });
  }
};

// LOGIN
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
      return res.status(400).json({ error: "Valid email and password are required." });
    }
    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    });

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Sign a JWT token containing the user's id, role, and name
    const token = jwt.sign(
      { id: user.id, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    logSafeAuthError("Login", error);
    res.status(500).json({ error: "Login failed" });
  }
};

// ==========================================
// FORGOT PASSWORD - REQUEST OTP
// ==========================================
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ error: "Email address is required." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      // Return generic success to prevent account enumeration (CWE-204)
      return res.json({
        message: "If an account exists with this email, a verification code has been sent.",
      });
    }

    // Generate cryptographically secure 6-digit verification code
    const otp = crypto.randomInt(100000, 1000000).toString();
    const saved = await saveResetOtp(normalizedEmail, otp);
    if (!saved) {
      return res.status(429).json({
        error: "Please wait 60 seconds before requesting another verification code.",
      });
    }

    console.log(`\n🔑 [Password Reset OTP] Verification code dispatched securely for ${normalizedEmail} (code masked for security)`);

    // Build healthcare email content
    const emailSubject = "CareScribe - Password Reset Verification Code";
    const emailHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #0369a1, #0284c7); padding: 24px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0; font-size: 22px;">CareScribe Portal</h2>
          <p style="margin: 6px 0 0; font-size: 13px; color: #e0f2fe;">Account Security &amp; Password Assistance</p>
        </div>
        <div style="padding: 28px 24px; color: #1e293b;">
          <p style="font-size: 15px; margin-top: 0;">Hello <strong>${user.name}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #475569;">
            We received a request to reset your password for your CareScribe Healthcare account.
            Use the verification code below to complete the reset.
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <div style="display: inline-block; background: #f0f9ff; border: 2px dashed #0284c7; border-radius: 10px; padding: 14px 28px; font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #0369a1;">
              ${otp}
            </div>
            <p style="font-size: 12px; color: #64748b; margin-top: 8px;">(This verification code expires in 10 minutes)</p>
          </div>
          <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
            If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
          </p>
        </div>
        <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 14px 24px; text-align: center; font-size: 12px; color: #94a3b8;">
          CareScribe Clinical System · HIPAA Compliant · 256-bit Secure
        </div>
      </div>
    `;

    // Send email asynchronously
    sendEmail({
      to: normalizedEmail,
      subject: emailSubject,
      text: `Your CareScribe password reset code is: ${otp}. It expires in 10 minutes.`,
      html: emailHtml,
      recipientName: user.name,
    }).catch((err) => {
      console.warn("⚠️ [Password Reset] Failed to dispatch email:", err.message);
    });

    return res.status(200).json({
      message: "If an account exists with this email, a verification code has been sent.",
    });
  } catch (error) {
    console.error("❌ [Forgot Password Error]:", error);
    return res.status(500).json({ error: "Failed to process password reset request." });
  }
};

// ==========================================
// VERIFY RESET OTP
// ==========================================
export const verifyResetOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ error: "Email and verification code are required." });
    }

    const result = await verifyStoredOtp(email, otp);
    if (!result.valid) {
      return res.status(400).json({ error: result.reason });
    }

    return res.status(200).json({ success: true, message: "Code verified successfully." });
  } catch (error) {
    console.error("❌ [Verify OTP Error]:", error);
    return res.status(500).json({ error: "Failed to verify code." });
  }
};

// ==========================================
// RESET PASSWORD
// ==========================================
export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ error: "Email, code, and new password are required." });
    }

    const resetPasswordError = validatePasswordStrength(newPassword);
    if (resetPasswordError) {
      return res.status(400).json({ error: resetPasswordError });
    }

    // Verify OTP
    const check = await verifyStoredOtp(email, otp);
    if (!check.valid) {
      return res.status(400).json({ error: check.reason });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return res.status(404).json({ error: "User account not found." });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await prisma.user.update({
      where: { email: normalizedEmail },
      data: { password: hashedPassword },
    });

    // Invalidate OTP
    await clearStoredOtp(normalizedEmail);

    // Log audit event with explicit user identity
    logAuditEvent(req, {
      action: "RESET_PASSWORD",
      resource: "User",
      resourceId: user.id,
      userId: user.id,
      userRole: user.role,
      userName: user.name,
      details: { email: normalizedEmail, role: user.role },
    }).catch(() => { });

    console.log(`✅ [Reset Password] Successfully updated password for user: ${normalizedEmail}`);
    return res.status(200).json({ message: "Password reset successfully! You can now sign in." });
  } catch (error) {
    console.error("❌ [Reset Password Error]:", error);
    return res.status(500).json({ error: "Failed to reset password." });
  }
};

// ==========================================
// GET CURRENT VERIFIED USER (FROM JWT)
// ==========================================
export const getCurrentUser = async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    if (!userId || isNaN(userId)) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true },
    });
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    return res.status(200).json(user);
  } catch (error) {
    logSafeAuthError("GetCurrentUser", error);
    return res.status(500).json({ error: "Failed to verify session" });
  }
};

// ==========================================
// SEND EMAIL VERIFICATION OTP FOR REGISTRATION
// ==========================================
export const sendRegisterOtp = async (req, res) => {
  try {
    const { email } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!normalizedEmail) {
      return res.status(400).json({ error: "Email address is required." });
    }

    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(409).json({ error: "An account with this email already exists. Please sign in." });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const saved = await saveResetOtp(`reg:${normalizedEmail}`, otp);
    if (!saved) {
      return res.status(429).json({ error: "Please wait 60 seconds before requesting another verification code." });
    }

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #0284c7, #0369a1); padding: 20px 24px; color: #ffffff;">
          <h2 style="margin: 0; font-size: 19px;">CareScribe Email Verification</h2>
          <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">Verify your email address to complete registration</p>
        </div>
        <div style="padding: 24px; background: #ffffff; color: #334155;">
          <p style="margin: 0 0 14px; font-size: 14px;">Use the 6-digit verification code below to verify your email:</p>
          <div style="background: #f0f9ff; border: 1px dashed #0284c7; border-radius: 10px; padding: 14px; text-align: center; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #0284c7; margin-bottom: 16px;">
            ${otp}
          </div>
          <p style="margin: 0; font-size: 12.5px; color: #64748b;">This code expires in 10 minutes. If you did not initiate this request, you can ignore this email.</p>
        </div>
      </div>
    `;

    await sendEmail({
      to: normalizedEmail,
      subject: "Verify Your Email - CareScribe",
      text: `Your CareScribe email verification code is: ${otp}. It expires in 10 minutes.`,
      html: emailHtml,
      recipientName: normalizedEmail.split("@")[0],
    });

    return res.status(200).json({ message: "Verification code sent to your email." });
  } catch (error) {
    logSafeAuthError("SendRegisterOtp", error);
    return res.status(500).json({ error: "Failed to send verification code." });
  }
};

// ==========================================
// VERIFY REGISTRATION EMAIL OTP
// ==========================================
export const verifyRegisterOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const result = await verifyStoredOtp(`reg:${normalizedEmail}`, otp);
    if (!result.valid) {
      return res.status(400).json({ error: result.reason });
    }
    return res.status(200).json({ success: true, message: "Email verified successfully!" });
  } catch (error) {
    logSafeAuthError("VerifyRegisterOtp", error);
    return res.status(500).json({ error: "Failed to verify code." });
  }
};
