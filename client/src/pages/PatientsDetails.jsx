import "../styles/patient.css";
import "../styles/chatbox.css";
import "../styles/consultation.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState, useMemo } from "react";
import API from "../api";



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
    <div className={tw("patients-page")}>
      {/* Header */}
      <div className={tw("header flex-wrap gap-4")}>
        <div className={tw("header-title-group")}>
          <div>
            <h2>
              <BsActivity className={tw("header-icon")} />
              Patients Clinical Analysis
            </h2>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          {selectedPatient && <ConsultationNote patient={selectedPatient} />}
          <span className={tw("header-badge")}>{patients.length} Registered Records</span>
        </div>
      </div>

      {/* Table */}
      <div className={tw("table-wrapper")}>
        {/* Integrated Toolbar inside Table Card */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
          <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-slate-200 p-1">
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
                  className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${active ? "bg-white text-sky-700 shadow-sm" : "bg-transparent text-slate-600 hover:bg-white/70"}`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full min-w-0 sm:max-w-[320px] sm:flex-1">
            <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <input
              type="text"
              placeholder="Search patient, phone, email..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value.slice(0, 120));
                setCurrentPage(1);
              }}
              maxLength={120}
              style={{ boxSizing: "border-box", minWidth: 0, paddingLeft: "38px", paddingRight: "38px" }}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setCurrentPage(1);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <FaTimes />
              </button>
            )}
          </div>
        </div>

        {processedPatients.length === 0 ? (
          <div className={tw("empty flex flex-col items-center justify-center px-6 py-14 text-center text-slate-500")}>
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <BsInbox size={26} />
            </div>
            <p className="m-0 text-sm font-bold text-slate-700">
              {filterMode === "CRITICAL"
                ? "No critical patients"
                : filterMode === "TODAY"
                ? "No OPD appointments scheduled for today"
                : "No patient clinical records available"}
            </p>
            <span className="mt-1 text-xs text-slate-400">
              {searchTerm ? "Try clearing your search filter." : "Matching patients will appear here automatically."}
            </span>
          </div>
        ) : (
          <div className="w-full overflow-x-auto rounded-b-2xl">
          <table className="min-w-[1000px] w-full border-collapse text-left">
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
                  <tr key={p.id} className={tw(isSelected ? "row-selected" : "")}>
                    <td>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={tw("table-cell-bold")}>{p.name}</span>
                        {sched?.isToday && (
                          <span
                            className="whitespace-nowrap rounded-md border border-sky-200 bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800"
                          >
                            Today{sched.timeStr ? ` • ${formatTimeTo12Hour(sched.timeStr)}` : ""}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{p.age} yrs • {p.gender}</td>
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
                      {p.medicalNotes ? (
                        <span
                          className={tw("notes-snippet notes-clickable")}
                          onClick={() => setViewingNotePatient(p)}
                          title="Click to view full clinical note"
                        >
                          {p.medicalNotes}
                        </span>
                      ) : (
                        <span className={tw("table-cell-muted")}>—</span>
                      )}
                    </td>
                    <td>
                      <span
                        title={p.user?.email || ""}
                        className={tw("table-cell-muted inline-block max-w-[155px] overflow-hidden text-ellipsis whitespace-nowrap align-middle")}
                      >
                        {p.user?.email || "—"}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <button
                          className={tw(`analyze-btn ${isSelected ? "active" : ""}`)}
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
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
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
          </div>
        )}

        {/* Pagination UI */}
        {processedPatients.length > 0 && (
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
        )}
      </div>

      {/* Doctor AI Assistant is always present on this page */}
      <DoctorChatBox patient={selectedPatient} />

      {/* Clinical Note Full View Modal */}
      {viewingNotePatient && (
        <div className={tw("patient-modal-overlay")} onClick={() => setViewingNotePatient(null)}>
          <div className={tw("patient-modal-card max-w-[660px]")} onClick={(e) => e.stopPropagation()}>
            <div className={tw("patient-modal-header")}>
              <div className="flex flex-wrap items-center gap-3">
                <div className={tw("clinical-note-modal-icon")}>
                  <FaNotesMedical />
                </div>
                <div>
                  <h3>Patient Clinical Medical Note</h3>
                  <p>
                    Patient: <strong>{viewingNotePatient.name}</strong> • {viewingNotePatient.age} yrs • {viewingNotePatient.gender} • Blood Group: <strong className="text-red-600">{viewingNotePatient.bloodGroup || "N/A"}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={tw("patient-modal-close-btn")}
                onClick={() => setViewingNotePatient(null)}
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>
            <div className={tw("patient-modal-body")}>
              <div className={tw("clinical-note-content-box")}>
                <p className="m-0">{viewingNotePatient.medicalNotes || "No clinical notes recorded."}</p>
              </div>
            </div>
            <div className={tw("patient-modal-footer")}>
              <button
                type="button"
                className={tw("modal-cancel-btn")}
                onClick={() => setViewingNotePatient(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={tw("modal-save-btn")}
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
