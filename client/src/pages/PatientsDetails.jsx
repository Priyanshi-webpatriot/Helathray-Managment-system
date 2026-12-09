import { useEffect, useState, useMemo } from "react";
import API from "../api";
import "../styles/patient.css";
import "../styles/chatbox.css";
import "../styles/consultation.css";
import DoctorChatBox from "../components/DoctorChatBox.jsx";
import ConsultationNote from "../components/ConsultationNote.jsx";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FaArrowLeft, FaChevronLeft, FaChevronRight, FaTimes, FaUserInjured, FaNotesMedical, FaExpandAlt, FaCopy, FaSearch } from "react-icons/fa";
import { BsActivity, BsInbox } from "react-icons/bs";
import { HiOutlineSparkles } from "react-icons/hi";
import { toast } from "react-toastify";
import { formatTimeTo12Hour, getTodayDateStr } from "../utils/slotHelper";

export default function PatientsDetails() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetPatientId = searchParams.get("patientId");

  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || "");
  const [filterMode, setFilterMode] = useState("ALL"); // ALL | TODAY | CRITICAL
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [viewingNotePatient, setViewingNotePatient] = useState(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 5;

  const getUserRole = () => {
    return JSON.parse(localStorage.getItem("user"))?.role;
  };

  const fetchPatients = async () => {
    try {
      const [pRes, aRes] = await Promise.all([
        API.get("/patients"),
        API.get("/appointments?limit=100").catch(() => ({ data: { data: [] } })),
      ]);
      setPatients(Array.isArray(pRes.data) ? pRes.data : []);
      setAppointments(Array.isArray(aRes.data?.data) ? aRes.data.data : []);
    } catch (error) {
      console.error("Error fetching patients", error);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  const todayStr = getTodayDateStr();

  // Map each patient to their today / nearest upcoming active appointment
  const patientScheduleMap = useMemo(() => {
    const map = {};
    appointments.forEach((a) => {
      if ((a.status || "SCHEDULED").toUpperCase() === "CANCELLED") return;
      const pid = a.patientId || a.patient?.id;
      if (!pid) return;
      const dateStr = typeof a.date === "string"
        ? a.date.split("T")[0]
        : new Date(a.date).toISOString().split("T")[0];
      if (!dateStr || dateStr < todayStr) return;

      const timeStr = String(a.time || "23:59");
      const prev = map[pid];
      if (!prev || dateStr < prev.dateStr || (dateStr === prev.dateStr && timeStr < prev.timeStr)) {
        map[pid] = {
          dateStr,
          timeStr: a.time || "",
          isToday: dateStr === todayStr,
          status: (a.status || "SCHEDULED").toUpperCase(),
        };
      }
    });
    return map;
  }, [appointments, todayStr]);

  // Sort Today's OPD patients first, then upcoming, then others; apply search & filter
  const processedPatients = useMemo(() => {
    const sorted = [...patients].sort((a, b) => {
      const sA = patientScheduleMap[a.id];
      const sB = patientScheduleMap[b.id];
      const pA = sA?.isToday ? 0 : sA ? 1 : 2;
      const pB = sB?.isToday ? 0 : sB ? 1 : 2;
      if (pA !== pB) return pA - pB;
      if (sA && sB) {
        if (sA.dateStr !== sB.dateStr) return sA.dateStr.localeCompare(sB.dateStr);
        return String(sA.timeStr).localeCompare(String(sB.timeStr));
      }
      return 0;
    });

    const q = searchTerm.trim().toLowerCase();
    return sorted.filter((p) => {
      if (filterMode === "TODAY" && !patientScheduleMap[p.id]?.isToday) return false;
      if (filterMode === "CRITICAL" && (p.status || "").toUpperCase() !== "CRITICAL") return false;
      if (q) {
        const match =
          (p.name || "").toLowerCase().includes(q) ||
          (p.contact || "").toLowerCase().includes(q) ||
          (p.user?.email || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [patients, patientScheduleMap, searchTerm, filterMode]);

  const todayPatientCount = useMemo(
    () => patients.filter((p) => patientScheduleMap[p.id]?.isToday).length,
    [patients, patientScheduleMap]
  );

  // Set default selected patient to first prioritized patient if available and none selected
  useEffect(() => {
    if (processedPatients.length > 0 && !selectedPatient) {
      if (targetPatientId) {
        const found = processedPatients.find((p) => String(p.id) === String(targetPatientId));
        if (found) {
          setSelectedPatient(found);
          const idx = processedPatients.findIndex((p) => String(p.id) === String(targetPatientId));
          if (idx !== -1) {
            setCurrentPage(Math.floor(idx / recordsPerPage) + 1);
          }
          return;
        }
      }
      setSelectedPatient(processedPatients[0]);
    }
  }, [processedPatients, targetPatientId]);

  // Pagination Logic
  const totalPages = Math.max(1, Math.ceil(processedPatients.length / recordsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLast = safePage * recordsPerPage;
  const indexOfFirst = indexOfLast - recordsPerPage;
  const currentPatients = processedPatients.slice(indexOfFirst, indexOfLast);

  return (
    <div className="patients-page">
      {/* Header */}
      <div className="header">
        <div className="header-title-group">
          <button className="back-btn" onClick={() => navigate(-1)} title="Go back">
            <FaArrowLeft />
            <span>Back</span>
          </button>
          <h2>
            <BsActivity className="header-icon" />
            <span>Patients Clinical Analysis</span>
          </h2>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          {selectedPatient && <ConsultationNote patient={selectedPatient} />}
          <span className="header-badge">{patients.length} Registered Records</span>
        </div>
      </div>

      {/* Table */}
      <div className="table-wrapper">
        {/* Integrated Toolbar inside Table Card */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            padding: "14px 20px",
            background: "#f8fafc",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              background: "#e2e8f0",
              padding: "3px",
              borderRadius: "10px",
              gap: "2px",
            }}
          >
            {[
              { key: "ALL", label: `All (${patients.length})` },
              { key: "TODAY", label: `Today's OPD (${todayPatientCount})` },
              { key: "CRITICAL", label: "Critical" },
            ].map((tab) => {
              const active = filterMode === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setFilterMode(tab.key);
                    setCurrentPage(1);
                  }}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "8px",
                    fontSize: "12.5px",
                    fontWeight: "700",
                    cursor: "pointer",
                    border: "none",
                    background: active ? "#ffffff" : "transparent",
                    color: active ? "#0284c7" : "#64748b",
                    boxShadow: active ? "0 1px 3px rgba(15, 23, 42, 0.1)" : "none",
                    transition: "all 0.15s ease",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div style={{ position: "relative", width: "280px", maxWidth: "100%" }}>
            <FaSearch
              style={{
                position: "absolute",
                left: "12px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "#94a3b8",
                fontSize: "12.5px",
                pointerEvents: "none",
              }}
            />
            <input
              type="text"
              placeholder="Search patient, phone, email..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              style={{
                width: "100%",
                padding: "8px 30px 8px 34px",
                borderRadius: "9px",
                border: "1px solid #cbd5e1",
                fontSize: "12.5px",
                color: "#0f172a",
                background: "#ffffff",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setCurrentPage(1);
                }}
                style={{
                  position: "absolute",
                  right: "8px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  fontSize: "11px",
                }}
              >
                <FaTimes />
              </button>
            )}
          </div>
        </div>

        {processedPatients.length === 0 ? (
          <div
            className="empty"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: "52px 24px",
              color: "#64748b",
            }}
          >
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "14px",
                background: "#f1f5f9",
                color: "#94a3b8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "12px",
              }}
            >
              <BsInbox size={26} />
            </div>
            <p style={{ margin: 0, fontSize: "14.5px", fontWeight: "700", color: "#334155" }}>
              {filterMode === "CRITICAL"
                ? "No critical patients"
                : filterMode === "TODAY"
                ? "No OPD appointments scheduled for today"
                : "No patient clinical records available"}
            </p>
            <span style={{ marginTop: "4px", fontSize: "12.5px", color: "#94a3b8" }}>
              {searchTerm ? "Try clearing your search filter." : "Matching patients will appear here automatically."}
            </span>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Patient</th>
                <th>Age / Sex</th>
                <th>Contact</th>
                <th>Blood</th>
                <th>Status</th>
                <th>Clinical Notes</th>
                <th>Account Email</th>
                <th>AI Workspace</th>
              </tr>
            </thead>

            <tbody>
              {currentPatients.map((p) => {
                const isSelected = selectedPatient?.id === p.id;
                const sched = patientScheduleMap[p.id];
                return (
                  <tr key={p.id} className={isSelected ? "row-selected" : ""}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span className="table-cell-bold">{p.name}</span>
                        {sched?.isToday && (
                          <span
                            style={{
                              fontSize: "10.5px",
                              fontWeight: "700",
                              color: "#0369a1",
                              background: "#e0f2fe",
                              border: "1px solid #bae6fd",
                              padding: "1px 7px",
                              borderRadius: "6px",
                              whiteSpace: "nowrap",
                            }}
                          >
                            Today{sched.timeStr ? ` • ${formatTimeTo12Hour(sched.timeStr)}` : ""}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{p.age} yrs • {p.gender}</td>
                    <td>
                      <span className="table-cell-muted">{p.contact}</span>
                    </td>
                    <td>
                      <span className="blood-group-badge">{p.bloodGroup || "N/A"}</span>
                    </td>
                    <td>
                      <span className={`status status-${p.status?.toLowerCase()}`}>
                        <span className="status-dot"></span>
                        {p.status || "N/A"}
                      </span>
                    </td>
                    <td>
                      {p.medicalNotes ? (
                        <span
                          className="notes-snippet notes-clickable"
                          onClick={() => setViewingNotePatient(p)}
                          title="Click to view full clinical note"
                        >
                          {p.medicalNotes}
                        </span>
                      ) : (
                        <span className="table-cell-muted">—</span>
                      )}
                    </td>
                    <td>
                      <span
                        className="table-cell-muted"
                        title={p.user?.email || ""}
                        style={{
                          display: "inline-block",
                          maxWidth: "155px",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          verticalAlign: "middle",
                        }}
                      >
                        {p.user?.email || "—"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" }}>
                        <button
                          className={`analyze-btn ${isSelected ? "active" : ""}`}
                          onClick={() => setSelectedPatient(p)}
                        >
                          <HiOutlineSparkles />
                          <span>{isSelected ? "Analyzing" : "Analyze"}</span>
                        </button>
                        {isSelected && (
                          <button
                            type="button"
                            onClick={() => setSelectedPatient(null)}
                            title="Close patient analysis"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "6px 10px",
                              borderRadius: "8px",
                              border: "1px solid #fecaca",
                              background: "#fef2f2",
                              color: "#dc2626",
                              fontSize: "12px",
                              fontWeight: "700",
                              cursor: "pointer",
                              transition: "all 0.2s ease",
                            }}
                          >
                            <FaTimes />
                            <span>Close</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination UI */}
        {processedPatients.length > 0 && (
          <div className="pagination">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(currentPage - 1)}
            >
              <FaChevronLeft />
              <span>Prev</span>
            </button>

            <span className="pagination-page-indicator">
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
        )}
      </div>

      {/* Doctor AI Assistant is always present on this page */}
      <DoctorChatBox patient={selectedPatient} />

      {/* Clinical Note Full View Modal */}
      {viewingNotePatient && (
        <div className="patient-modal-overlay" onClick={() => setViewingNotePatient(null)}>
          <div className="patient-modal-card" style={{ maxWidth: "660px" }} onClick={(e) => e.stopPropagation()}>
            <div className="patient-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <div className="clinical-note-modal-icon">
                  <FaNotesMedical />
                </div>
                <div>
                  <h3>Patient Clinical Medical Note</h3>
                  <p>
                    Patient: <strong>{viewingNotePatient.name}</strong> • {viewingNotePatient.age} yrs • {viewingNotePatient.gender} • Blood Group: <strong style={{ color: "#dc2626" }}>{viewingNotePatient.bloodGroup || "N/A"}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="patient-modal-close-btn"
                onClick={() => setViewingNotePatient(null)}
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>
            <div className="patient-modal-body">
              <div className="clinical-note-content-box">
                <p style={{ margin: 0 }}>{viewingNotePatient.medicalNotes || "No clinical notes recorded."}</p>
              </div>
            </div>
            <div className="patient-modal-footer">
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setViewingNotePatient(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="modal-save-btn"
                onClick={() => {
                  navigator.clipboard.writeText(viewingNotePatient.medicalNotes || "");
                  toast.success("Clinical note copied to clipboard");
                }}
              >
                <FaCopy /> Copy Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}