import "../styles/appointment.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState, useMemo, useRef } from "react";
import API from "../api";

import { useNavigate } from "react-router-dom";
import {
  BsCalendar2Check, BsCalendarCheck, BsClock, BsInbox,
} from "react-icons/bs";
import {
  FaArrowLeft, FaChevronLeft, FaChevronRight, FaUserMd, FaUserInjured, FaExclamationCircle,
  FaSearch, FaStethoscope, FaTimes, FaCheck,
} from "react-icons/fa";
import { toast } from "react-toastify";
import CustomSelect from "../components/CustomSelect.jsx";
import {
  generateDoctorSlots,
  isSlotPastForToday,
  formatTimeTo12Hour,
  formatDateToDDMMYYYY,
  getTodayDateStr,
  filterAndSortAppointmentsAsc,
} from "../utils/slotHelper";

export default function Appointments() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "null");

  useEffect(() => {
    if (user?.role === "patient") {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  const [errors, setErrors] = useState({});
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [dateFilter, setDateFilter] = useState("TODAY");
  const [timeFilter, setTimeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const limit = 5;

  const [form, setForm] = useState({
    patientId: "",
    doctorId: "",
    date: "",
    time: "",
  });
  const [bookedSlots, setBookedSlots] = useState([]);
  const [shiftSlots, setShiftSlots] = useState([]);
  const [hasOpdSchedules, setHasOpdSchedules] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Reschedule / Cancel State (Admin & Doctor)
  const [rescheduleAppt, setRescheduleAppt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleBookedSlots, setRescheduleBookedSlots] = useState([]);
  const [rescheduleShiftSlots, setRescheduleShiftSlots] = useState([]);
  const [rescheduleHasOpd, setRescheduleHasOpd] = useState(false);
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Unified Doctor & Specialty Dropdown State
  const [docDropdownOpen, setDocDropdownOpen] = useState(false);
  const [docSearchTerm, setDocSearchTerm] = useState("");
  const docDropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (docDropdownRef.current && !docDropdownRef.current.contains(e.target)) {
        setDocDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Helper to identify if a doctor record belongs to the logged-in user
  const isDoctorMe = (d) => {
    if (!user || !d) return false;
    return (
      String(user.id) === String(d.userId) ||
      String(user.id) === String(d.id) ||
      (user.email && d.user?.email && d.user.email.toLowerCase() === user.email.toLowerCase()) ||
      (user.name && d.name && (d.name.toLowerCase() === user.name.toLowerCase() || d.name.toLowerCase().includes(user.name.toLowerCase())))
    );
  };

  // Filtered doctors based on unified search (doctor name + specialty + clinic)
  const filteredDoctors = useMemo(() => {
    const q = docSearchTerm.toLowerCase().trim();
    let list = user?.role === "doctor" ? doctors.filter((d) => isDoctorMe(d)) : doctors;
    if (q) {
      list = list.filter((d) =>
        d.name?.toLowerCase().includes(q) ||
        d.specialty?.toLowerCase().includes(q) ||
        d.clinicName?.toLowerCase().includes(q) ||
        d.city?.toLowerCase().includes(q)
      );
    }
    // Prioritize the logged-in doctor ("You") at the top
    return [...list].sort((a, b) => {
      const aIsMe = isDoctorMe(a) ? 1 : 0;
      const bIsMe = isDoctorMe(b) ? 1 : 0;
      return bIsMe - aIsMe;
    });
  }, [doctors, docSearchTerm, user]);

  // Group matching doctors by specialty for clean, organized selection
  const doctorsBySpecialty = useMemo(() => {
    const groups = {};
    filteredDoctors.forEach((d) => {
      const spec = d.specialty || "General Medicine";
      if (!groups[spec]) groups[spec] = [];
      groups[spec].push(d);
    });
    return groups;
  }, [filteredDoctors]);

  const fetchPatients = async () => {
    try {
      if (!user) return;
      if (user.role === "patient") {
        const res = await API.get("/patients/profile");
        setForm((prev) => ({ ...prev, patientId: res.data.id }));
      } else {
        const res = await API.get("/patients");
        setPatients(res.data);
      }
    } catch (error) {
      console.log(error);
    }
  };

  const fetchDoctors = async () => {
    try {
      const res = await API.get("/doctors");
      const list = res.data || [];

      // Doctors can only book appointments for themselves, so show & pre-select only their own record
      if (user?.role === "doctor") {
        const myDoctors = list.filter((d) => isDoctorMe(d));
        setDoctors(myDoctors);
        const myDoc = myDoctors[0];
        if (myDoc) {
          setForm((prev) => ({
            ...prev,
            doctorId: prev.doctorId || myDoc.id,
          }));
        }
      } else {
        setDoctors(list);
      }
    } catch (error) {
      console.log("Failed to fetch doctors:", error);
    }
  };

  const fetchAppointments = async () => {
    try {
      if (!user) return;
      const res = await API.get(`/appointments?page=1&limit=500`);
      setAppointments(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    fetchPatients();
    fetchDoctors();
    fetchAppointments();
  }, []);

  const filteredAppointments = useMemo(
    () => filterAndSortAppointmentsAsc(appointments, { dateFilter, timeFilter, statusFilter }),
    [appointments, dateFilter, timeFilter, statusFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / limit));
  const paginatedAppointments = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    return filteredAppointments.slice(start, start + limit);
  }, [filteredAppointments, page, totalPages]);

  useEffect(() => {
    if (!form.doctorId || !form.date) {
      setBookedSlots([]);
      setShiftSlots([]);
      setHasOpdSchedules(false);
      return;
    }

    let isCancelled = false;
    setLoadingSlots(true);
    API.get(`/patient-appointments/booked-slots?doctorId=${form.doctorId}&date=${form.date}`)
      .then((res) => {
        if (!isCancelled) {
          setBookedSlots(res.data?.bookedSlots || []);
          setHasOpdSchedules(Boolean(res.data?.hasOpdSchedules));
          setShiftSlots(Array.isArray(res.data?.shiftSlots) ? res.data.shiftSlots : []);
        }
      })
      .catch((err) => {
        console.error("Failed to load doctor slots:", err);
        if (!isCancelled) {
          setBookedSlots([]);
          setShiftSlots([]);
          setHasOpdSchedules(false);
        }
      })
      .finally(() => {
        if (!isCancelled) setLoadingSlots(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [form.doctorId, form.date]);

  const selectedDoctorObj = doctors.find((d) => String(d.id) === String(form.doctorId));
  const dynamicDoctorSlots = hasOpdSchedules
    ? shiftSlots
    : selectedDoctorObj
    ? generateDoctorSlots(selectedDoctorObj.timing)
    : [];

  const validate = () => {
    let newErrors = {};
    if (!form.patientId) newErrors.patientId = "Patient is required";
    if (!form.doctorId) newErrors.doctorId = "Doctor is required";
    if (!form.date) {
      newErrors.date = "Date is required";
    } else if (form.date < getTodayDateStr()) {
      newErrors.date = "Cannot select a past date";
    }
    if (!form.time) {
      newErrors.time = "Time is required";
    } else if (isSlotPastForToday(form.date, form.time)) {
      newErrors.time = "Cannot select a past time for today";
    } else if (bookedSlots.includes(form.time)) {
      newErrors.time = "This time slot is already booked for this doctor";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreate = async () => {
    try {
      if (!validate()) return;
      if (!user) {
        toast.warning("Please login first");
        return;
      }
      await API.post("/appointments", form);
      toast.success("Appointment booked successfully!");
      fetchAppointments();
      
      // Keep the logged-in doctor pre-selected if user is a doctor
      const myDoc = user?.role === "doctor" ? doctors.find((d) => isDoctorMe(d)) : null;
      setForm({
        patientId: user.role === "patient" ? form.patientId : "",
        doctorId: myDoc ? myDoc.id : "",
        date: "",
        time: "",
      });
      setErrors({});
    } catch (error) {
      console.log("CREATE APPOINTMENT ERROR:", error);
      toast.error(error.response?.data?.error || "Failed to book appointment");
    }
  };

  // Load booked slots for the Reschedule Modal
  useEffect(() => {
    if (!rescheduleAppt?.doctorId || !rescheduleDate) {
      setRescheduleBookedSlots([]);
      setRescheduleShiftSlots([]);
      setRescheduleHasOpd(false);
      return;
    }
    let cancelled = false;
    setLoadingRescheduleSlots(true);
    API.get(`/patient-appointments/booked-slots?doctorId=${rescheduleAppt.doctorId}&date=${rescheduleDate}`)
      .then((res) => {
        if (!cancelled) {
          setRescheduleBookedSlots(res.data?.bookedSlots || []);
          setRescheduleHasOpd(Boolean(res.data?.hasOpdSchedules));
          setRescheduleShiftSlots(Array.isArray(res.data?.shiftSlots) ? res.data.shiftSlots : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRescheduleBookedSlots([]);
          setRescheduleShiftSlots([]);
          setRescheduleHasOpd(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRescheduleSlots(false);
      });
    return () => { cancelled = true; };
  }, [rescheduleAppt, rescheduleDate]);

  const handleCancelAppointment = async (appt) => {
    try {
      setActionLoading(true);
      await API.patch(`/appointments/${appt.uuid || appt.id}/cancel`);
      toast.success("Appointment cancelled successfully!");
      fetchAppointments();
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to cancel appointment");
    } finally {
      setActionLoading(false);
    }
  };

  const openRescheduleModal = (appt) => {
    const isoDate = appt.date ? new Date(appt.date).toISOString().split("T")[0] : getTodayDateStr();
    setRescheduleAppt(appt);
    setRescheduleDate(isoDate >= getTodayDateStr() ? isoDate : getTodayDateStr());
    setRescheduleTime("");
  };

  const handleRescheduleSubmit = async () => {
    if (!rescheduleAppt) return;
    if (!rescheduleDate || rescheduleDate < getTodayDateStr()) {
      toast.warning("Please select today or a future date");
      return;
    }
    if (!rescheduleTime || isSlotPastForToday(rescheduleDate, rescheduleTime)) {
      toast.warning("Please select a valid future time slot");
      return;
    }
    try {
      setActionLoading(true);
      await API.put(`/appointments/${rescheduleAppt.uuid || rescheduleAppt.id}/reschedule`, {
        date: rescheduleDate,
        time: rescheduleTime,
      });
      toast.success("Appointment rescheduled successfully!");
      setRescheduleAppt(null);
      fetchAppointments();
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to reschedule appointment");
    } finally {
      setActionLoading(false);
    }
  };

  const canManageAppointments = user?.role === "admin" || user?.role === "doctor";
  const rescheduleDoctorObj = rescheduleAppt
    ? doctors.find((d) => String(d.id) === String(rescheduleAppt.doctorId))
    : null;
  const rescheduleSlots = rescheduleHasOpd
    ? rescheduleShiftSlots
    : rescheduleDoctorObj
    ? generateDoctorSlots(rescheduleDoctorObj.timing)
    : generateDoctorSlots();

  return (
    <div className={tw("appt-page")}>

      {/* ── PAGE HEADER ── */}
      <div className={tw("appt-page-header")}>
        <div className={tw("appt-header-left")}>
          <div className={tw("appt-title-block")}>
            <span className={tw("appt-eyebrow")}>Doctor Portal</span>
            <h1 className={tw("appt-page-title")}>Appointment Management</h1>
          </div>
        </div>
        <span className={tw("appt-page-badge")}>
          Page {page} of {totalPages || 1}
        </span>
      </div>

      {/* ── BOOKING FORM CARD ── */}
      <div className={tw("appt-form-card")}>
        <div className={tw("appt-form-card-header")}>
          <div className={tw("appt-form-icon")}>
            <BsCalendar2Check />
          </div>
          <div>
            <h2 className={tw("appt-form-card-title")}>Book New Appointment</h2>
            <p className={tw("appt-form-card-sub")}>Fill in the details below to schedule a consultation</p>
          </div>
        </div>

        <div className={tw("appt-form-grid")}>
          {/* Patient select (non-patient roles only) */}
          {user?.role !== "patient" && (
            <div className={tw("appt-form-group")}>
              <label className={tw("appt-form-label")}>
                <FaUserInjured /> Select Patient
              </label>
              <CustomSelect
                className={tw("appt-form-select")}
                value={form.patientId}
                onChange={(e) => {
                  setForm({ ...form, patientId: e.target.value });
                  setErrors({ ...errors, patientId: "" });
                }}
              >
                <option value="">Choose a patient...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </CustomSelect>
              {errors.patientId && (
                <span className={tw("appt-field-error")}><FaExclamationCircle style={{ marginRight: 4, fontSize: 11 }} />{errors.patientId}</span>
              )}
            </div>
          )}

          {/* Attending Doctor (Single Clean Unified Selection with Doctor & Specialty Search) */}
          <div className={tw("appt-form-group appt-unified-doc-group")} ref={docDropdownRef}>
            <label className={tw("appt-form-label")}>
              <FaUserMd /> Attending Doctor
            </label>

            <div className={tw("appt-unified-doc-wrapper")}>
              {/* If a doctor is selected and dropdown is closed, show clean selection with quick-clear */}
              {selectedDoctorObj && (!docDropdownOpen || user?.role === "doctor") ? (
                <div
                  className={tw("appt-selected-doc-box")}
                  onClick={() => {
                    if (user?.role === "doctor") return;
                    setDocDropdownOpen(true);
                    setDocSearchTerm("");
                  }}
                  style={user?.role === "doctor" ? { cursor: "default" } : undefined}
                  title={user?.role === "doctor" ? "Logged-in attending doctor" : "Click to change attending doctor"}
                >
                  <div className={tw("appt-selected-doc-info")}>
                    <span className={tw("appt-selected-doc-name")}>{selectedDoctorObj.name}</span>
                    {isDoctorMe(selectedDoctorObj) && <span className={tw("appt-doc-you-tag")}>You</span>}
                    <span className={tw("appt-selected-doc-spec")}>{selectedDoctorObj.specialty}</span>
                    {selectedDoctorObj.clinicName && (
                      <span className={tw("appt-selected-doc-clinic")}>({selectedDoctorObj.clinicName})</span>
                    )}
                  </div>
                  {user?.role !== "doctor" && (
                    <button
                      type="button"
                      className={tw("appt-selected-doc-remove")}
                      onClick={(e) => {
                        e.stopPropagation();
                        setForm((prev) => ({ ...prev, doctorId: "" }));
                        setDocSearchTerm("");
                        setDocDropdownOpen(true);
                      }}
                      title="Change doctor"
                    >
                      <FaTimes />
                    </button>
                  )}
                </div>
              ) : (
                /* Single unified search & selection input */
                <div className={tw("appt-doc-search-single")}>
                  <FaSearch className={tw("appt-doc-search-single-icon")} />
                  <input
                    type="text"
                    className={tw("appt-form-input appt-doc-search-single-input")}
                    placeholder="Search doctor or specialty (e.g. Cardiology, Dr. John)..."
                    value={docSearchTerm}
                    onFocus={() => setDocDropdownOpen(true)}
                    onChange={(e) => {
                      setDocSearchTerm(e.target.value);
                      if (!docDropdownOpen) setDocDropdownOpen(true);
                    }}
                  />
                  {docSearchTerm && (
                    <button
                      type="button"
                      className={tw("appt-doc-search-single-clear")}
                      onClick={() => setDocSearchTerm("")}
                      title="Clear search"
                    >
                      <FaTimes />
                    </button>
                  )}
                </div>
              )}

              {/* Unified Floating Dropdown Menu Grouped by Specialty */}
              {docDropdownOpen && (
                <div className={tw("appt-unified-doc-dropdown")}>
                  {filteredDoctors.length === 0 ? (
                    <div className={tw("appt-doc-empty-state")}>
                      No doctors or specialties found matching "{docSearchTerm}"
                    </div>
                  ) : (
                    <div className={tw("appt-doc-list-scroll")}>
                      {Object.entries(doctorsBySpecialty).map(([specialty, docList]) => (
                        <div key={specialty} className={tw("appt-doc-spec-section")}>
                          <div className={tw("appt-doc-spec-badge-header")}>
                            <FaStethoscope className={tw("appt-spec-header-icon")} />
                            <span>{specialty}</span>
                            <span className={tw("appt-spec-header-count")}>{docList.length}</span>
                          </div>
                          {docList.map((d) => {
                            const isSelected = String(form.doctorId) === String(d.id);
                            const isCurrentUser = isDoctorMe(d);
                            return (
                              <div
                                key={d.id}
                                className={tw(`appt-doc-dropdown-item ${isSelected ? "selected" : ""}`)}
                                onClick={() => {
                                  setForm((prev) => ({ ...prev, doctorId: d.id }));
                                  setErrors((prev) => ({ ...prev, doctorId: "" }));
                                  setDocDropdownOpen(false);
                                  setDocSearchTerm("");
                                }}
                              >
                                <div className={tw("appt-doc-dropdown-avatar")}>
                                  {d.name?.[0]?.toUpperCase() || "D"}
                                </div>
                                <div className={tw("appt-doc-dropdown-meta")}>
                                  <div className={tw("appt-doc-dropdown-title-row")}>
                                    <span className={tw("appt-doc-dropdown-name")}>{d.name}</span>
                                    {isCurrentUser && <span className={tw("appt-doc-you-tag")}>You</span>}
                                    <span className={tw("appt-doc-dropdown-pill")}>{d.specialty}</span>
                                  </div>
                                  {d.clinicName && (
                                    <div className={tw("appt-doc-dropdown-clinic")}>
                                      {d.clinicName}{d.city ? `, ${d.city}` : ""}
                                    </div>
                                  )}
                                </div>
                                {isSelected && (
                                  <FaCheck className={tw("appt-doc-dropdown-check")} />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {errors.doctorId && (
              <span className={tw("appt-field-error")}>
                <FaExclamationCircle style={{ marginRight: 4, fontSize: 11 }} />
                {errors.doctorId}
              </span>
            )}
          </div>

          {/* Date */}
          <div className={tw("appt-form-group")}>
            <label className={tw("appt-form-label")}>
              <BsCalendarCheck /> Consultation Date
            </label>
            <input
              type="date"
              className={tw("appt-form-input")}
              min={getTodayDateStr()}
              value={form.date}
              onChange={(e) => {
                setForm({ ...form, date: e.target.value, time: "" });
                setErrors({ ...errors, date: "", time: "" });
              }}
            />
            {errors.date && (
              <span className={tw("appt-field-error")}><FaExclamationCircle style={{ marginRight: 4, fontSize: 11 }} />{errors.date}</span>
            )}
          </div>

          {/* Time (Only displayed once Consultation Date is selected) */}
          {form.date && (
          <div className={tw("appt-form-group")}>
            <label className={tw("appt-form-label")}>
              <BsClock /> Time Slot
            </label>
            {form.doctorId ? (
              <CustomSelect
                className={tw("appt-form-input")}
                value={form.time}
                onChange={(e) => {
                  setForm({ ...form, time: e.target.value });
                  setErrors({ ...errors, time: "" });
                }}
              >
                <option value="">
                  {loadingSlots
                    ? "-- Checking OPD Availability... --"
                    : hasOpdSchedules && dynamicDoctorSlots.length === 0
                    ? "-- No OPD Shift Scheduled on This Day --"
                    : "-- Choose OPD Time Slot --"}
                </option>
                {dynamicDoctorSlots.map((slot) => {
                  const isSlotBooked =
                    bookedSlots.includes(slot.value) ||
                    bookedSlots.includes(slot.label);
                  const isPast = isSlotPastForToday(form.date, slot.value);
                  const isShiftFull = Boolean(slot.shiftFull);
                  const isDisabled = isSlotBooked || isPast || isShiftFull;

                  let statusNote = "";
                  if (isSlotBooked) statusNote = " (Booked)";
                  else if (isShiftFull) statusNote = " (Shift Full)";
                  else if (isPast) statusNote = " (Passed)";

                  return (
                    <option
                      key={slot.value}
                      value={slot.value}
                      disabled={isDisabled}
                    >
                      {slot.label} - {slot.shiftName || `${slot.period} Slot`}{statusNote}
                    </option>
                  );
                })}
              </CustomSelect>
            ) : (
              <input
                type="time"
                className={tw("appt-form-input")}
                value={form.time}
                onChange={(e) => {
                  setForm({ ...form, time: e.target.value });
                  setErrors({ ...errors, time: "" });
                }}
                placeholder="Choose doctor first"
              />
            )}
            {errors.time && (
              <span className={tw("appt-field-error")}><FaExclamationCircle style={{ marginRight: 4, fontSize: 11 }} />{errors.time}</span>
            )}
          </div>
          )}
        </div>

        <div className={tw("appt-form-footer")}>
          <button className={tw("appt-book-btn")} onClick={handleCreate}>
            <BsCalendarCheck />
            <span>Book Appointment</span>
          </button>
        </div>
      </div>

      {/* ── APPOINTMENTS LIST ── */}
      <div className={tw("appt-list-card")}>
        <div className={tw("appt-list-header")} style={{ flexWrap: "wrap", gap: "12px" }}>
          <h3 className={tw("appt-list-title")}>
            <BsCalendar2Check />
            Appointments
          </h3>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <CustomSelect
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              style={{ width: "145px" }}
            >
              <option value="ALL">All Statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="RESCHEDULED">Rescheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </CustomSelect>
            <CustomSelect
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              style={{ width: "145px" }}
            >
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="PAST">Past</option>
            </CustomSelect>
            <CustomSelect
              value={timeFilter}
              onChange={(e) => {
                setTimeFilter(e.target.value);
                setPage(1);
              }}
              style={{ width: "170px" }}
            >
              <option value="ALL">All Times</option>
              <option value="MORNING">Morning (Before 12 PM)</option>
              <option value="AFTERNOON">Afternoon (12–5 PM)</option>
              <option value="EVENING">Evening (5 PM+)</option>
            </CustomSelect>
            <span className={tw("appt-list-count")}>{filteredAppointments.length} total</span>
          </div>
        </div>

        {filteredAppointments.length === 0 ? (
          <div className={tw("appt-empty")}>
            <BsInbox className={tw("appt-empty-icon")} />
            <h4 className={tw("appt-empty-title")}>No appointments found</h4>
            <p className={tw("appt-empty-desc")}>
              {appointments.length === 0
                ? "Use the form above to schedule a new consultation."
                : "No appointments match your selected date/time filters."}
            </p>
          </div>
        ) : (
          <div className={tw("appt-table-wrap")}>
            <table className={tw("appt-table")}>
              <thead>
                <tr>
                  {user?.role !== "patient" && <th>Patient</th>}
                  {user?.role !== "patient" && <th>Contact Email</th>}
                  <th>Attending Doctor</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  {canManageAppointments && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {paginatedAppointments.map((a) => (
                  <tr key={a.id}>
                    {user?.role !== "patient" && (
                      <td>
                        <div className={tw("appt-patient-row")}>
                          <div className={tw("appt-patient-avatar")}>
                            {a.patient?.name?.[0]?.toUpperCase() || "P"}
                          </div>
                          <div>
                            <div className={tw("appt-cell-primary")}>{a.patient?.name || "N/A"}</div>
                          </div>
                        </div>
                      </td>
                    )}
                    {user?.role !== "patient" && (
                      <td>
                        <span className={tw("appt-cell-muted")} title={a.patient?.user?.email || ""}>
                          {a.patient?.user?.email || "—"}
                        </span>
                      </td>
                    )}
                    <td>
                      <div className={tw("appt-doctor-row")}>
                        <div className={tw("appt-doctor-avatar")}>
                          {a.doctor?.name?.[0]?.toUpperCase() || "D"}
                        </div>
                        <div>
                          <div className={tw("appt-cell-primary")}>{a.doctor?.name}</div>
                          <div>
                            <span className={tw("appt-spec-chip")}>{a.doctor?.specialty}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className={tw("appt-date-cell")}>
                        <BsCalendarCheck />
                        {formatDateToDDMMYYYY(a.date)}
                      </div>
                    </td>
                    <td>
                      <div className={tw("appt-date-cell")}>
                        <BsClock />
                        {formatTimeTo12Hour(a.time) || "—"}
                      </div>
                    </td>
                    <td>
                      {(() => {
                        const st = (a.status || "SCHEDULED").toUpperCase();
                        const statusClass =
                          st === "CANCELLED"
                            ? "appt-status-badge cancelled"
                            : st === "COMPLETED"
                            ? "appt-status-badge completed"
                            : st === "RESCHEDULED"
                            ? "appt-status-badge rescheduled"
                            : "appt-status-badge";
                        const label =
                          st === "CANCELLED"
                            ? "Cancelled"
                            : st === "COMPLETED"
                            ? "Completed"
                            : st === "RESCHEDULED"
                            ? "Rescheduled"
                            : "Scheduled";
                        return (
                          <span className={tw(statusClass)}>
                            <span className={tw("appt-status-dot")} />
                            {label}
                          </span>
                        );
                      })()}
                    </td>
                    {canManageAppointments && (
                      <td>
                        <div className={tw("appt-actions-cell")}>
                          <button
                            type="button"
                            className={tw("appt-action-btn reschedule")}
                            disabled={actionLoading || ["CANCELLED", "COMPLETED"].includes((a.status || "").toUpperCase())}
                            onClick={() => openRescheduleModal(a)}
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            className={tw("appt-action-btn cancel")}
                            disabled={actionLoading || ["CANCELLED", "COMPLETED"].includes((a.status || "").toUpperCase())}
                            onClick={() => handleCancelAppointment(a)}
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className={tw("appt-pagination")}>
          <button
            className={tw("appt-page-btn")}
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <FaChevronLeft /> Prev
          </button>

          <span className={tw("appt-page-info")}>
            Page {page} of {totalPages || 1}
          </span>

          <button
            className={tw("appt-page-btn")}
            disabled={page === totalPages || totalPages === 0}
            onClick={() => setPage(page + 1)}
          >
            Next <FaChevronRight />
          </button>
        </div>
      </div>

      {/* ── RESCHEDULE MODAL ── */}
      {rescheduleAppt && (
        <div className={tw("patient-modal-overlay")} onClick={() => !actionLoading && setRescheduleAppt(null)}>
          <div className={tw("patient-modal-card")} style={{ maxWidth: "500px" }} onClick={(e) => e.stopPropagation()}>
            <div className={tw("patient-modal-header")}>
              <div>
                <h3>Reschedule Appointment</h3>
                <p>
                  {rescheduleAppt.patient?.name || "Patient"} with Dr. {rescheduleAppt.doctor?.name}
                </p>
              </div>
              <button
                type="button"
                className={tw("patient-modal-close-btn")}
                onClick={() => setRescheduleAppt(null)}
                disabled={actionLoading}
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>

            <div className={tw("patient-modal-body")}>
              <div className={tw("modal-form-field")}>
                <label>New Date</label>
                <input
                  type="date"
                  min={getTodayDateStr()}
                  value={rescheduleDate}
                  onChange={(e) => {
                    setRescheduleDate(e.target.value);
                    setRescheduleTime("");
                  }}
                />
              </div>

              {rescheduleDate && (
              <div className={tw("modal-form-field")} style={{ marginTop: 16 }}>
                <label>New Time Slot</label>
                {loadingRescheduleSlots ? (
                  <p className={tw("appt-cell-muted")}>Loading available slots...</p>
                ) : rescheduleSlots.length === 0 ? (
                  <p className={tw("appt-cell-muted")}>No OPD shift scheduled on this day.</p>
                ) : (
                  <div className={tw("appt-modal-slots")}>
                    {rescheduleSlots.map((slot) => {
                      const isBooked =
                        rescheduleBookedSlots.includes(slot.value) ||
                        rescheduleBookedSlots.includes(slot.label);
                      const isPast = isSlotPastForToday(rescheduleDate, slot.value);
                      const disabled = isBooked || isPast || Boolean(slot.shiftFull);
                      return (
                        <button
                          key={slot.value}
                          type="button"
                          disabled={disabled}
                          className={tw(`appt-slot-chip ${rescheduleTime === slot.value ? "selected" : ""}`)}
                          onClick={() => setRescheduleTime(slot.value)}
                        >
                          {slot.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              )}
            </div>

            <div className={tw("patient-modal-footer")}>
              <button
                type="button"
                className={tw("modal-cancel-btn")}
                onClick={() => setRescheduleAppt(null)}
                disabled={actionLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className={tw("modal-save-btn")}
                disabled={actionLoading || !rescheduleDate || !rescheduleTime}
                onClick={handleRescheduleSubmit}
              >
                {actionLoading ? "Saving..." : "Confirm Reschedule"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
