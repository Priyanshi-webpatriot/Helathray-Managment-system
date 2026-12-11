import "../styles/doctorWebsite.css";
import "../styles/patientWebsite.css";
import { tw } from "../utils/cssUtilities.js";
import { useState, useEffect } from "react";
import API from "../api";
import { toast } from "react-toastify";
import PhoneInput, { validatePhoneByCountry } from "../components/PhoneInput";
import { PROFILE_TEXT_MAX_LENGTHS, validateProfileTextFields } from "../utils/profileTextValidation";
import { useNavigate } from "react-router-dom";
import {
  FaUserMd,
  FaEdit,
  FaHospital,
  FaMapMarkerAlt,
  FaClock,
  FaPhoneAlt,
  FaEnvelope,
  FaAward,
  FaTimes,
  FaCheckCircle,
  FaArrowLeft,
  FaBuilding,
  FaStethoscope,
} from "react-icons/fa";


export default function DoctorProfile() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "null");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [doctorId, setDoctorId] = useState(null);

  const [form, setForm] = useState({
    name: "",
    specialty: "",
    experience: "",
    mobile: "",
    email: "",
    clinicName: "",
    city: "",
    state: "",
    address: "",
    timing: "",
  });

  // Modal edit form state
  const [editForm, setEditForm] = useState({ ...form });

  const fetchDoctorProfile = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setLoading(true);
      const meRes = await API.get("/auth/me");
      const verifiedUser = meRes.data;
      if (!verifiedUser || !["doctor", "admin"].includes(String(verifiedUser.role || "").toLowerCase())) {
        toast.error("Access denied. Doctor profile is only accessible to logged-in doctors.", {
          toastId: "doctor-profile-access-error",
        });
        navigate("/");
        return;
      }

      const doctorIdToFetch = verifiedUser.id;
      const res = await API.get(`/doctors/profile/${doctorIdToFetch}`);
      const doc = res.data;

      setDoctorId(doc.id);
      const profileData = {
        name: doc.name || user.name || "",
        specialty: doc.specialty || "",
        experience: doc.experience || "",
        mobile: doc.mobile || "",
        email: doc.user?.email || user.email || "",
        clinicName: doc.clinicName || "",
        city: doc.city || "",
        state: doc.state || "",
        address: doc.address || "",
        timing: doc.timing || "",
      };
      setForm(profileData);
      setEditForm(profileData);
    } catch (error) {
      console.error("Failed to load doctor profile:", error);
      toast.error(error.response?.data?.error || "Could not fetch doctor profile details.", {
        toastId: "doctor-profile-error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctorProfile();
  }, []);

  const openEditModal = () => {
    const cleanField = (val) => (val === "N/A" ? "" : val || "");
    setEditForm({
      name: cleanField(form.name),
      specialty: cleanField(form.specialty),
      experience: cleanField(form.experience),
      mobile: cleanField(form.mobile),
      email: cleanField(form.email),
      clinicName: cleanField(form.clinicName),
      city: cleanField(form.city),
      state: cleanField(form.state),
      address: cleanField(form.address),
      timing: cleanField(form.timing),
    });
    setIsEditModalOpen(true);
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!doctorId) {
      toast.error("Doctor profile ID not found.");
      return;
    }
    const textErrors = validateProfileTextFields(editForm, [
      { field: "name", required: true },
      { field: "specialty" },
      { field: "clinicName" },
      { field: "city" },
      { field: "state" },
    ]);
    const textError = Object.values(textErrors)[0];
    if (textError) {
      toast.warning(textError);
      return;
    }
    const mobileErr = validatePhoneByCountry(editForm.mobile);
    if (mobileErr) {
      toast.warning(mobileErr);
      return;
    }
    if (editForm.experience && editForm.experience !== "N/A" && String(editForm.experience).trim() !== "" && !/^\d{1,2}(\.\d+)?$/.test(String(editForm.experience).trim())) {
      toast.warning("Experience (Years) must be max 2 digits (e.g. 12 or 0.5).");
      return;
    }

    try {
      setSaving(true);
      await API.put(`/doctors/${doctorId}`, editForm);

      // Update localStorage user name if changed
      if (editForm.name && user) {
        const updatedUser = { ...user, name: editForm.name };
        localStorage.setItem("user", JSON.stringify(updatedUser));
      }

      setForm({ ...editForm });
      toast.success("Doctor practice profile updated successfully!");
      setIsEditModalOpen(false);
      fetchDoctorProfile();
    } catch (error) {
      console.error("Failed to update profile:", error);
      toast.error(error.response?.data?.error || "Failed to save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={tw("doctor-profile-loading")}>
        <div className={tw("loading-spinner")}></div>
        <p>Loading Doctor Practice Profile...</p>
      </div>
    );
  }

  return (
    <div className={tw("doctor-profile-shell")}>
      {/* ── BREADCRUMB / BACK ── */}
      <div className={tw("doctor-profile-nav")}>
        <button
          type="button"
          className={tw("doctor-profile-back-btn")}
          onClick={() => navigate("/dashboard")}
        >
          <FaArrowLeft />
          <span>Back to Dashboard</span>
        </button>
      </div>

      {/* ── PROFILE HERO HEADER BANNER ── */}
      <div className={tw("doctor-profile-hero-card")}>
        <div className={tw("doctor-hero-left-content")}>
          <div className={tw("doctor-profile-avatar-box")}>
            <span>{form.name?.[0]?.toUpperCase() || "D"}</span>
            <div className={tw("doctor-verified-badge")} title="Verified Practitioner">
              <FaCheckCircle />
            </div>
          </div>

          <div className={tw("doctor-hero-info")}>
            <h1 className={tw("doctor-hero-name")}>Dr. {form.name}</h1>
            <div className={tw("doctor-hero-tags-row")}>
              <span className={tw("doctor-spec-tag")}>
                <FaStethoscope className={tw("hero-tag-icon")} />
                {form.specialty || "N/A"}
              </span>
              <span className={tw("doctor-exp-tag")}>
                <FaAward className={tw("hero-tag-icon")} />
                {form.experience && form.experience !== "N/A" ? `${form.experience} Years Experience` : "N/A"}
              </span>
              {form.clinicName && (
                <span className={tw("doctor-clinic-tag")}>
                  <FaHospital className={tw("hero-tag-icon")} />
                  {form.clinicName}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          className={tw("doctor-open-edit-btn")}
          onClick={openEditModal}
        >
          <FaEdit />
          <span>Edit Profile</span>
        </button>
      </div>

      {/* ── PRACTICE PROFILE DETAILS CARDS ── */}
      <div className={tw("doctor-details-grid")}>
        {/* Card 1: Clinical Practice Overview */}
        <div className={tw("doctor-detail-card")}>
          <div className={tw("doctor-card-header")}>
            <div className={tw("doctor-card-icon-box blue")}>
              <FaUserMd />
            </div>
            <div>
              <h3>Clinical Practice Details</h3>
              <p>Specialization and consultation credentials</p>
            </div>
          </div>

          <div className={tw("doctor-card-fields-list")}>
            <div className={tw("doctor-info-row")}>
              <span className={tw("doctor-info-label")}>Doctor Name</span>
              <strong className={tw("doctor-info-value")}>Dr. {form.name}</strong>
            </div>

            <div className={tw("doctor-info-row")}>
              <span className={tw("doctor-info-label")}>Medical Specialty</span>
              <strong className={tw("doctor-info-value")}>{form.specialty || "N/A"}</strong>
            </div>

            <div className={tw("doctor-info-row")}>
              <span className={tw("doctor-info-label")}>Clinical Experience</span>
              <strong className={tw("doctor-info-value")}>{form.experience && form.experience !== "N/A" ? `${form.experience} Years` : "N/A"}</strong>
            </div>
          </div>
        </div>

        {/* Card 2: Hospital & Location Details */}
        <div className={tw("doctor-detail-card")}>
          <div className={tw("doctor-card-header")}>
            <div className={tw("doctor-card-icon-box teal")}>
              <FaHospital />
            </div>
            <div>
              <h3>Clinic Location &amp; Contact</h3>
              <p>Physical outpatient center and patient contact</p>
            </div>
          </div>

          <div className={tw("doctor-card-fields-list")}>
            <div className={tw("doctor-info-row")}>
              <span className={tw("doctor-info-label")}>Hospital / Clinic</span>
              <strong className={tw("doctor-info-value")}>{form.clinicName || "N/A"}</strong>
            </div>

            <div className={tw("doctor-info-row")}>
              <span className={tw("doctor-info-label")}>Contact Phone</span>
              <strong className={tw("doctor-info-value")}>
                <FaPhoneAlt style={{ marginRight: 6, color: "#0284c7" }} />
                {form.mobile || "N/A"}
              </strong>
            </div>

            <div className={tw("doctor-info-row")}>
              <span className={tw("doctor-info-label")}>Account Email</span>
              <strong className={tw("doctor-info-value")}>
                <FaEnvelope style={{ marginRight: 6, color: "#6366f1" }} />
                {form.email || user?.email || "—"}
              </strong>
            </div>

            <div className={tw("doctor-info-row")}>
              <span className={tw("doctor-info-label")}>City &amp; State</span>
              <strong className={tw("doctor-info-value")}>
                <FaBuilding style={{ marginRight: 6, color: "#0284c7" }} />
                {form.city || "N/A"}{form.state && form.state !== "N/A" ? `, ${form.state}` : ""}
              </strong>
            </div>

            <div className={tw("doctor-info-row full")}>
              <span className={tw("doctor-info-label")}>Clinic Address</span>
              <p className={tw("doctor-address-block")}>
                <FaMapMarkerAlt style={{ marginRight: 6, color: "#e11d48", flexShrink: 0, marginTop: 2 }} />
                <span>{form.address || "N/A"}</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── DOCTOR EDIT PROFILE MODAL (EXACT SAME DESIGN AS PATIENT DASHBOARD) ── */}
      {isEditModalOpen && (
        <div
          className={tw("patient-modal-overlay")}
          onClick={() => !saving && setIsEditModalOpen(false)}
        >
          <div className={tw("patient-modal-card")} onClick={(e) => e.stopPropagation()}>
            <div className={tw("patient-modal-header")}>
              <div>
                <h3>Update Practice Profile</h3>
                <p>Keep your clinical OPD details, specialty, and clinic location up to date</p>
              </div>
              <button
                type="button"
                className={tw("patient-modal-close-btn")}
                onClick={() => setIsEditModalOpen(false)}
                disabled={saving}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className={tw("patient-modal-body")}>
                <div className={tw("modal-form-grid")}>
                  <div className={tw("modal-form-field")}>
                    <label>Doctor Full Name *</label>
                    <input
                      type="text"
                      required
                      maxLength={PROFILE_TEXT_MAX_LENGTHS.name}
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      placeholder="e.g. Piyush Sharma"
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Medical Specialty</label>
                    <input
                      type="text"
                      maxLength={PROFILE_TEXT_MAX_LENGTHS.specialty}
                      value={editForm.specialty}
                      onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })}
                      placeholder="e.g. Ophthalmology"
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Experience (Years)</label>
                    <input
                      type="text"
                      maxLength={4}
                      inputMode="decimal"
                      value={editForm.experience === "N/A" ? "" : editForm.experience}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                        const parts = cleaned.split(".");
                        const intPart = (parts[0] || "").slice(0, 2);
                        const val = parts.length > 1 ? `${intPart}.${parts.slice(1).join("")}` : intPart;
                        setEditForm({ ...editForm, experience: val });
                      }}
                      placeholder="e.g. 7 or 0.5"
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Contact Phone</label>
                    <PhoneInput
                      value={editForm.mobile}
                      onChange={(val) => setEditForm({ ...editForm, mobile: val })}
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Clinic / Hospital Name</label>
                    <input
                      type="text"
                      maxLength={PROFILE_TEXT_MAX_LENGTHS.clinicName}
                      value={editForm.clinicName}
                      onChange={(e) => setEditForm({ ...editForm, clinicName: e.target.value })}
                      placeholder="e.g. Spandan Hospital"
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>City</label>
                    <input
                      type="text"
                      maxLength={PROFILE_TEXT_MAX_LENGTHS.city}
                      value={editForm.city}
                      onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                      placeholder="e.g. Ahmedabad"
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>State / Province</label>
                    <input
                      type="text"
                      maxLength={PROFILE_TEXT_MAX_LENGTHS.state}
                      value={editForm.state}
                      onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                      placeholder="e.g. Gujarat"
                    />
                  </div>

                  <div className={tw("modal-form-field full-span")}>
                    <label>Full Clinic Address</label>
                    <textarea
                      rows={3}
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      placeholder="e.g. Suvidha Complex, near Vejalpur Bus Stop"
                    />
                  </div>
                </div>
              </div>

              <div className={tw("patient-modal-footer")}>
                <button
                  type="button"
                  className={tw("modal-cancel-btn")}
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={tw("modal-save-btn")}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
