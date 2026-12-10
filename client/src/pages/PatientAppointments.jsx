import "../styles/appointment.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import API from "../api";

import { BsCalendar2Check, BsCalendarCheck, BsClock, BsInbox } from "react-icons/bs";
import { FaChevronLeft, FaChevronRight, FaTimes, FaUserMd } from "react-icons/fa";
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

export default function PatientAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("TODAY");
  const [timeFilter, setTimeFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const limit = 5;

  const [rescheduleAppt, setRescheduleAppt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleBookedSlots, setRescheduleBookedSlots] = useState([]);
  const [rescheduleShiftSlots, setRescheduleShiftSlots] = useState([]);
  const [rescheduleHasOpd, setRescheduleHasOpd] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchMyAppointments = async () => {
    try {
      const res = await API.get("/patient-appointments/my");
      setAppointments(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Failed to fetch appointments:", error);
      toast.error("Failed to load your appointments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyAppointments();
  }, []);

  useEffect(() => {
    if (!rescheduleAppt?.doctorId || !rescheduleDate) {
      setRescheduleBookedSlots([]);
      setRescheduleShiftSlots([]);
      setRescheduleHasOpd(false);
      return;
    }
    let cancelled = false;
    setLoadingSlots(true);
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
        if (!cancelled) setLoadingSlots(false);
      });
    return () => { cancelled = true; };
  }, [rescheduleAppt, rescheduleDate]);

  const handleCancel = async (appt) => {
    try {
      setActionLoading(true);
      await API.patch(`/appointments/${appt.uuid || appt.id}/cancel`);
      toast.success("Appointment cancelled successfully!");
      fetchMyAppointments();
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to cancel appointment");
    } finally {
      setActionLoading(false);
    }
  };

  const openReschedule = (appt) => {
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
      fetchMyAppointments();
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to reschedule appointment");
    } finally {
      setActionLoading(false);
    }
  };

  const filteredAppointments = useMemo(() => {
    return filterAndSortAppointmentsAsc(appointments, {
      dateFilter,
      timeFilter,
      statusFilter: filter,
    });
  }, [appointments, filter, dateFilter, timeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / limit));
  const paginatedAppointments = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    return filteredAppointments.slice(start, start + limit);
  }, [filteredAppointments, page, totalPages]);

  const rescheduleSlots = rescheduleHasOpd
    ? rescheduleShiftSlots
    : rescheduleAppt?.doctor?.timing
    ? generateDoctorSlots(rescheduleAppt.doctor.timing)
    : generateDoctorSlots();

  return (
    <div className={tw("appt-page")} style={{ maxWidth: 1120, margin: "0 auto", paddingTop: 28 }}>
      <div className={tw("appt-page-header")} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
        <div className={tw("appt-header-left")}>
          <div className={tw("appt-header-icon")}>
            <BsCalendar2Check />
          </div>
          <div>
            <h1 className={tw("appt-page-title")}>My Appointments</h1>
            <p className={tw("appt-page-subtitle")}>View and manage your doctor visits, including completed consultations</p>
          </div>
        </div>

        <Link to="/patient-doctors" className={tw("appt-book-btn")} style={{ textDecoration: "none" }}>
          <FaUserMd />
          <span>Book New Appointment</span>
        </Link>
      </div>

      {/* Filter Pills */}
      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        {[
          { key: "ALL", label: "All" },
          { key: "SCHEDULED", label: "Scheduled" },
          { key: "RESCHEDULED", label: "Rescheduled" },
          { key: "COMPLETED", label: "Completed" },
          { key: "CANCELLED", label: "Cancelled" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={tw("appt-page-btn")}
            style={{
              background: filter === tab.key ? "#0284c7" : "#ffffff",
              color: filter === tab.key ? "#ffffff" : "#475569",
              borderColor: filter === tab.key ? "#0284c7" : "#e2e8f0",
            }}
            onClick={() => {
              setFilter(tab.key);
              setPage(1);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={tw("appt-list-card")}>
        <div className={tw("appt-list-header")} style={{ flexWrap: "wrap", gap: "12px" }}>
          <h3 className={tw("appt-list-title")}>
            <BsCalendar2Check />
            Appointments
          </h3>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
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

        {loading ? (
          <div className={tw("appt-empty")}>
            <p className={tw("appt-empty-desc")}>Loading your appointments...</p>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className={tw("appt-empty")}>
            <BsInbox className={tw("appt-empty-icon")} />
            <h4 className={tw("appt-empty-title")}>No appointments found</h4>
            <p className={tw("appt-empty-desc")}>Book a consultation with any verified specialist.</p>
          </div>
        ) : (
          <div className={tw("appt-table-wrap")}>
            <table className={tw("appt-table")}>
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedAppointments.map((a) => {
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
                    st === "CANCELLED" ? "Cancelled" : st === "COMPLETED" ? "Completed" : st === "RESCHEDULED" ? "Rescheduled" : "Scheduled";
                  return (
                    <tr key={a.id}>
                      <td>
                        <div className={tw("appt-doctor-row")}>
                          <div className={tw("appt-doctor-avatar")}>
                            {a.doctor?.name?.[0]?.toUpperCase() || "D"}
                          </div>
                          <div>
                            <div className={tw("appt-cell-primary")}>Dr. {a.doctor?.name || "Doctor"}</div>
                            {a.doctor?.specialty && (
                              <span className={tw("appt-spec-chip")}>{a.doctor.specialty}</span>
                            )}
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
                        <span className={tw(statusClass)}>
                          <span className={tw("appt-status-dot")} />
                          {label}
                        </span>
                      </td>
                      <td>
                        <div className={tw("appt-actions-cell")}>
                          <button
                            type="button"
                            className={tw("appt-action-btn reschedule")}
                            disabled={actionLoading || ["CANCELLED", "COMPLETED"].includes(st)}
                            onClick={() => openReschedule(a)}
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            className={tw("appt-action-btn cancel")}
                            disabled={actionLoading || ["CANCELLED", "COMPLETED"].includes(st)}
                            onClick={() => handleCancel(a)}
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className={tw("appt-pagination")}>
          <button
            type="button"
            className={tw("appt-page-btn")}
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <FaChevronLeft /> Prev
          </button>

          <span className={tw("appt-page-info")}>
            Page {Math.min(page, totalPages)} of {totalPages}
          </span>

          <button
            type="button"
            className={tw("appt-page-btn")}
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
                  Dr. {rescheduleAppt.doctor?.name} ({rescheduleAppt.doctor?.specialty})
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
                {loadingSlots ? (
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

