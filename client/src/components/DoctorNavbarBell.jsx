import { useEffect, useState, useRef, useMemo } from "react";
import { FaBell, FaTimes, FaCalendarCheck } from "react-icons/fa";
import API from "../api";

const getTodayYMD = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getApptYMD = (dateVal) => {
  if (!dateVal) return "";
  return typeof dateVal === "string" ? dateVal.split("T")[0] : new Date(dateVal).toISOString().split("T")[0];
};

export default function DoctorNavbarBell() {
  const [open, setOpen] = useState(false);
  const [reminders, setReminders] = useState([]);
  const dropdownRef = useRef(null);

  const fetchReminders = async () => {
    try {
      const res = await API.get("/reminders/doctor-reminders");
      setReminders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch doctor notifications:", err);
    }
  };

  useEffect(() => {
    fetchReminders();
    const interval = setInterval(fetchReminders, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleDismiss = async (id, e) => {
    e.stopPropagation();
    try {
      await API.delete(`/reminders/${id}`);
      setReminders((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error("Failed to dismiss notification:", err);
    }
  };

  const todayYMD = getTodayYMD();

  const sortedReminders = useMemo(() => {
    const upcomingOnly = reminders.filter((r) => {
      const ymd = getApptYMD(r.appointment?.date);
      return ymd ? ymd >= todayYMD : true;
    });

    const getPriority = (r) => {
      const ymd = getApptYMD(r.appointment?.date);
      if (!ymd) return 3;
      if (ymd === todayYMD) return 0; // Today's appointments first
      return 1;                       // Upcoming appointments next (nearest date first)
    };

    return upcomingOnly.sort((a, b) => {
      const pA = getPriority(a);
      const pB = getPriority(b);
      if (pA !== pB) return pA - pB;

      const dateA = getApptYMD(a.appointment?.date);
      const dateB = getApptYMD(b.appointment?.date);
      if (pA <= 1 && dateA !== dateB) return dateA.localeCompare(dateB);

      const timeA = String(a.appointment?.time || "");
      const timeB = String(b.appointment?.time || "");
      if (pA <= 1 && timeA !== timeB) return timeA.localeCompare(timeB);

      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [reminders, todayYMD]);

  return (
    <div ref={dropdownRef} style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Appointment Notifications"
        style={{
          position: "relative",
          width: "38px",
          height: "38px",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          background: open ? "#e0f2fe" : "#f8fafc",
          color: open ? "#0284c7" : "#475569",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "16px",
          cursor: "pointer",
          transition: "all 0.15s ease",
        }}
      >
        <FaBell />
        {sortedReminders.length > 0 && (
          <span
            style={{
              position: "absolute",
              top: "-5px",
              right: "-5px",
              background: "#ef4444",
              color: "#ffffff",
              fontSize: "10px",
              fontWeight: "800",
              minWidth: "18px",
              height: "18px",
              borderRadius: "999px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 4px",
              border: "2px solid #ffffff",
            }}
          >
            {sortedReminders.length}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "46px",
            right: 0,
            width: "340px",
            maxHeight: "400px",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "14px",
            boxShadow: "0 18px 45px rgba(15, 23, 42, 0.16)",
            zIndex: 9999,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              padding: "12px 16px",
              borderBottom: "1px solid #f1f5f9",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "#f8fafc",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <FaCalendarCheck style={{ color: "#0284c7" }} />
              <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>Notifications</strong>
            </div>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "700",
                color: "#0369a1",
                background: "#e0f2fe",
                padding: "2px 8px",
                borderRadius: "999px",
              }}
            >
              {sortedReminders.length} {sortedReminders.length === 1 ? "alert" : "alerts"}
            </span>
          </div>

          <div style={{ overflowY: "auto", maxHeight: "340px", padding: "8px" }}>
            {sortedReminders.length === 0 ? (
              <div style={{ padding: "28px 16px", textAlign: "center", color: "#94a3b8", fontSize: "13px" }}>
                No new appointment notifications
              </div>
            ) : (
              sortedReminders.map((r) => {
                const msg = r.message || "";
                const isToday = getApptYMD(r.appointment?.date) === todayYMD;
                const isCancel = msg.toLowerCase().startsWith("cancelled");
                const isReschedule = msg.toLowerCase().startsWith("rescheduled");
                const accent = isCancel ? "#ef4444" : isReschedule ? "#f59e0b" : isToday ? "#10b981" : "#0284c7";
                return (
                  <div
                    key={r.id}
                    style={{
                      position: "relative",
                      padding: "10px 28px 10px 12px",
                      marginBottom: "6px",
                      borderRadius: "10px",
                      background: isToday ? "#f0fdf4" : "#f8fafc",
                      border: isToday ? "1px solid #bbf7d0" : "1px solid #e2e8f0",
                      borderLeft: `3.5px solid ${accent}`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={(e) => handleDismiss(r.id, e)}
                      title="Dismiss"
                      style={{
                        position: "absolute",
                        top: "8px",
                        right: "8px",
                        background: "none",
                        border: "none",
                        color: "#94a3b8",
                        cursor: "pointer",
                        fontSize: "12px",
                        padding: "2px",
                      }}
                    >
                      <FaTimes />
                    </button>
                    {isToday && (
                      <span
                        style={{
                          display: "inline-block",
                          fontSize: "10px",
                          fontWeight: "800",
                          color: "#15803d",
                          background: "#dcfce7",
                          padding: "1px 7px",
                          borderRadius: "999px",
                          marginBottom: "4px",
                          letterSpacing: "0.4px",
                        }}
                      >
                        TODAY
                      </span>
                    )}
                    <p style={{ margin: 0, fontSize: "12.5px", color: "#1e293b", lineHeight: "1.45" }}>
                      {msg}
                    </p>
                    <div style={{ marginTop: "4px", fontSize: "11px", color: "#64748b", fontWeight: "600" }}>
                      Patient: {r.appointment?.patient?.name || "Patient"}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

