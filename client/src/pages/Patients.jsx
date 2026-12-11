import "../styles/patient.css";
import "../styles/chatbox.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState } from "react";
import API from "../api";


import ChatBox from "../components/ChatBox.jsx";
import { useNavigate } from "react-router-dom";
import { FaUserInjured, FaArrowLeft, FaEdit, FaTrash, FaPlus, FaCheck, FaTimes, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { BsThreeDotsVertical, BsInbox } from "react-icons/bs";
import { toast } from "react-toastify";
import CustomSelect from "../components/CustomSelect.jsx";
import PhoneInput, { validatePhoneByCountry } from "../components/PhoneInput";
import { PROFILE_TEXT_MAX_LENGTHS, validateProfileText } from "../utils/profileTextValidation";

export default function Patients() {
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});
  const [patients, setPatients] = useState([]);
  const [editingId, setEditingId] = useState(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 5;

  const [form, setForm] = useState({
    name: "",
    age: "",
    gender: "",
    contact: "",
    email: "",
    password: "",
    bloodGroup: "",
    status: "ACTIVE",
    medicalNotes: "",
  });

  const getUserRole = () => {
    return JSON.parse(localStorage.getItem("user"))?.role;
  };

  const fetchPatients = async () => {
    try {
      const user = JSON.parse(localStorage.getItem("user"));

      const res = await API.get("/patients", {
        headers: {
          role: user?.role,
          userid: user?.id,
        },
      });

      setPatients(res.data);
    } catch (error) {
      console.error("Error fetching patients", error);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  // Pagination Logic
  const indexOfLast = currentPage * recordsPerPage;
  const indexOfFirst = indexOfLast - recordsPerPage;
  const currentPatients = patients.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.ceil(patients.length / recordsPerPage);

  // Validation
  const validate = () => {
    let newErrors = {};
    const trimmedName = String(form.name || "").trim();
    const numericAge = Number(form.age);

    if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 100) {
      newErrors.name = "Name must be between 2 and 100 characters";
    }
    const nameError = validateProfileText(form.name, "name", { required: true });
    if (nameError) newErrors.name = nameError;
    if (form.age === "" || !Number.isInteger(numericAge) || numericAge < 0 || numericAge > 150) {
      newErrors.age = "Age must be a whole number between 0 and 150";
    }
    if (!["Male", "Female", "Other"].includes(String(form.gender || ""))) {
      newErrors.gender = "Valid gender is required";
    }
    if (!form.contact) {
      newErrors.contact = "Contact is required";
    } else {
      const phoneErr = validatePhoneByCountry(form.contact);
      if (phoneErr) newErrors.contact = phoneErr;
    }
    if (!["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].includes(String(form.bloodGroup || ""))) {
      newErrors.bloodGroup = "Valid blood group is required";
    }
    if (!["ACTIVE", "CRITICAL", "DISCHARGED"].includes(String(form.status || "").toUpperCase())) {
      newErrors.status = "Valid status is required";
    }
    if (form.medicalNotes && String(form.medicalNotes).length > 2000) {
      newErrors.medicalNotes = "Medical notes cannot exceed 2000 characters";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Create
  const handleCreate = async () => {
    try {
      if (!validate()) return;

      const user = JSON.parse(localStorage.getItem("user"));

      await API.post("/patients", form, {
        headers: { role: user?.role },
      });

      toast.success("Patient created successfully!");
      fetchPatients();
      resetForm();
      setCurrentPage(1); // reset page
    } catch (err) {
      toast.error(err.response?.data?.error || "Error creating patient");
    }
  };

  // Edit
  const handleEdit = (patient) => {
    setForm({
      name: patient.name,
      age: patient.age,
      gender: patient.gender,
      contact: patient.contact,
      email: patient.user?.email || "",
      password: "",
      bloodGroup: patient.bloodGroup || "",
      status: patient.status || "ACTIVE",
      medicalNotes: patient.medicalNotes || "",
    });
    setEditingId(patient.id);
  };

  // Update
  const handleUpdate = async () => {
    try {
      if (!validate()) return;

      const user = JSON.parse(localStorage.getItem("user"));

      await API.put(`/patients/${editingId}`, form, {
        headers: { role: user?.role },
      });

      toast.success("Patient updated successfully!");
      fetchPatients();
      resetForm();
      setCurrentPage(1);
    } catch (err) {
      toast.error(err.response?.data?.error || "Error updating patient");
    }
  };

  // Delete
  const handleDelete = (id) => {
    toast(
      ({ closeToast }) => (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <span style={{ fontSize: "13.5px", fontWeight: "600", color: "#1e293b" }}>
            Are you sure you want to delete this patient profile?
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
                  const user = JSON.parse(localStorage.getItem("user"));
                  await API.delete(`/patients/${id}`, {
                    headers: { role: user?.role },
                  });

                  toast.success("Patient deleted successfully!");
                  fetchPatients();
                  setCurrentPage(1);
                } catch (err) {
                  toast.error(err.response?.data?.error || "Error deleting patient");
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
      age: "",
      gender: "",
      contact: "",
      email: "",
      password: "",
      bloodGroup: "",
      status: "ACTIVE",
      medicalNotes: "",
    });
    setEditingId(null);
    setErrors({});
  };

  return (
    <div className={tw("patients-page")}>
      {/* Header */}
      <div className={tw("header")}>
        <div className={tw("header-title-group")}>
          <button
            className={tw("back-btn")}
            onClick={() => navigate(-1)}
            title="Go back"
          >
            <FaArrowLeft />
            <span>Back</span>
          </button>
          <h2>
            <FaUserInjured className={tw("header-icon")} />
            <span>Patient Management</span>
          </h2>
        </div>
        <span className={tw("header-badge")}>{patients.length} Records</span>
      </div>

      {/* Form Panel */}
      <div className={tw("form")}>
        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Patient Name</label>
          <input
            placeholder="Full Name"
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
          <label className={tw("form-label")}>Age</label>
          <input
            type="number"
            min="0"
            max="150"
            step="1"
            placeholder="Age"
            value={form.age}
            onChange={(e) => {
              setForm({ ...form, age: e.target.value });
              setErrors({ ...errors, age: "" });
            }}
          />
          {errors.age && <span className={tw("error")}>{errors.age}</span>}
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Gender</label>
          <CustomSelect
            value={form.gender}
            onChange={(e) => {
              setForm({ ...form, gender: e.target.value });
              setErrors({ ...errors, gender: "" });
            }}
          >
            <option value="">Select Gender</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </CustomSelect>
          {errors.gender && <span className={tw("error")}>{errors.gender}</span>}
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Contact Phone</label>
          <PhoneInput
            value={form.contact}
            onChange={(val) => {
              setForm({ ...form, contact: val });
              setErrors({ ...errors, contact: "" });
            }}
          />
          {errors.contact && <span className={tw("error")}>{errors.contact}</span>}
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Blood Group</label>
          <CustomSelect
            value={form.bloodGroup}
            onChange={(e) => {
              setForm({ ...form, bloodGroup: e.target.value });
              setErrors({ ...errors, bloodGroup: "" });
            }}
          >
            <option value="">Select Blood Group</option>
            <option value="A+">A+</option>
            <option value="A-">A-</option>
            <option value="B+">B+</option>
            <option value="B-">B-</option>
            <option value="O+">O+</option>
            <option value="O-">O-</option>
            <option value="AB+">AB+</option>
            <option value="AB-">AB-</option>
          </CustomSelect>
          {errors.bloodGroup && <span className={tw("error")}>{errors.bloodGroup}</span>}
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Clinical Status</label>
          <CustomSelect
            value={form.status}
            onChange={(e) => {
              setForm({ ...form, status: e.target.value });
              setErrors({ ...errors, status: "" });
            }}
          >
            <option value="">Select Status</option>
            <option value="ACTIVE">Active</option>
            <option value="CRITICAL">Critical</option>
            <option value="DISCHARGED">Discharged</option>
          </CustomSelect>
          {errors.status && <span className={tw("error")}>{errors.status}</span>}
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Email Address</label>
          <input
            placeholder="patient@mail.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Medical Notes</label>
          <input
            placeholder="e.g. Allergy, hypertension history"
            value={form.medicalNotes}
            onChange={(e) => setForm({ ...form, medicalNotes: e.target.value })}
          />
        </div>

        <div className={tw("form-group")}>
          <label className={tw("form-label")}>Password {editingId && "(Leave blank to keep)"}</label>
          <input
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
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
              <span>Register Patient</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className={tw("table-wrapper")}>
        {patients.length === 0 ? (
          <div className={tw("empty")}>
            <BsInbox size={28} style={{ marginBottom: "8px", opacity: 0.5 }} />
            <p>No patient records registered</p>
          </div>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Age / Sex</th>
                  <th>Contact</th>
                  <th>Blood</th>
                  <th>Clinical Status</th>
                  <th>Email</th>
                  <th>Medical Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {currentPatients.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className={tw("table-cell-bold")}>{p.name}</div>
                    </td>
                    <td>
                      <span>{p.age} yrs • {p.gender}</span>
                    </td>
                    <td>
                      <span className={tw("table-cell-muted")}>{p.contact}</span>
                    </td>
                    <td>
                      <span className={tw("blood-group-badge")}>{p.bloodGroup || "N/A"}</span>
                    </td>
                    <td>
                      <span className={tw(`status status-${p.status?.toLowerCase()}`)}>
                        <span className={tw("status-dot")}></span>
                        {p.status || "N/A"}
                      </span>
                    </td>
                    <td>
                      <span className={tw("table-cell-muted")}>{p.user?.email || "—"}</span>
                    </td>
                    <td>
                      <span className={tw("notes-snippet")}>{p.medicalNotes || "—"}</span>
                    </td>
                    <td>
                      <div className={tw("action-menu")}>
                        <button className={tw("dots-btn")} title="Actions">
                          <BsThreeDotsVertical />
                        </button>

                        <div className={tw("dropdown")}>
                          <button onClick={() => handleEdit(p)}>
                            <FaEdit /> Edit
                          </button>
                          <button className={tw("delete-opt")} onClick={() => handleDelete(p.id)}>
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

      <ChatBox />
    </div>
  );
}
