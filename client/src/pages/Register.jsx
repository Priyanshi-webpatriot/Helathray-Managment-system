import "../styles/auth.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState } from "react";
import API from "../api";

import { BsHospital, BsShieldLock } from "react-icons/bs";
import { FaUserPlus, FaUserMd, FaUserInjured, FaBuilding, FaUserCheck, FaEye, FaEyeSlash } from "react-icons/fa";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import PhoneInput, { validatePhoneByCountry } from "../components/PhoneInput";
import CustomSelect from "../components/CustomSelect";
import { PROFILE_TEXT_MAX_LENGTHS, validateAgeYears, validateProfileTextFields } from "../utils/profileTextValidation";

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const stateRole = location.state?.role;
  const initialRole =
    stateRole === "doctor" ||
    (!stateRole && localStorage.getItem("guestPortal") === "doctor")
      ? "doctor"
      : "patient";
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: initialRole,
    age: "",
    gender: "",
    contact: "",
    specialty: "",
    experience: "",
    mobile: "",
    city: "",
    state: "",
    address: "",
    orgAction: "create",
    organizationName: "",
    organizationType: "CLINIC",
    organizationId: "",
  });
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  useEffect(() => {
    API.get("/organizations/public")
      .then((res) => {
        if (Array.isArray(res.data)) setOrganizations(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const nextRole = location.state?.role;
    if (nextRole === "doctor" || nextRole === "patient") {
      setForm((prev) => ({ ...prev, role: nextRole }));
    }
  }, [location.state]);

  const handleSendEmailOtp = async () => {
    const cleanEmail = (form.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.warning("Please enter a valid email address first.");
      return;
    }
    try {
      setSendingOtp(true);
      const res = await API.post("/auth/send-register-otp", { email: cleanEmail });
      setOtpSent(true);
      setEmailVerified(false);
      toast.success(res.data?.message || "Verification code sent to your email!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to send verification code.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    const cleanEmail = (form.email || "").trim();
    const cleanOtp = (emailOtp || "").trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      toast.warning("Please enter the 6-digit verification code.");
      return;
    }
    try {
      setVerifyingOtp(true);
      const res = await API.post("/auth/verify-register-otp", { email: cleanEmail, otp: cleanOtp });
      setEmailVerified(true);
      toast.success(res.data?.message || "Email verified successfully!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Invalid verification code.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleRegister = async () => {
    try {
      if (!form.name || !form.email || !form.password) {
        toast.warning("Please fill in all required primary fields");
        return;
      }
      const profileErrors = validateProfileTextFields(
        form,
        form.role === "doctor"
          ? [
              { field: "name", required: true },
              { field: "specialty" },
              { field: "city" },
              { field: "state" },
              ...(form.orgAction === "create" ? [{ field: "organizationName", required: true }] : []),
            ]
          : [{ field: "name", required: true }]
      );
      if (Object.keys(profileErrors).length) {
        toast.warning(Object.values(profileErrors)[0]);
        return;
      }
      if (form.role === "patient") {
        const ageError = validateAgeYears(form.age);
        if (ageError) {
          toast.warning(ageError);
          return;
        }
      }
      if (!emailVerified) {
        toast.warning("Please verify your email address with the 6-digit code first.");
        return;
      }
      const pwd = form.password;
      if (
        pwd.length < 8 ||
        !/[A-Z]/.test(pwd) ||
        !/[a-z]/.test(pwd) ||
        !/[0-9]/.test(pwd) ||
        !/[^A-Za-z0-9]/.test(pwd)
      ) {
        toast.warning("Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.");
        return;
      }
      if (pwd !== confirmPassword) {
        toast.warning("Passwords do not match. Please re-enter your confirm password.");
        return;
      }
      const phoneVal = form.role === "doctor" ? (form.mobile || form.contact) : form.contact;
      const phoneErr = validatePhoneByCountry(phoneVal);
      if (phoneErr) {
        toast.warning(phoneErr);
        return;
      }
      if (form.role === "doctor" && form.experience && form.experience.trim() && !/^\d{1,2}(\.\d+)?$/.test(form.experience.trim())) {
        toast.warning("Experience (Years) must be max 2 digits (e.g. 12 or 0.5).");
        return;
      }
      if (form.role === "doctor") {
        if (form.orgAction === "create" && !String(form.organizationName || "").trim()) {
          toast.warning("Please enter your new organization name.");
          return;
        }
        if (form.orgAction === "join" && !form.organizationId) {
          toast.warning("Please select an organization to join.");
          return;
        }
      }
      setLoading(true);
      await API.post("/auth/register", { ...form, emailOtp: emailOtp.trim() });
      toast.success("Registration successful. Please sign in.");
      navigate("/");
    } catch (error) {
      toast.error(error.response?.data?.error || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={tw("auth-page font-sans")}>

      {/* ── LEFT BRAND PANEL ── */}
      <div className={tw("auth-brand-panel")}>
        <div className={tw("auth-logo-row")}>
          <div className={tw("auth-logo-box")}>
            <BsHospital />
          </div>
          <div>
            <p className={tw("auth-logo-name")}>CareScribe</p>
            <span className={tw("auth-logo-sub")}>Clinical AI Portal</span>
          </div>
        </div>

        <h2 className={tw("auth-panel-headline")}>
          Your Health,<br />
          <span>Our Priority</span>
        </h2>
        <p className={tw("auth-panel-desc")}>
          Join CareScribe — a modern healthcare management platform for patients seeking quality care and medical professionals delivering it.
        </p>

        <div className={tw("auth-panel-features")}>
          <div className={tw("auth-feature-item")}>
            <span className={tw("auth-feature-dot")} />
            Book appointments with specialist doctors
          </div>
          <div className={tw("auth-feature-item")}>
            <span className={tw("auth-feature-dot")} />
            Access your consultation notes anytime
          </div>
          <div className={tw("auth-feature-item")}>
            <span className={tw("auth-feature-dot")} />
            AI-powered clinical SOAP note generation
          </div>
          <div className={tw("auth-feature-item")}>
            <span className={tw("auth-feature-dot")} />
            Secure, HIPAA-compliant health records
          </div>
        </div>
      </div>

      {/* ── RIGHT FORM PANEL ── */}
      <div className={tw("auth-form-panel")}>
        <div className={tw("auth-form-box")}>

          <div className={tw("auth-form-header")}>
            <p className={tw("auth-form-eyebrow")}>Get Started</p>
            <h1 className={tw("auth-form-title")}>Create your account</h1>
            <p className={tw("auth-form-subtitle")}>
              Register as a patient or medical professional to get started.
            </p>
          </div>

          {/* Role Selector */}
          <div className={tw("auth-role-selector")}>
            <button
              type="button"
              className={tw(`auth-role-btn ${form.role === "patient" ? "active" : ""}`)}
              onClick={() => setForm({ ...form, role: "patient" })}
            >
              <FaUserInjured />
              Patient
            </button>
            <button
              type="button"
              className={tw(`auth-role-btn doctor ${form.role === "doctor" ? "active" : ""}`)}
              onClick={() => setForm({ ...form, role: "doctor" })}
            >
              <FaUserMd />
              Doctor
            </button>
          </div>

          {/* Common Fields */}
          <div className={tw("auth-section-divider")}>
            <span className={tw("auth-section-label")}>Account Details</span>
          </div>

          <div className={tw("auth-fields-stack")}>
            <div className={tw("auth-fields-grid-2")}>
              <div className={tw("auth-field")}>
                <label>Full Name *</label>
                <input
                  className={tw("auth-input")}
                  maxLength={PROFILE_TEXT_MAX_LENGTHS.name}
                  placeholder={form.role === "doctor" ? "Dr. Sarah Jenkins" : "John Doe"}
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className={tw("auth-field")}>
                <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                  <span>Email Address *</span>
                  {emailVerified && (
                    <span style={{ fontSize: "11px", fontWeight: 700, color: "#059669", background: "#ecfdf5", padding: "2px 8px", borderRadius: "999px", border: "1px solid #a7f3d0" }}>
                      ✓ Verified
                    </span>
                  )}
                </label>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <input
                    className={tw("auth-input")}
                    type="email"
                    placeholder="name@example.com"
                    value={form.email}
                    onChange={e => {
                      setForm({ ...form, email: e.target.value });
                      setEmailVerified(false);
                      setOtpSent(false);
                      setEmailOtp("");
                    }}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  {!emailVerified && (
                    <button
                      type="button"
                      onClick={handleSendEmailOtp}
                      disabled={sendingOtp}
                      style={{
                        padding: "0 14px",
                        height: "42px",
                        borderRadius: "10px",
                        border: "1px solid #bae6fd",
                        background: "#f0f9ff",
                        color: "#0284c7",
                        fontSize: "12.5px",
                        fontWeight: 700,
                        cursor: sendingOtp ? "not-allowed" : "pointer",
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      {sendingOtp ? "Sending..." : otpSent ? "Resend OTP" : "Verify Email"}
                    </button>
                  )}
                </div>
                {otpSent && !emailVerified && (
                  <div style={{ display: "flex", gap: "8px", marginTop: "8px", alignItems: "center" }}>
                    <input
                      className={tw("auth-input")}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Enter 6-digit OTP"
                      value={emailOtp}
                      onChange={e => setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      style={{ flex: 1, minWidth: 0, letterSpacing: "3px", fontWeight: 700 }}
                    />
                    <button
                      type="button"
                      onClick={handleVerifyEmailOtp}
                      disabled={verifyingOtp || emailOtp.length !== 6}
                      style={{
                        padding: "0 14px",
                        height: "42px",
                        borderRadius: "10px",
                        border: "none",
                        background: "linear-gradient(135deg, #14bef0 0%, #0284c7 100%)",
                        color: "#ffffff",
                        fontSize: "12.5px",
                        fontWeight: 700,
                        cursor: verifyingOtp ? "not-allowed" : "pointer",
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      {verifyingOtp ? "Checking..." : "Confirm OTP"}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className={tw("auth-fields-grid-2")}>
              <div className={tw("auth-field")}>
                <label>Password *</label>
                <div style={{ position: "relative" }}>
                  <input
                    className={tw("auth-input")}
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a strong password"
                    value={form.password}
                    onChange={e => setForm({ ...form, password: e.target.value })}
                    style={{ paddingRight: 38 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    style={{
                      position: "absolute",
                      right: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "#94a3b8",
                      cursor: "pointer",
                      padding: 4,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {showPassword ? <FaEyeSlash /> : <FaEye />}
                  </button>
                </div>
              </div>

              <div className={tw("auth-field")}>
                <label>Confirm Password *</label>
                <div style={{ position: "relative" }}>
                  <input
                    className={tw("auth-input")}
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    style={{ paddingRight: 38 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    style={{
                      position: "absolute",
                      right: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "#94a3b8",
                      cursor: "pointer",
                      padding: 4,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* PATIENT FIELDS */}
          {form.role === "patient" && (
            <>
              <div className={tw("auth-section-divider")}>
                <span className={tw("auth-section-label")}>Patient Details</span>
              </div>
              <div className={tw("auth-fields-stack")}>
                <div className={tw("auth-fields-grid-2")}>
                  <div className={tw("auth-field")}>
                    <label>Age</label>
                    <input
                      className={tw("auth-input")}
                      placeholder="e.g. 28"
                      type="number"
                      min="0"
                      max="150"
                      step="1"
                      value={form.age}
                      onChange={e => setForm({ ...form, age: e.target.value })}
                    />
                  </div>
                  <div className={tw("auth-field")}>
                    <label>Gender</label>
                    <CustomSelect
                      value={form.gender}
                      onChange={e => setForm({ ...form, gender: e.target.value })}
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </CustomSelect>
                  </div>
                </div>
                <div className={tw("auth-fields-grid-2")}>
                  <div className={tw("auth-field")}>
                    <label>Emergency Contact</label>
                    <PhoneInput
                      value={form.contact}
                      onChange={(val) => setForm({ ...form, contact: val })}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* DOCTOR FIELDS */}
          {form.role === "doctor" && (
            <>
              <div className={tw("auth-section-divider")}>
                <span className={tw("auth-section-label")}>Organization Setup</span>
              </div>
              <div className={tw("auth-fields-stack")}>
                <div className={tw("auth-role-selector")} style={{ marginBottom: "4px" }}>
                  <button
                    type="button"
                    className={tw(`auth-role-btn ${form.orgAction === "create" ? "active" : ""}`)}
                    onClick={() => setForm({ ...form, orgAction: "create" })}
                  >
                    <FaBuilding />
                    Create New Organization
                  </button>
                  <button
                    type="button"
                    className={tw(`auth-role-btn doctor ${form.orgAction === "join" ? "active" : ""}`)}
                    onClick={() => setForm({ ...form, orgAction: "join" })}
                  >
                    <FaUserCheck />
                    Join Existing Organization
                  </button>
                </div>

                {form.orgAction === "create" ? (
                  <div className={tw("auth-fields-grid-2")}>
                    <div className={tw("auth-field")}>
                      <label>Organization Name *</label>
                      <input
                        className={tw("auth-input")}
                        maxLength={PROFILE_TEXT_MAX_LENGTHS.organizationName}
                        placeholder="e.g. CareScribe Heart Institute"
                        value={form.organizationName || ""}
                        onChange={e => setForm({ ...form, organizationName: e.target.value })}
                      />
                    </div>
                    <div className={tw("auth-field")}>
                      <label>Organization Type *</label>
                      <CustomSelect
                        value={form.organizationType}
                        onChange={e => setForm({ ...form, organizationType: e.target.value })}
                      >
                        <option value="CLINIC">Clinic (Single Doctor)</option>
                        <option value="MULTI_SPECIALTY_CLINIC">Multi-Specialty Clinic (Multiple Doctors)</option>
                      </CustomSelect>
                    </div>
                  </div>
                ) : (
                  <div className={tw("auth-field")}>
                    <label>Select Multi-Specialty Clinic *</label>
                    <CustomSelect
                      value={form.organizationId || ""}
                      onChange={e => setForm({ ...form, organizationId: e.target.value })}
                    >
                      <option value="">-- Choose Multi-Specialty Clinic --</option>
                      {organizations.map((org) => (
                        <option key={org.id} value={org.id}>
                          {org.name}{org.city ? ` • ${org.city}` : ""}
                        </option>
                      ))}
                    </CustomSelect>
                  </div>
                )}

                <p style={{ fontSize: "12px", color: "#64748b", margin: "0 0 4px" }}>
                  {form.orgAction === "create"
                    ? form.organizationType === "CLINIC"
                      ? "Single-doctor clinic setup. Configure your personal OPD shifts after registration."
                      : "Multi-doctor clinic setup. You will automatically receive Organization Admin permissions to manage departments, doctors, and OPD schedules."
                    : "Select an existing Multi-Specialty Clinic to send a join request for Organization Admin approval."}
                </p>
              </div>

              <div className={tw("auth-section-divider")}>
                <span className={tw("auth-section-label")}>Professional Details</span>
              </div>
              <div className={tw("auth-fields-stack")}>
                <div className={tw("auth-fields-grid-2")}>
                  <div className={tw("auth-field")}>
                    <label>Medical Specialty</label>
                    <input
                      className={tw("auth-input")}
                      maxLength={PROFILE_TEXT_MAX_LENGTHS.specialty}
                      placeholder="e.g. Cardiology"
                      value={form.specialty || ""}
                      onChange={e => setForm({ ...form, specialty: e.target.value })}
                    />
                  </div>
                  <div className={tw("auth-field")}>
                    <label>Experience (Years)</label>
                    <input
                      className={tw("auth-input")}
                      placeholder="e.g. 12 or 0.5"
                      type="text"
                      inputMode="decimal"
                      value={form.experience || ""}
                      onChange={e => {
                        const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                        const parts = cleaned.split(".");
                        const intPart = (parts[0] || "").slice(0, 2);
                        const val = parts.length > 1 ? `${intPart}.${parts.slice(1).join("")}` : intPart;
                        setForm({ ...form, experience: val });
                      }}
                    />
                  </div>
                </div>
                <div className={tw("auth-fields-grid-2")}>
                  <div className={tw("auth-field")}>
                    <label>Mobile Number</label>
                    <PhoneInput
                      value={form.mobile || ""}
                      onChange={(val) => setForm({ ...form, mobile: val })}
                    />
                  </div>
                  <div className={tw("auth-field")}>
                    <label>City</label>
                    <input
                      className={tw("auth-input")}
                      maxLength={PROFILE_TEXT_MAX_LENGTHS.city}
                      placeholder="e.g. Ahmedabad"
                      value={form.city || ""}
                      onChange={e => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                </div>

                <div className={tw("auth-fields-grid-2")}>
                  <div className={tw("auth-field")}>
                    <label>State</label>
                    <input
                      className={tw("auth-input")}
                      maxLength={PROFILE_TEXT_MAX_LENGTHS.state}
                      placeholder="e.g. Gujarat"
                      value={form.state || ""}
                      onChange={e => setForm({ ...form, state: e.target.value })}
                    />
                  </div>
                  <div className={tw("auth-field")}>
                    <label>Full Address</label>
                    <input
                      className={tw("auth-input")}
                      placeholder="e.g. Khedi Road, Near Civil Lines"
                      value={form.address || ""}
                      onChange={e => setForm({ ...form, address: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Submit */}
          <button
            className={tw("auth-submit-btn")}
            onClick={handleRegister}
            disabled={loading}
          >
            <FaUserPlus />
            <span>{loading ? "Creating Account..." : "Complete Registration"}</span>
          </button>

          <div className={tw("auth-footer-link")}>
            Already have an account? <Link to="/">Sign In</Link>
          </div>

          <div className={tw("auth-security-note")}>
            <BsShieldLock />
            <span>HIPAA Compliant · 256-bit Encrypted · Secure Medical Directory</span>
          </div>

        </div>
      </div>

    </div>
  );
}
