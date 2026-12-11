import "../styles/doctorScheduleCalendar.css";
import { tw } from "../utils/cssUtilities.js";
import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  FaCalendarAlt,
  FaChevronLeft,
  FaChevronRight,
  FaClock,
  FaUserInjured,
  FaCheckCircle,
  FaTimesCircle,
  FaRedo,
  FaPhoneAlt,
  FaCalendarDay,
  FaStethoscope,
  FaUserCircle
} from "react-icons/fa";
import { formatTimeTo12Hour } from "../utils/slotHelper";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function DoctorScheduleCalendar({ appointments = [], doctorName = "", doctorTiming = "" }) {
  const today = useMemo(() => new Date(), []);
  const [currentDate, setCurrentDate] = useState(new Date());

  // Helper to extract YYYY-MM-DD
  const formatYMD = (dateObj) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const todayStr = formatYMD(today);
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  // Normalize appointment date to YYYY-MM-DD
  const getApptDateKey = (rawDate) => {
    if (!rawDate) return "";
    if (typeof rawDate === "string") return rawDate.split("T")[0];
    const d = new Date(rawDate);
    return formatYMD(d);
  };

  // Group appointments by date
  const appointmentsByDate = useMemo(() => {
    const map = {};
    appointments.forEach((appt) => {
      const key = getApptDateKey(appt.date);
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push(appt);
    });

    // Sort appointments on each date chronologically by time
    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => {
        const timeA = a.time || "";
        const timeB = b.time || "";
        return timeA.localeCompare(timeB);
      });
    });

    return map;
  }, [appointments]);

  // Appointments for the currently selected date
  const selectedDayAppointments = appointmentsByDate[selectedDateStr] || [];

  // Monthly stats
  const monthlyStats = useMemo(() => {
    let monthTotal = 0;
    let todayCount = appointmentsByDate[todayStr]?.length || 0;

    Object.keys(appointmentsByDate).forEach((dateKey) => {
      const [y, m] = dateKey.split("-").map(Number);
      if (y === currentYear && m === currentMonth + 1) {
        monthTotal += appointmentsByDate[dateKey].length;
      }
    });

    return { monthTotal, todayCount };
  }, [appointmentsByDate, currentYear, currentMonth, todayStr]);

  // Calendar Grid Calculations
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    const totalDaysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const totalDaysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const days = [];

    // Leading days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = totalDaysInPrevMonth - i;
      const prevDate = new Date(currentYear, currentMonth - 1, dayNum);
      const key = formatYMD(prevDate);
      days.push({
        dayNumber: dayNum,
        dateKey: key,
        isCurrentMonth: false,
        appointments: appointmentsByDate[key] || []
      });
    }

    // Current month days
    for (let dayNum = 1; dayNum <= totalDaysInMonth; dayNum++) {
      const thisDate = new Date(currentYear, currentMonth, dayNum);
      const key = formatYMD(thisDate);
      days.push({
        dayNumber: dayNum,
        dateKey: key,
        isCurrentMonth: true,
        appointments: appointmentsByDate[key] || []
      });
    }

    // Keep six calendar rows so the calendar panel has a consistent height
    // across months, including months that would otherwise use only four or five.
    const remainingCells = 42 - days.length;
    for (let nextDayNum = 1; nextDayNum <= remainingCells; nextDayNum++) {
      const nextDate = new Date(currentYear, currentMonth + 1, nextDayNum);
      const key = formatYMD(nextDate);
      days.push({
        dayNumber: nextDayNum,
        dateKey: key,
        isCurrentMonth: false,
        appointments: appointmentsByDate[key] || []
      });
    }

    return days;
  }, [currentYear, currentMonth, appointmentsByDate]);

  // Month Navigation Handlers
  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const handleJumpToToday = () => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateStr(formatYMD(now));
  };

  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNowTick(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Next upcoming non-cancelled appointment for today
  const nextPatientUp = useMemo(() => {
    const todayAppts = appointmentsByDate[todayStr] || [];
    const currentMins = nowTick.getHours() * 60 + nowTick.getMinutes();

    for (const appt of todayAppts) {
      if ((appt.status || "SCHEDULED").toUpperCase() === "CANCELLED") continue;
      if (!appt.time) continue;
      const [h, m] = String(appt.time).split(":").map(Number);
      if (isNaN(h) || isNaN(m)) continue;
      const apptMins = h * 60 + m;
      if (apptMins >= currentMins - 5) {
        const diff = Math.max(0, apptMins - currentMins);
        const countdown =
          diff === 0
            ? "Starting now"
            : diff < 60
            ? `in ${diff} min${diff === 1 ? "" : "s"}`
            : `in ${Math.floor(diff / 60)} hr${Math.floor(diff / 60) > 1 ? "s" : ""} ${diff % 60 ? `${diff % 60}m` : ""}`.trim();
        return { appt, countdown };
      }
    }
    return null;
  }, [appointmentsByDate, todayStr, nowTick]);

  // Formatted date string for selected date
  const selectedDateFormatted = useMemo(() => {
    if (!selectedDateStr) return "";
    const [y, m, d] = selectedDateStr.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    return dateObj.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }, [selectedDateStr]);

  return (
    <div className={tw("doctor-calendar-container")}>
      {/* ── NEXT PATIENT UP BANNER ── */}
      {nextPatientUp && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
            padding: "14px 20px",
            marginBottom: "16px",
            borderRadius: "16px",
            background: "linear-gradient(135deg, #0369a1 0%, #0284c7 100%)",
            color: "#ffffff",
            boxShadow: "0 10px 25px rgba(2, 132, 199, 0.22)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
            <span
              style={{
                background: "rgba(255,255,255,0.2)",
                border: "1px solid rgba(255,255,255,0.3)",
                padding: "4px 10px",
                borderRadius: "999px",
                fontSize: "11px",
                fontWeight: "800",
                letterSpacing: "0.6px",
                textTransform: "uppercase",
              }}
            >
              Next Patient Up
            </span>
            <div>
              <div style={{ fontSize: "15.5px", fontWeight: "800" }}>
                {nextPatientUp.appt.patient?.name || "Patient"}{" "}
                <span style={{ fontWeight: "500", opacity: 0.9, fontSize: "13px" }}>
                  ({formatTimeTo12Hour(nextPatientUp.appt.time)})
                </span>
              </div>
              <div style={{ fontSize: "12px", opacity: 0.9, marginTop: "2px" }}>
                {[
                  nextPatientUp.appt.patient?.gender,
                  nextPatientUp.appt.patient?.age ? `${nextPatientUp.appt.patient.age} yrs` : null,
                  (nextPatientUp.appt.status || "SCHEDULED").toUpperCase() === "RESCHEDULED"
                    ? "Rescheduled"
                    : "Confirmed",
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                background: "#ffffff",
                color: "#0369a1",
                padding: "6px 12px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: "800",
              }}
            >
              ⏱ {nextPatientUp.countdown}
            </span>
            <Link
              to="/patients-details"
              style={{
                background: "rgba(15, 23, 42, 0.25)",
                color: "#ffffff",
                textDecoration: "none",
                padding: "7px 14px",
                borderRadius: "10px",
                fontSize: "12.5px",
                fontWeight: "700",
                border: "1px solid rgba(255,255,255,0.25)",
              }}
            >
              Open Patient List →
            </Link>
          </div>
        </div>
      )}

      {/* ── TOP STATS BAR ── */}
      <div className={tw("doc-cal-stats-bar")}>
        <div className={tw("doc-cal-stat-item")}>
          <div className={tw("doc-cal-stat-icon stat-icon-blue")}>
            <FaCalendarDay />
          </div>
          <div>
            <span className={tw("doc-cal-stat-label")}>Today's Consultations</span>
            <strong className={tw("doc-cal-stat-val")}>{monthlyStats.todayCount} Patients</strong>
          </div>
        </div>

        <div className={tw("doc-cal-stat-item")}>
          <div className={tw("doc-cal-stat-icon stat-icon-teal")}>
            <FaCalendarAlt />
          </div>
          <div>
            <span className={tw("doc-cal-stat-label")}>This Month ({MONTH_NAMES[currentMonth]})</span>
            <strong className={tw("doc-cal-stat-val")}>{monthlyStats.monthTotal} Appointments</strong>
          </div>
        </div>
      </div>

      {/* ── MAIN CALENDAR + AGENDA SPLIT ── */}
      <div className={tw("doc-cal-main-layout")}>
        {/* LEFT COLUMN: MONTHLY INTERACTIVE CALENDAR */}
        <div className={tw("doc-cal-left-panel")}>
          {/* Header with Navigation */}
          <div className={tw("doc-cal-nav-header")}>
            <div className={tw("doc-cal-month-title")}>
              <FaCalendarAlt style={{ color: "#0284c7" }} />
              <span>
                {MONTH_NAMES[currentMonth]} {currentYear}
              </span>
            </div>

            <div className={tw("doc-cal-nav-controls")}>
              <button
                type="button"
                className={tw("doc-cal-today-btn")}
                onClick={handleJumpToToday}
                title="Jump to today"
              >
                Today
              </button>
              <button
                type="button"
                className={tw("doc-cal-arrow-btn")}
                onClick={handlePrevMonth}
                title="Previous Month"
              >
                <FaChevronLeft />
              </button>
              <button
                type="button"
                className={tw("doc-cal-arrow-btn")}
                onClick={handleNextMonth}
                title="Next Month"
              >
                <FaChevronRight />
              </button>
            </div>
          </div>

          {/* Weekday Labels */}
          <div className={tw("doc-cal-weekdays-row")}>
            {WEEKDAY_NAMES.map((name) => (
              <div key={name} className={tw("doc-cal-weekday-label")}>
                {name}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className={tw("doc-cal-days-grid")}>
            {calendarDays.map((cell, idx) => {
              const isTodayCell = cell.dateKey === todayStr;
              const isSelectedCell = cell.dateKey === selectedDateStr;
              const apptCount = cell.appointments.length;
              const hasAppts = apptCount > 0;

              return (
                <div
                  key={idx}
                  className={tw(`doc-cal-day-cell ${
                    cell.isCurrentMonth ? "in-month" : "out-of-month"
                  } ${isTodayCell ? "is-today" : ""} ${
                    isSelectedCell ? "is-selected" : ""
                  } ${hasAppts ? "has-appts" : ""}`)}
                  onClick={() => {
                    setSelectedDateStr(cell.dateKey);
                    if (!cell.isCurrentMonth) {
                      const clickedDate = new Date(`${cell.dateKey}T00:00:00`);
                      setCurrentDate(new Date(clickedDate.getFullYear(), clickedDate.getMonth(), 1));
                    }
                  }}
                >
                  <div className={tw("doc-cal-day-top")}>
                    <span className={tw("doc-cal-day-num")}>{cell.dayNumber}</span>
                    {isTodayCell && <span className={tw("doc-cal-today-dot")} title="Today"></span>}
                  </div>

                  {hasAppts && (
                    <div className={tw("doc-cal-badge-wrap")}>
                      <span className={tw("doc-cal-appt-chip")}>
                        {apptCount} {apptCount === 1 ? "Appt" : "Appts"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: SELECTED DAY PATIENT QUEUE & AGENDA */}
        <div className={tw("doc-cal-right-panel")}>
          <div className={tw("doc-agenda-header")}>
            <div>
              <span className={tw("doc-agenda-caption")}>OPD CLINICAL QUEUE</span>
              <h3 className={tw("doc-agenda-date")}>{selectedDateFormatted}</h3>
            </div>
            <span
              className={tw(`doc-agenda-count-badge ${
                selectedDayAppointments.length > 0 ? "active" : "empty"
              }`)}
            >
              {selectedDayAppointments.length}{" "}
              {selectedDayAppointments.length === 1 ? "Patient" : "Patients"}
            </span>
          </div>

          <div className={tw("doc-agenda-list")}>
            {selectedDayAppointments.length > 0 ? (
              selectedDayAppointments.map((appt, i) => {
                const patientName = appt.patient?.name || "Patient";
                const patientAge = appt.patient?.age ? `${appt.patient.age} yrs` : "";
                const patientGender = appt.patient?.gender || "";
                const patientMobile = appt.patient?.mobile || "";
                const formattedTime = formatTimeTo12Hour(appt.time);
                const initial = patientName.charAt(0).toUpperCase();

                return (
                  <div key={appt.id || i} className={tw("doc-agenda-card")}>
                    <div className={tw("doc-agenda-card-time")}>
                      <FaClock style={{ color: "#0284c7" }} />
                      <strong>{formattedTime || "Scheduled"}</strong>
                    </div>

                    <div className={tw("doc-agenda-card-body")}>
                      <div className={tw("doc-agenda-avatar")}>{initial}</div>
                      <div className={tw("doc-agenda-info")}>
                        <div className={tw("doc-agenda-patient-row")}>
                          <h4 className={tw("doc-agenda-patient-name")}>{patientName}</h4>
                          {(() => {
                            const st = (appt.status || "SCHEDULED").toUpperCase();
                            if (st === "CANCELLED") {
                              return (
                                <span className={tw("doc-agenda-status-pill cancelled")}>
                                  <FaTimesCircle /> Cancelled
                                </span>
                              );
                            }
                            if (st === "RESCHEDULED") {
                              return (
                                <span className={tw("doc-agenda-status-pill rescheduled")}>
                                  <FaRedo /> Rescheduled
                                </span>
                              );
                            }
                            return (
                              <span className={tw("doc-agenda-status-pill")}>
                                <FaCheckCircle /> Confirmed
                              </span>
                            );
                          })()}
                        </div>
                        <div className={tw("doc-agenda-meta")}>
                          {patientGender && <span>{patientGender}</span>}
                          {patientAge && <span>• {patientAge}</span>}
                          {patientMobile && (
                            <span className={tw("doc-agenda-phone")}>
                              • <FaPhoneAlt style={{ fontSize: "10px" }} /> {patientMobile}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className={tw("doc-agenda-empty")}>
                <div className={tw("doc-agenda-empty-icon")}>
                  <FaCalendarDay />
                </div>
                <h4>No Consultations Scheduled</h4>
                <p>
                  There are no booked patient appointments for this date.
                  Upcoming slots remain open for patient bookings.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

