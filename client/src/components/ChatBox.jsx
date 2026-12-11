import "../styles/chatbox.css";
import { tw } from "../utils/cssUtilities.js";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api";
import CustomSelect from "./CustomSelect.jsx";

import { FaComment, FaCheckCircle, FaCalendarAlt, FaClock, FaTimes } from "react-icons/fa";
import { toast } from "react-toastify";
import { generateDoctorSlots, getTodayDateStr, isSlotPastForToday } from "../utils/slotHelper";

export default function ChatBox() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [chat, setChat] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [activeDoctorId, setActiveDoctorId] = useState(null);
  const [slotInfo, setSlotInfo] = useState({ loading: false, loaded: false, error: false, booked: [], slots: [], hasOpdSchedules: false });

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const cleanText = (text) => {
    if (!text) return "";
    if (typeof text !== "string") return String(text);
    if (text.trim().startsWith('{"reply":') || text.trim().startsWith('{ "reply":') || text.includes('"reply":')) {
      return text
        .replace(/^\{\s*"reply"\s*:\s*"/i, "")
        .replace(/"\s*,?\s*"isMedical".*$/gi, "")
        .replace(/[\{\}]/g, "")
        .trim();
    }
    return text;
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [chat, loading, isOpen]);

  const sendMessage = async () => {
    if (!message.trim()) return;
    const user = JSON.parse(localStorage.getItem("user"));
    const userMsg = { type: "user", text: message };

    // Capture the recent 6 to 7 messages from the ongoing chat conversation
    const recentHistory = chat.slice(-7).map((m) => ({
      sender: m.type === "user" ? "Patient" : "Assistant",
      text: m.text,
    }));

    setChat((prev) => [...prev, userMsg]);
    setMessage("");
    setLoading(true);

    try {
      const endpoint = user ? "/chat" : "/chat/public";
      const res = await API.post(endpoint, { message, history: recentHistory });

      const botMsg = {
        type: "bot",
        text: res.data.reply,
        doctor: user ? res.data.doctor : null,
        askBooking: !!(user && res.data.doctor),
        requiresLoginForDoctor: !!(!user && res.data.requiresLoginForDoctor),
      };

      setChat((prev) => [...prev, botMsg]);
    } catch (err) {
      setChat((prev) => [
        ...prev,
        { type: "bot", text: "Something went wrong..." },
      ]);
    }

    setLoading(false);
  };

  const handleDeclineBooking = async (messageIndex) => {
    try {
      await API.post("/chat/booking-decline");
      setActiveDoctorId(null);
      setChat((prev) => [
        ...prev.map((item, index) => index === messageIndex ? { ...item, askBooking: false } : item),
        { type: "user", text: "No" },
        { type: "bot", text: "Okay" },
      ]);
    } catch (error) {
      toast.error(error.response?.data?.error || "Could not save your response. Please try again.");
    }
  };

  const handleBookFromChat = async (doctorId, date, time) => {
    try {
      const user = JSON.parse(localStorage.getItem("user"));

      if (!user) {
        toast.warning("Please login first");
        return;
      }

      if (!date) {
        toast.warning("Please select date");
        return;
      }

      const todayStr = new Date().toISOString().split("T")[0];
      if (date < todayStr) {
        toast.warning("Cannot book an appointment for a past date");
        return;
      }

      if (!time) {
        toast.warning("Please select time");
        return;
      }

      await API.post("/patient-appointments/book-from-chat", {
        doctorId,
        date,
        time,
      });

      toast.success("Appointment booked successfully!");
      setChat((prev) => [
        ...prev,
        { type: "bot", text: " Appointment booked successfully!" },
      ]);

      // sync with doctor page
      window.dispatchEvent(
        new CustomEvent("appointmentBooked", { detail: doctorId })
      );

      setActiveDoctorId(null);
      setSelectedDate("");
      setSelectedTime("");
    } catch (err) {
      const errMsg =
        err.response?.data?.error || "Booking failed. Please try again.";
      toast.error(errMsg);
    }
  };

  const loadChatSlots = async (doctor, date) => {
    setSlotInfo({ loading: true, loaded: false, error: false, booked: [], slots: [], hasOpdSchedules: false });
    setSelectedTime("");
    try {
      const res = await API.get("/patient-appointments/booked-slots", {
        params: { doctorId: doctor.id, date },
      });
      setSlotInfo({
        loading: false,
        loaded: true,
        error: false,
        booked: res.data?.bookedSlots || [],
        slots: res.data?.availableSlots ?? res.data?.shiftSlots ?? [],
        hasOpdSchedules: Boolean(res.data?.hasOpdSchedules),
      });
    } catch {
      setSlotInfo({ loading: false, loaded: false, error: true, booked: [], slots: [], hasOpdSchedules: false });
      toast.error("Could not load available appointment times.");
    }
  };

  const fetchChats = async () => {
    try {
      const user = JSON.parse(localStorage.getItem("user"));
      if (!user) return;

      const res = await API.get("/chat");

      const formattedChats = [];

      // The API already returns chats in chronological order (oldest first).
      // Keep that order so the newest conversation is at the bottom of the panel.
      res.data.forEach((c, index) => {
        const nextChat = res.data[index + 1];
        const bookingDeclined = Boolean(
          c.doctor && nextChat?.message === "No" && nextChat?.reply === "Okay"
        );
        if (c.message) {
          formattedChats.push({
            type: "user",
            text: c.message,
          });
        }

        formattedChats.push({
          type: "bot",
          text: c.reply,
          doctor: c.doctor,
          askBooking: !!c.doctor && !bookingDeclined,
        });
      });

      setChat(formattedChats);
    } catch (err) {
      console.log(err);
    }
  };

  const clearChatHistory = () => {
    toast(
      ({ closeToast }) => (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <span style={{ fontSize: "13.5px", fontWeight: "600", color: "#1e293b" }}>
            Are you sure you want to clear your chat history?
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
                  if (!user) return;

                  await API.delete("/chat");
                  setChat([]);
                  toast.success("Chat history cleared!");
                } catch (err) {
                  console.error(err);
                  toast.error("Failed to clear chat history.");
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
              Clear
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

  useEffect(() => {
    fetchChats();
  }, []);

  return (
    <>
      {/* Floating Chat Icon */}
      <div className={tw("chat-icon")} onClick={() => setIsOpen(!isOpen)}>
        <FaComment />
      </div>

      {/* Chatbox */}
      {isOpen && (
        <div className={tw("chatbox")}>
          <div className={tw("doctor-ai-header")}>
            <span>AI Assistant</span>
            {chat.length > 0 && (
              <button className={tw("clear-chat-btn")} onClick={clearChatHistory}>
                Clear Chat
              </button>
            )}
            <button type="button" className={tw("chat-close-btn")} onClick={() => setIsOpen(false)} aria-label="Close chat">
              <FaTimes />
            </button>
          </div>
          <div className={tw("messages min-h-0")}>
            {chat.map((c, i) => (
              <div
                key={i}
                className={`min-w-0 ${c.doctor ? "w-[96%] max-w-[96%]" : "max-w-[85%]"} break-words rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${c.type === "user" ? "self-end rounded-br-[2px] bg-sky-600 text-white" : "self-start rounded-bl-[2px] border border-slate-200 bg-white text-slate-900"}`}
              >
                <p className="m-0 whitespace-pre-wrap break-words">{cleanText(c.text)}</p>

                {c.type === "bot" && c.doctor && (
                  <div className={tw("doctor-card")}>
                    <strong>Suggested Doctor:</strong>
                    <p>Name: {c.doctor.name}</p>
                    <p>Specialty: {c.doctor.specialty}</p>
                    <p>Mobile: {c.doctor.mobile}</p>
                    <p>Experience: {c.doctor.experience}</p>

                    {c.askBooking && (
                      <div className={tw("booking-actions")}>
                        <p className={tw("booking-text")}>Do you want to book appointment?</p>

                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            className={`h-8 flex-1 rounded-lg px-3 text-[11.5px] font-bold transition-colors ${activeDoctorId === c.doctor.id ? "bg-sky-600 text-white shadow-sm" : "bg-sky-50 text-sky-700 hover:bg-sky-600 hover:text-white"}`}
                            onClick={() => {
                              setActiveDoctorId(c.doctor.id);
                              setSelectedDate("");
                              setSelectedTime("");
                              setSlotInfo({ loading: false, loaded: false, error: false, booked: [], slots: [], hasOpdSchedules: false });
                            }}
                          >
                            Yes
                          </button>

                          <button
                            type="button"
                            className="h-8 flex-1 rounded-lg bg-slate-100 px-3 text-[11.5px] font-bold text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900"
                            onClick={() => handleDeclineBooking(i)}
                          >
                            No
                          </button>
                        </div>
                      </div>
                    )}

                    {/* DATE + TIME PICKER */}
                    {activeDoctorId === c.doctor.id && (
                      <div className={tw("date-picker")}>
                        <div className={tw("chat-booking-inputs")}>
                          <div className={tw("chat-input-field")}>
                            <label className={tw("chat-input-label")}>
                              <FaCalendarAlt style={{ fontSize: 10 }} /> Date
                            </label>
                            <input
                              type="date"
                              className="!h-[38px] !w-full !min-w-0 !rounded-lg !border !border-slate-300 !bg-white !px-2.5 !text-[13px] !text-slate-900 !outline-none focus:!border-sky-600 focus:!ring-2 focus:!ring-sky-100"
                              value={selectedDate}
                              onChange={(e) => {
                                const nextDate = e.target.value;
                                setSelectedDate(nextDate);
                                if (nextDate) loadChatSlots(c.doctor, nextDate);
                                else setSlotInfo({ loading: false, loaded: false, error: false, booked: [], slots: [], hasOpdSchedules: false });
                              }}
                              min={getTodayDateStr()}
                            />
                          </div>

                          {selectedDate && (
                          <div className={tw("chat-input-field")}>
                            <label className={tw("chat-input-label")}>
                              <FaClock style={{ fontSize: 10 }} /> Time Slot
                            </label>
                            {(() => {
                              const slots = slotInfo.hasOpdSchedules || !slotInfo.loaded
                                ? slotInfo.slots
                                : generateDoctorSlots(c.doctor.timing);
                              const availableSlots = slots.filter((slot) =>
                                !slotInfo.booked.includes(slot.value) &&
                                !slotInfo.booked.includes(slot.label) &&
                                !slot.shiftFull &&
                                !isSlotPastForToday(selectedDate, slot.value)
                              );
                              return (
                                <CustomSelect
                                  value={selectedTime}
                                  disabled={slotInfo.loading || !slotInfo.loaded || slotInfo.error || availableSlots.length === 0}
                                  onChange={(e) => setSelectedTime(e.target.value)}
                                  placeholder={
                                    slotInfo.loading
                                      ? "Loading OPD slots..."
                                      : slotInfo.error
                                      ? "Availability unavailable"
                                      : !slotInfo.loaded
                                      ? "Choose a date first"
                                      : availableSlots.length
                                      ? "Choose Time Slot"
                                      : slotInfo.hasOpdSchedules
                                      ? "No available OPD slots"
                                      : "No available time slots"
                                  }
                                  ariaLabel="Available appointment time slots"
                                >
                                  {availableSlots.map((slot) => (
                                    <option key={slot.value} value={slot.value}>
                                      {slot.label} - {slot.shiftName || `${slot.period} Slot`}
                                    </option>
                                  ))}
                                </CustomSelect>
                              );
                            })()}
                          </div>
                          )}
                        </div>

                        <button
                          type="button"
                          className={tw("btn-confirm-booking")}
                          onClick={() =>
                            handleBookFromChat(
                              c.doctor.id,
                              selectedDate,
                              selectedTime
                            )
                          }
                        >
                          <FaCheckCircle style={{ marginRight: 6 }} /> Confirm Appointment
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {c.requiresLoginForDoctor && (
                  <div
                    style={{
                      marginTop: "8px",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: "#f0f9ff",
                      border: "1px solid #bae6fd",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: "12px", fontWeight: "600", color: "#0c4a6e" }}>
                      Login to get doctor recommendations &amp; book an appointment.
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate("/login")}
                      style={{
                        padding: "5px 12px",
                        borderRadius: "7px",
                        border: "none",
                        background: "#0284c7",
                        color: "#ffffff",
                        fontSize: "11.5px",
                        fontWeight: "700",
                        cursor: "pointer",
                      }}
                    >
                      Login
                    </button>
                  </div>
                )}
              </div>
            ))}

            {loading && <div className="min-w-0 max-w-[85%] break-words rounded-2xl rounded-bl-[2px] border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-900 shadow-sm">Typing...</div>}
            <div ref={messagesEndRef} />
          </div>

          <div className={tw("input-area")}>
            <input
              className="min-w-0 flex-1"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your symptoms..."
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            />
            <button
              className="!h-10 !w-auto !min-w-[64px] shrink-0 rounded-lg !bg-sky-700 px-4 text-sm font-bold text-white transition hover:!bg-sky-800"
              onClick={sendMessage}
            >
              Send
            </button>
          </div>
        </div>
      )}
    </>
  );
}
