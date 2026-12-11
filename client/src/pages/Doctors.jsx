import "../styles/doctor.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState } from "react";
import API from "../api";

import { useNavigate } from "react-router-dom";
import { FaUserMd, FaArrowLeft, FaEdit, FaTrash, FaPlus, FaCheck, FaTimes, FaPhone, FaEnvelope, FaBriefcase, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { BsThreeDotsVertical, BsHospital, BsInbox } from "react-icons/bs";
import { toast } from "react-toastify";
import { PROFILE_TEXT_MAX_LENGTHS, validateProfileTextFields } from "../utils/profileTextValidation";

export default function Doctors() {
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});
  const [doctors, setDoctors] = useState([]);
  const [editingId, setEditingId] = useState(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 5;

  const [form, setForm] = useState({
    name: "",
    specialty: "",
    experience: "",
    mobile: "",
    email: "",
    password: "",
    clinicName: "",
    city: "",
    state: "",
  });

  const getUserRole = () => {
    return JSON.parse(localStorage.getItem("user"))?.role;
  };

  const fetchDoctors = async () => {
    try {
      const res = await API.get("/doctors");
      setDoctors(res.data);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  // Pagination logic
  const indexOfLast = currentPage * recordsPerPage;
  const indexOfFirst = indexOfLast - recordsPerPage;
  const currentDoctors = doctors.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.ceil(doctors.length / recordsPerPage);

  // Validation
  const validate = () => {
    let newErrors = {};
    const trimmedName = String(form.name || "").trim();

    if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 100) {
      newErrors.name = "Name must be between 2 and 100 characters";
    }
    const textErrors = validateProfileTextFields(form, [
      { field: "name", required: true },
      { field: "specialty", required: true },
      { field: "clinicName" },
      { field: "city" },
      { field: "state" },
    ]);
    Object.assign(newErrors, textErrors);
    if (!form.specialty || String(form.specialty).trim().length > 100) {
      newErrors.specialty = "Valid specialty is required (max 100 chars)";
    }
    if (!form.experience || String(form.experience).trim().length > 50) {
      newErrors.experience = "Valid experience is required (max 50 chars)";
    }
    if (!form.mobile) {
      newErrors.mobile = "Mobile is required";
    } else if (!/^\d{10}$/.test(String(form.mobile).trim())) {
      newErrors.mobile = "Mobile must be exactly 10 digits";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Create
  const handleCreate = async () => {
    try {
      if (!validate()) return;

      await API.post("/doctors", form, {
        headers: { role: getUserRole() },
      });

      toast.success("Doctor created successfully!");
      fetchDoctors();
      resetForm();
      setCurrentPage(1); // reset page
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to create doctor");
    }
  };

  // Edit
  const handleEdit = (doctor) => {
    setForm({
      name: doctor.name,
      specialty: doctor.specialty,
      experience: doctor.experience,
      mobile: doctor.mobile,
      email: doctor.user?.email || "",
      clinicName: doctor.clinicName === "N/A" ? "" : doctor.clinicName || "",
      city: doctor.city === "N/A" ? "" : doctor.city || "",
      state: doctor.state === "N/A" ? "" : doctor.state || "",
    });
    setEditingId(doctor.id);
  };

  // Update
  const handleUpdate = async () => {
    try {
      if (!validate()) return;

      await API.put(`/doctors/${editingId}`, form, {
        headers: { role: getUserRole() },
      });

      toast.success("Doctor updated successfully!");
      fetchDoctors();
      resetForm();
      setCurrentPage(1);
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to update doctor");
    }
  };

  // Delete
  const handleDelete = (id) => {
    toast(
      ({ closeToast }) => (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <span style={{ fontSize: "13.5px", fontWeight: "600", color: "#1e293b" }}>
            Are you sure you want to delete this Doctor profile?
          </span>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
            <button
              onClick={closeToast}
              style={{
                padding: "5px 12px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#475569",
                fontSize: "12px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button
              onClick={async () => {
                closeToast();
                try {
                  await API.delete(`/doctors/${id}`, {
                    headers: { role: getUserRole() },
                  });

                  toast.success("Doctor deleted successfully!");
                  fetchDoctors();
                  setCurrentPage(1);
                } catch (error) {
                  toast.error(error.response?.data?.error || "Failed to delete doctor");
                }
              }}
              style={{
                padding: "5px 12px",
                borderRadius: "6px",
                border: "none",
                background: "#ef4444",
                color: "#ffffff",
                fontSize: "12px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ),
      {
        autoClose: 5000,
        closeOnClick: false,
        draggable: false,
        position: "top-center",
      }
    );
  };

  // Reset Form
  const resetForm = () => {
    setForm({
      name: "",
      specialty: "",
      experience: "",
      mobile: "",
      email: "",
      password: "",
      clinicName: "",
      city: "",
      state: "",
    });
    setEditingId(null);
    setErrors({});
  };

  return (
    <div className={tw("doctor-page")}>
      {/* Header */}
      <div className={tw("header")}>
        <div className={tw("header-title-group")}>
          <button className={tw("back-btn")} onClick={() => navigate(-1)} title="Go back">
            <FaArrowLeft />
            <span>Back</span>
          </button>
          <h2>
            <FaUserMd className={tw("header-icon")} />
            <span>Medical Staff Management</span>
          </h2>
        </div>
        <span className={tw("header-badge")}>{doctors.length} Records</span>
      </div>

      {/* Form Panel */}
      <div className={tw("form")}>
        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Doctor Full Name</label>
          <input
            placeholder="Dr. Full Name"
            maxLength={PROFILE_TEXT_MAX_LENGTHS.name}
            value={form.name}
            onChange={(e) => {
              setForm({ ...form, name: e.target.value });
              setErrors({ ...errors, name: "" });
            }}
          />
          {errors.name && <span className={tw("error")}>{errors.name}</span>}
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Medical Specialty</label>
          <input
            placeholder="e.g. Cardiology, Neurology"
            maxLength={PROFILE_TEXT_MAX_LENGTHS.specialty}
            value={form.specialty}
            onChange={(e) => {
              setForm({ ...form, specialty: e.target.value });
              setErrors({ ...errors, specialty: "" });
            }}
          />
          {errors.specialty && (
            <span className={tw("error")}>{errors.specialty}</span>
          )}
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Experience (Years)</label>
          <input
            type="text"
            inputMode="decimal"
            placeholder="e.g. 12 or 0.5"
            value={form.experience}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^0-9.]/g, "");
              const parts = cleaned.split(".");
              const intPart = (parts[0] || "").slice(0, 2);
              const val = parts.length > 1 ? `${intPart}.${parts.slice(1).join("")}` : intPart;
              setForm({ ...form, experience: val });
              setErrors({ ...errors, experience: "" });
            }}
          />
          {errors.experience && (
            <span className={tw("error")}>{errors.experience}</span>
          )}
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Official Email</label>
          <input
            placeholder="doctor@hospital.org"
            value={form.email}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value });
              setErrors({ ...errors, email: "" });
            }}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Password {editingId && "(Leave blank to keep current)"}</label>
          <input
            type="password"
            placeholder="Secure password"
            value={form.password}
            onChange={(e) => {
              setForm({ ...form, password: e.target.value });
              setErrors({ ...errors, password: "" });
            }}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Clinic / Hospital Name</label>
          <input
            placeholder="e.g. ABC CLINIC"
            maxLength={PROFILE_TEXT_MAX_LENGTHS.clinicName}
            value={form.clinicName || ""}
            onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>City</label>
          <input
            placeholder="e.g. London, Toronto, New York, Mumbai"
            maxLength={PROFILE_TEXT_MAX_LENGTHS.city}
            value={form.city || ""}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>State</label>
          <input
            placeholder="e.g. Madhya Pradesh"
            maxLength={PROFILE_TEXT_MAX_LENGTHS.state}
            value={form.state || ""}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Full Address</label>
          <input
            placeholder="e.g. Khedi Road, Near Civil Lines"
            value={form.address || ""}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>OPD Timings</label>
          <input
            placeholder="e.g. 09:00 AM - 08:00 PM"
            value={form.timing || ""}
            onChange={(e) => setForm({ ...form, timing: e.target.value })}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Direct Mobile</label>
          <input
            placeholder="3425678904"
            value={form.mobile}
            onChange={(e) => {
              setForm({ ...form, mobile: e.target.value });
              setErrors({ ...errors, mobile: "" });
            }}
          />
          {errors.mobile && (
            <span className={tw("error")}>{errors.mobile}</span>
          )}
        </div>

        <div className={tw("form-actions-row")}>
          {editingId ? (
            <>
              <button className={tw("update-btn")} onClick={handleUpdate}>
                <FaCheck />
                <span>Save Changes</span>
              </button>
              <button className={tw("cancel-btn")} onClick={resetForm}>
                <FaTimes />
                <span>Cancel</span>
              </button>
            </>
          ) : (
            <button className={tw("add-btn")} onClick={handleCreate}>
              <FaPlus />
              <span>Add Doctor</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className={tw("table-wrapper")}>
        {doctors.length === 0 ? (
          <div className={tw("empty")}>
            <BsInbox size={28} style={{ marginBottom: "8px", opacity: 0.5 }} />
            <p>No Doctor profiles recorded</p>
          </div>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Clinical Specialty</th>
                  <th>Experience</th>
                  <th>Contact Mobile</th>
                  <th>Email Address</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {currentDoctors.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className={tw("table-cell-bold")}>{d.name}</div>
                    </td>
                    <td>
                      <span className={tw("doctor-specialty-chip")}>{d.specialty}</span>
                    </td>
                    <td>
                      <span className={tw("experience-badge")}>{d.experience} Years</span>
                    </td>
                    <td>
                      <span className={tw("table-cell-muted")}>{d.mobile || "—"}</span>
                    </td>
                    <td>
                      <span className={tw("table-cell-muted")}>{d.user?.email || "—"}</span>
                    </td>
                    <td>
                      <div className={tw("action-menu")}>
                        <button className={tw("dots-btn")} title="Actions">
                          <BsThreeDotsVertical />
                        </button>

                        <div className={tw("dropdown")}>
                          <button onClick={() => handleEdit(d)}>
                            <FaEdit /> Edit
                          </button>
                          <button className={tw("delete-opt")} onClick={() => handleDelete(d.id)}>
                            <FaTrash /> Delete
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination UI */}
            <div className={tw("pagination")}>
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(currentPage - 1)}
              >
                <FaChevronLeft />
                <span>Prev</span>
              </button>

              <span className={tw("pagination-page-indicator")}>
                Page {currentPage} of {totalPages || 1}
              </span>

              <button
                disabled={currentPage === totalPages || totalPages === 0}
                onClick={() => setCurrentPage(currentPage + 1)}
              >
                <span>Next</span>
                <FaChevronRight />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
