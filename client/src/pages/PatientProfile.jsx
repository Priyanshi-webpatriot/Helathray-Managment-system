import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import API from "../api";
import "../styles/patientProfile.css";
import "../styles/doctorWebsite.css";
import {
  FaUserInjured, FaPhone, FaEnvelope, FaTint, FaEdit, FaSave, FaTimes,
  FaHeartbeat, FaCheckCircle, FaCalendarCheck,
} from "react-icons/fa";
import { toast } from "react-toastify";
import PhoneInput, { validatePhoneByCountry } from "../components/PhoneInput";
import CustomSelect from "../components/CustomSelect";

export default function PatientProfile() {
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [consultationNotes, setConsultationNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    age: "",
    gender: "",
    contact: "",
    bloodGroup: "",
    medicalNotes: ""
  });

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    fetchProfileData();
  }, []);

  const fetchProfileData = async () => {
    try {
      if (!user?.id) return;

      const resProfile = await API.get("/patients/profile");
      setPatient(resProfile.data);
      setForm({
        name: resProfile.data.name || "",
        age: resProfile.data.age !== undefined && resProfile.data.age !== null
          ? String(resProfile.data.age) : "",
        gender: resProfile.data.gender || "",
        contact: resProfile.data.contact || "",
        bloodGroup: resProfile.data.bloodGroup || "",
        medicalNotes: resProfile.data.medicalNotes || ""
      });

      try {
        const resAppts = await API.get("/patient-appointments/my");
        if (Array.isArray(resAppts.data)) setAppointments(resAppts.data);
      } catch (err) {
        console.warn("Could not fetch patient appointments:", err);
      }

      try {
        const resNotes = await API.get("/consultation-notes/my-notes");
        if (Array.isArray(resNotes.data)) setConsultationNotes(resNotes.data);
      } catch (err) {
        console.warn("Could not fetch consultation notes:", err);
      }

    } catch (error) {
      console.log("Profile fetch error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!String(form.contact || "").trim()) {
      toast.warning("Contact phone number is required.");
      return;
    }
    const phoneErr = validatePhoneByCountry(form.contact);
    if (phoneErr) {
      toast.warning(phoneErr);
      return;
    }
    try {
      setSaving(true);
      const res = await API.put(
        "/patients/profile",
        {
          name: form.name.trim(),
          age: form.age ? Number(form.age) : patient?.age,
          gender: form.gender,
          contact: form.contact.trim(),
          bloodGroup: form.bloodGroup || null,
          medicalNotes: form.medicalNotes.trim() || null
        }
      );

      setPatient(res.data);
      if (form.name.trim() && user.name !== form.name.trim()) {
        const updatedUser = { ...user, name: form.name.trim() };
        localStorage.setItem("user", JSON.stringify(updatedUser));
      }

      setIsEditing(false);
      toast.success("Profile updated successfully!");
    } catch (err) {
      console.error("Profile save error:", err);
      toast.error(err.response?.data?.error || "Failed to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="pp-shell pp-loading-state">
        <div className="pp-spinner" />
        <h2 className="pp-loading-title">Loading your profile...</h2>
        <p className="pp-loading-sub">Fetching your health records securely</p>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="pp-shell pp-loading-state">
        <h2>No patient record found.</h2>
        <Link to="/" style={{ color: "#0284c7", fontWeight: "700" }}>Return to Home</Link>
      </div>
    );
  }

  const uniqueDoctorsCount = new Set(appointments.map((a) => a.doctorId || a.doctor?.id).filter(Boolean)).size;

  return (
    <div className="doctor-profile-shell">

      {/* ── PROFILE HERO HEADER BANNER (MATCHES DOCTOR PROFILE) ── */}
      <div className="doctor-profile-hero-card">
        <div className="doctor-hero-left-content">
          <div className="doctor-profile-avatar-box">
            <span>{patient.name?.[0]?.toUpperCase() || "P"}</span>
            <div className="doctor-verified-badge" title="Verified Patient">
              <FaCheckCircle />
            </div>
          </div>

          <div className="doctor-hero-info">
            <h1 className="doctor-hero-name">{patient.name}</h1>
            <div className="doctor-hero-tags-row">
              <span className="doctor-spec-tag">
                <FaEnvelope className="hero-tag-icon" />
                {patient.user?.email || user?.email || "No email"}
              </span>
              <span className="doctor-exp-tag">
                <FaPhone className="hero-tag-icon" />
                {patient.contact || "No phone"}
              </span>
              {patient.bloodGroup && (
                <span className="doctor-clinic-tag">
                  <FaTint className="hero-tag-icon" />
                  Blood Group: {patient.bloodGroup}
                </span>
              )}
              <span className="doctor-clinic-tag">
                <FaCalendarCheck className="hero-tag-icon" />
                {appointments.length} Appointments • {uniqueDoctorsCount || (appointments.length > 0 ? 1 : 0)} Doctors • {consultationNotes.length} Notes
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="doctor-open-edit-btn"
          onClick={() => setIsEditing(true)}
        >
          <FaEdit />
          <span>Edit Profile</span>
        </button>
      </div>

      {/* ── PROFILE DETAILS CARDS (MATCHES DOCTOR PROFILE) ── */}
      <div className="doctor-details-grid">

        {/* Card 1: Personal Information */}
        <div className="doctor-detail-card">
          <div className="doctor-card-header">
            <div className="doctor-card-icon-box blue">
              <FaUserInjured />
            </div>
            <div>
              <h3>Personal Information</h3>
              <p>Identity and demographic contact details</p>
            </div>
          </div>

          <div className="doctor-card-fields-list">
            <div className="doctor-info-row">
              <span className="doctor-info-label">Full Name</span>
              <strong className="doctor-info-value">{patient.name || "—"}</strong>
            </div>

            <div className="doctor-info-row">
              <span className="doctor-info-label">Age</span>
              <strong className="doctor-info-value">{patient.age ? `${patient.age} years` : "Not provided"}</strong>
            </div>

            <div className="doctor-info-row">
              <span className="doctor-info-label">Biological Sex</span>
              <strong className="doctor-info-value">{patient.gender || "Not provided"}</strong>
            </div>

            <div className="doctor-info-row">
              <span className="doctor-info-label">Contact Phone</span>
              <strong className="doctor-info-value">
                <FaPhone style={{ marginRight: 6, color: "#0284c7" }} />
                {patient.contact || "Not provided"}
              </strong>
            </div>

            <div className="doctor-info-row">
              <span className="doctor-info-label">Email Address</span>
              <strong className="doctor-info-value">
                <FaEnvelope style={{ marginRight: 6, color: "#6366f1" }} />
                {patient.user?.email || user?.email || "Not provided"}
              </strong>
            </div>

            <div className="doctor-info-row">
              <span className="doctor-info-label">Patient ID</span>
              <strong className="doctor-info-value" style={{ color: "#0284c7" }}>#PAT-{patient.id}</strong>
            </div>
          </div>
        </div>

        {/* Card 2: Health Information */}
        <div className="doctor-detail-card">
          <div className="doctor-card-header">
            <div className="doctor-card-icon-box teal">
              <FaHeartbeat />
            </div>
            <div>
              <h3>Health Information</h3>
              <p>Blood group, clinical notes, and allergies</p>
            </div>
          </div>

          <div className="doctor-card-fields-list">
            <div className="doctor-info-row">
              <span className="doctor-info-label">Blood Group</span>
              {patient.bloodGroup ? (
                <span className="pp-blood-pill">{patient.bloodGroup}</span>
              ) : (
                <strong className="doctor-info-value" style={{ color: "#94a3b8" }}>Not specified</strong>
              )}
            </div>

            <div className="doctor-info-row">
              <span className="doctor-info-label">Account Role</span>
              <strong className="doctor-info-value" style={{ textTransform: "capitalize", color: "#0284c7" }}>
                {user?.role || "Patient"}
              </strong>
            </div>

            <div className="doctor-info-row full">
              <span className="doctor-info-label">Medical History &amp; Drug Allergies</span>
              <p className="doctor-address-block">
                {patient.medicalNotes ? (
                  <span>{patient.medicalNotes}</span>
                ) : (
                  <span style={{ color: "#94a3b8" }}>
                    No conditions, allergies, or medications documented yet. Click &quot;Edit Profile&quot; to add your medical history.
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* ── EDIT PROFILE MODAL ── */}
      {isEditing && (
        <div className="patient-modal-overlay" onClick={() => setIsEditing(false)}>
          <div className="patient-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="patient-modal-header">
              <div>
                <h3>Edit Profile</h3>
                <p>Update your personal details and medical history</p>
              </div>
              <button
                type="button"
                className="patient-modal-close-btn"
                onClick={() => setIsEditing(false)}
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="patient-modal-body">
                <div className="modal-form-grid">
                  <div className="modal-form-field">
                    <label>Full Name</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>

                  <div className="modal-form-field">
                    <label>Age (Years)</label>
                    <input
                      type="number"
                      min="1"
                      max="125"
                      required
                      value={form.age}
                      onChange={(e) => setForm({ ...form, age: e.target.value })}
                    />
                  </div>

                  <div className="modal-form-field">
                    <label>Biological Sex</label>
                    <CustomSelect
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </CustomSelect>
                  </div>

                  <div className="modal-form-field">
                    <label>Contact Phone</label>
                    <PhoneInput
                      required
                      value={form.contact}
                      onChange={(val) => setForm({ ...form, contact: val })}
                    />
                  </div>

                  <div className="modal-form-field full-span">
                    <label>Blood Group</label>
                    <CustomSelect
                      value={form.bloodGroup}
                      onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                    >
                      <option value="">Not Specified</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                    </CustomSelect>
                  </div>

                  <div className="modal-form-field full-span">
                    <label>Medical History, Drug Allergies &amp; Chronic Notes</label>
                    <textarea
                      rows="4"
                      placeholder="Document any chronic conditions, known drug allergies, or ongoing medications..."
                      value={form.medicalNotes}
                      onChange={(e) => setForm({ ...form, medicalNotes: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="patient-modal-footer">
                <button
                  type="button"
                  className="modal-cancel-btn"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="modal-save-btn"
                >
                  <FaSave />
                  <span>{saving ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
