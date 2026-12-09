import { useEffect, useState } from "react";
import API from "../api";
import "../styles/auth.css";
import { BsHospital, BsShieldLock } from "react-icons/bs";
import { FaUserPlus, FaUserMd, FaUserInjured, FaBuilding, FaUserCheck, FaEye, FaEyeSlash } from "react-icons/fa";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import PhoneInput, { validatePhoneByCountry } from "../components/PhoneInput";
import CustomSelect from "../components/CustomSelect";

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

  const handleRegister = async () => {
    try {
      if (!form.name || !form.email || !form.password) {
        toast.warning("Please fill in all required primary fields");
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
      const phoneVal = form.role === "doctor" ? (form.mobile || form.contact) : form.contact;
      const phoneErr = validatePhoneByCountry(phoneVal);
      if (phoneErr) {
        toast.warning(phoneErr);
        return;
      }
      if (form.role === "doctor" && form.experience && form.experience.trim() && !/^\d+(\.\d+)?$/.test(form.experience.trim())) {
        toast.warning("Experience (Years) must be a valid number (e.g. 2 or 0.5).");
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
      await API.post("/auth/register", form);
      toast.success("Registration successful. Please sign in.");
      navigate("/");
    } catch (error) {
      toast.error(error.response?.data?.error || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">

      {/* ── LEFT BRAND PANEL ── */}
      <div className="auth-brand-panel">
        <div className="auth-logo-row">
          <div className="auth-logo-box">
            <BsHospital />
          </div>
          <div>
            <p className="auth-logo-name">CareScribe</p>
            <span className="auth-logo-sub">Clinical AI Portal</span>
          </div>
        </div>

        <h2 className="auth-panel-headline">
          Your Health,<br />
          <span>Our Priority</span>
        </h2>
        <p className="auth-panel-desc">
          Join CareScribe — a modern healthcare management platform for patients seeking quality care and medical professionals delivering it.
        </p>

        <div className="auth-panel-features">
          <div className="auth-feature-item">
            <span className="auth-feature-dot" />
            Book appointments with specialist doctors
          </div>
          <div className="auth-feature-item">
            <span className="auth-feature-dot" />
            Access your consultation notes anytime
          </div>
          <div className="auth-feature-item">
            <span className="auth-feature-dot" />
            AI-powered clinical SOAP note generation
          </div>
          <div className="auth-feature-item">
            <span className="auth-feature-dot" />
            Secure, HIPAA-compliant health records
          </div>
        </div>
      </div>

      {/* ── RIGHT FORM PANEL ── */}
      <div className="auth-form-panel">
        <div className="auth-form-box">

          <div className="auth-form-header">
            <p className="auth-form-eyebrow">Get Started</p>
            <h1 className="auth-form-title">Create your account</h1>
            <p className="auth-form-subtitle">
              Register as a patient or medical professional to get started.
            </p>
          </div>

          {/* Role Selector */}
          <div className="auth-role-selector">
            <button
              type="button"
              className={`auth-role-btn ${form.role === "patient" ? "active" : ""}`}
              onClick={() => setForm({ ...form, role: "patient" })}
            >
              <FaUserInjured />
              Patient
            </button>
            <button
              type="button"
              className={`auth-role-btn doctor ${form.role === "doctor" ? "active" : ""}`}
              onClick={() => setForm({ ...form, role: "doctor" })}
            >
              <FaUserMd />
              Doctor
            </button>
          </div>

          {/* Common Fields */}
          <div className="auth-section-divider">
            <span className="auth-section-label">Account Details</span>
          </div>

          <div className="auth-fields-stack">
            <div className="auth-fields-grid-2">
              <div className="auth-field">
                <label>Full Name *</label>
                <input
                  className="auth-input"
                  placeholder={form.role === "doctor" ? "Dr. Sarah Jenkins" : "John Doe"}
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="auth-field">
                <label>Email Address *</label>
                <input
                  className="auth-input"
                  type="email"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>

            <div className="auth-field">
              <label>Password *</label>
              <div style={{ position: "relative" }}>
                <input
                  className="auth-input"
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
          </div>

          {/* PATIENT FIELDS */}
          {form.role === "patient" && (
            <>
              <div className="auth-section-divider">
                <span className="auth-section-label">Patient Details</span>
              </div>
              <div className="auth-fields-stack">
                <div className="auth-fields-grid-2">
                  <div className="auth-field">
                    <label>Age</label>
                    <input
                      className="auth-input"
                      placeholder="e.g. 28"
                      type="number"
                      value={form.age}
                      onChange={e => setForm({ ...form, age: e.target.value })}
                    />
                  </div>
                  <div className="auth-field">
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
                <div className="auth-fields-grid-2">
                  <div className="auth-field">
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
              <div className="auth-section-divider">
                <span className="auth-section-label">Organization Setup</span>
              </div>
              <div className="auth-fields-stack">
                <div className="auth-role-selector" style={{ marginBottom: "4px" }}>
                  <button
                    type="button"
                    className={`auth-role-btn ${form.orgAction === "create" ? "active" : ""}`}
                    onClick={() => setForm({ ...form, orgAction: "create" })}
                  >
                    <FaBuilding />
                    Create New Organization
                  </button>
                  <button
                    type="button"
                    className={`auth-role-btn doctor ${form.orgAction === "join" ? "active" : ""}`}
                    onClick={() => setForm({ ...form, orgAction: "join" })}
                  >
                    <FaUserCheck />
                    Join Existing Organization
                  </button>
                </div>

                {form.orgAction === "create" ? (
                  <div className="auth-fields-grid-2">
                    <div className="auth-field">
                      <label>Organization Name *</label>
                      <input
                        className="auth-input"
                        placeholder="e.g. CareScribe Heart Institute"
                        value={form.organizationName || ""}
                        onChange={e => setForm({ ...form, organizationName: e.target.value })}
                      />
                    </div>
                    <div className="auth-field">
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
                  <div className="auth-field">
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

              <div className="auth-section-divider">
                <span className="auth-section-label">Professional Details</span>
              </div>
              <div className="auth-fields-stack">
                <div className="auth-fields-grid-2">
                  <div className="auth-field">
                    <label>Medical Specialty</label>
                    <input
                      className="auth-input"
                      placeholder="e.g. Cardiology"
                      value={form.specialty || ""}
                      onChange={e => setForm({ ...form, specialty: e.target.value })}
                    />
                  </div>
                  <div className="auth-field">
                    <label>Experience (Years)</label>
                    <input
                      className="auth-input"
                      placeholder="e.g. 12 or 0.5"
                      type="text"
                      inputMode="decimal"
                      value={form.experience || ""}
                      onChange={e => {
                        const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                        const parts = cleaned.split(".");
                        const val = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
                        setForm({ ...form, experience: val });
                      }}
                    />
                  </div>
                </div>
                <div className="auth-fields-grid-2">
                  <div className="auth-field">
                    <label>Mobile Number</label>
                    <PhoneInput
                      value={form.mobile || ""}
                      onChange={(val) => setForm({ ...form, mobile: val })}
                    />
                  </div>
                  <div className="auth-field">
                    <label>City</label>
                    <input
                      className="auth-input"
                      placeholder="e.g. Ahmedabad"
                      value={form.city || ""}
                      onChange={e => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                </div>

                <div className="auth-fields-grid-2">
                  <div className="auth-field">
                    <label>State</label>
                    <input
                      className="auth-input"
                      placeholder="e.g. Gujarat"
                      value={form.state || ""}
                      onChange={e => setForm({ ...form, state: e.target.value })}
                    />
                  </div>
                  <div className="auth-field">
                    <label>Full Address</label>
                    <input
                      className="auth-input"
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
            className="auth-submit-btn"
            onClick={handleRegister}
            disabled={loading}
          >
            <FaUserPlus />
            <span>{loading ? "Creating Account..." : "Complete Registration"}</span>
          </button>

          <div className="auth-footer-link">
            Already have an account? <Link to="/">Sign In</Link>
          </div>

          <div className="auth-security-note">
            <BsShieldLock />
            <span>HIPAA Compliant · 256-bit Encrypted · Secure Medical Directory</span>
          </div>

        </div>
      </div>

    </div>
  );
}
