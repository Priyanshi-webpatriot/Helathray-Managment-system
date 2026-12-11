import "../styles/reminderChat.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState } from "react";

import API from "../api";
import ConfirmDeleteDialog from "./ConfirmDeleteDialog";

import { FaUserMd } from "react-icons/fa";

export default function DoctorReminderBox() {

    const [open, setOpen] = useState(false);

    const [reminders, setReminders] = useState([]);
    const [deleteReminderId, setDeleteReminderId] = useState(null);

    const fetchReminders = async () => {
        try {
            const res = await API.get("/reminders/doctor-reminders");

            setReminders(res.data);

        } catch (error) {
            console.log(error);
        }
    };

    const handleDelete = async (id) => {
        setDeleteReminderId(id);
    };

    const confirmDelete = async () => {
        if (!deleteReminderId) return;
        try {
            await API.delete(`/reminders/${deleteReminderId}`);
            setReminders((prev) => prev.filter((r) => r.id !== deleteReminderId));
            setDeleteReminderId(null);
        } catch (error) {
            console.error("Failed to delete reminder", error);
        }
    };

    useEffect(() => {
        fetchReminders();

        const interval = setInterval(() => {
            fetchReminders();
        }, 5000);

        return () => clearInterval(interval);
    }, []);

    return (
        <>
            {/* ICON */}
            <button
                type="button"
                className={tw("doctor-reminder-icon")}
                onClick={() => setOpen(!open)}
                aria-label="Toggle doctor reminders"
                aria-expanded={open}
            >
                <FaUserMd />
            </button>

            {/* CHATBOX */}
            {open && (
                <div className={tw("doctor-reminder-chatbox")}>
                    <div className={tw("doctor-reminder-header")}>
                        AI Doctor Reminders
                    </div>

                    <div className={tw("doctor-reminder-messages")}>
                        {reminders.length === 0 ? (
                            <p>No reminders available</p>
                        ) : (
                            reminders.map((r) => (
                                <div
                                    key={r.id}
                                    className={tw("doctor-reminder-card")}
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
                                        Patient: {r.appointment?.patient?.name}
                                    </small>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
            <ConfirmDeleteDialog
                open={!!deleteReminderId}
                title="Delete Reminder?"
                message="Please confirm before removing this appointment reminder."
                onCancel={() => setDeleteReminderId(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}
