import { useEffect, useState } from "react";
import API from "../api";
import "../styles/reminderChat.css";
import { FaBell } from "react-icons/fa";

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

export default function ReminderChatBox() {

  const [open, setOpen] = useState(false);

  const [reminders, setReminders] = useState([]);

  const fetchReminders = async () => {

    try {

      const res = await API.get("/reminders/patient-reminders");
      const todayYMD = getTodayYMD();
      const list = Array.isArray(res.data) ? res.data : [];
      setReminders(
        list.filter((r) => {
          const ymd = getApptYMD(r.appointment?.date);
          return ymd ? ymd >= todayYMD : true;
        })
      );

    } catch (error) {
      console.log(error);
    }
  };

  const handleDelete = async (id) => {
    try {
      await API.delete(`/reminders/${id}`);
      setReminders((prev) => prev.filter((r) => r.id !== id));
    } catch (error) {
      console.error("Failed to delete reminder", error);
    }
  };

  useEffect(() => {
    fetchReminders();

    const interval = setInterval(() => {
      fetchReminders();
    }, 15000);

    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <div
        className="reminder-icon"
        onClick={() => setOpen(!open)}
      >
        <FaBell />
      </div>

      {open && (
        <div className="reminder-chatbox">
          <div className="reminder-header">
            Appointment Reminders
          </div>

          <div className="reminder-messages">
            {reminders.length === 0 ? (
              <p>No reminders today</p>
            ) : (
              reminders.map((r) => (
                <div
                  key={r.id}
                  className="reminder-card"
                  style={{ position: "relative" }}
                >
                  <button
                    onClick={() => handleDelete(r.id)}
                    title="Delete reminder"
                    style={{
                      position: "absolute",
                      top: "6px",
                      right: "8px",
                      background: "none",
                      border: "none",
                      color: "#94a3b8",
                      fontSize: "14px",
                      fontWeight: "bold",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => (e.target.style.color = "#ef4444")}
                    onMouseLeave={(e) => (e.target.style.color = "#94a3b8")}
                  >
                    ×
                  </button>

                  <p style={{ paddingRight: "16px" }}>{r.message}</p>

                  <small>
                    Doctor: {r.appointment?.doctor?.name}
                  </small>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}