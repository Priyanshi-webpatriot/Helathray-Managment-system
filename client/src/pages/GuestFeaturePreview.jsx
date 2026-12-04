import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BsCheckCircleFill, BsArrowLeft } from "react-icons/bs";

const PATIENT_FEATURES = {
  appointments: {
    tabLabel: "Appointments",
    eyebrow: "Zero Queue OPD Visits",
    title: "Book Confirmed Doctor Slots & Get Timely Reminders",
    subtitle:
      "Pick your preferred specialist, see real-time available time slots, and manage or reschedule upcoming visits anytime.",
    bullets: [
      "Live slot availability across verified specialists & clinics",
      "Instant booking confirmation with zero phone delays",
      "Automated reminders before every scheduled consultation",
    ],
  },
  notes: {
    tabLabel: "Health Notes",
    eyebrow: "Clear Care Instructions & Rx",
    title: "Understand Your Visit Summary & Prescriptions Easily",
    subtitle:
      "Every approved consultation automatically generates a clear, plain-language summary with your prescribed medicines and follow-up plan.",
    bullets: [
      "Doctor-signed visit summaries in easy-to-read language",
      "Clear medication dosages, meal timings, and follow-up dates",
      "Print or review past consultation notes anytime",
    ],
  },
  profile: {
    tabLabel: "Health Profile",
    eyebrow: "Private EHR & 24/7 Guidance",
    title: "Your Encrypted Health Profile & Personal AI Assistant",
    subtitle:
      "Keep your blood group, allergies, vitals, and medical history safe with AES-256 encryption and get instant 24/7 health guidance.",
    bullets: [
      "AES-256 encrypted medical history, allergies, and vitals",
      "24/7 AI Health Assistant tailored to your health questions",
      "All your clinics, doctors, and records in one secure portal",
    ],
  },
};

const DOCTOR_FEATURES = {
  appointments: {
    tabLabel: "Appointments",
    eyebrow: "OPD & Slot Scheduling",
    title: "Smart Doctor Appointment Management",
    subtitle:
      "Manage daily OPD queues, prevent double bookings, and automate patient reminders.",
    image: "/images/doctor-preview/opd-scheduling.jpg",
    bullets: [
      "View daily, weekly, and monthly OPD schedules in one calendar",
      "Prevent slot conflicts with real-time availability checks",
      "Send automated appointment & reschedule alerts to patients",
      "Reschedule or cancel consultations in a single click",
    ],
  },
  ehr: {
    tabLabel: "Patient EHR",
    eyebrow: "Patient EHR & AI Co-pilot",
    title: "Encrypted EHR & Clinical AI Assistant",
    subtitle:
      "Review patient medical history, vitals, and generate AI-assisted clinical insights.",
    image: "/images/doctor-preview/patient-ehr-copilot.jpg",
    bullets: [
      "Access AES-256 encrypted patient medical records & vitals",
      "Ask the AI Clinical Co-pilot for visit summaries & drug checks",
      "Track patient status (Active, Critical, Discharged) seamlessly",
      "Export structured clinical PDF reports in 1 click",
    ],
  },
  history: {
    tabLabel: "Patient History",
    eyebrow: "AI Voice-to-SOAP Scribe",
    title: "Patients Consultation History & SOAP Archive",
    subtitle:
      "Record consultations, review AI-structured SOAP notes, and sign approved records.",
    image: "/images/doctor-preview/ai-soap-scribe.jpg",
    bullets: [
      "Convert consultation audio into Doctor/Patient dialogue turns",
      "Generate structured SOAP, OPD Rx, Referral, or Certificate notes",
      "Edit drafts, approve & sign with automatic EHR sync",
      "Print clean clinical prescriptions & patient summaries anytime",
    ],
  },
};

export default function GuestFeaturePreview() {
  const { portal = "patient", feature } = useParams();
  const navigate = useNavigate();
  const isDoctor = portal === "doctor";
  const featuresMap = isDoctor ? DOCTOR_FEATURES : PATIENT_FEATURES;
  const activeKey = featuresMap[feature] ? feature : "appointments";
  const active = featuresMap[activeKey];

  useEffect(() => {
    const targetRole = isDoctor ? "doctor" : "patient";
    if (localStorage.getItem("guestPortal") !== targetRole) {
      localStorage.setItem("guestPortal", targetRole);
      window.dispatchEvent(new Event("guestPortalChanged"));
    }
  }, [isDoctor]);

  return (
    <div style={{ padding: "36px 24px 64px", background: "#f8fafc", minHeight: "calc(100vh - 80px)" }}>
      <div style={{ maxWidth: "1180px", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "24px" }}>
          <button
            type="button"
            className="doc-guest-btn-secondary"
            style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "9px 16px" }}
            onClick={() => navigate("/")}
          >
            <BsArrowLeft />
            <span>Back to Home</span>
          </button>

          <div className="doc-tour-tabs" style={{ marginBottom: 0 }}>
            {Object.entries(featuresMap).map(([key, item]) => (
              <button
                key={key}
                type="button"
                className={`doc-tour-tab-btn ${activeKey === key ? "active" : ""}`}
                onClick={() => navigate(`/preview/${isDoctor ? "doctor" : "patient"}/${key}`)}
              >
                {item.tabLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="doc-tour-card" style={{ background: "#ffffff" }}>
          {isDoctor ? (
            <div className="doc-tour-image-col">
              <img src={active.image} alt={active.title} className="doc-tour-preview-img" />
            </div>
          ) : (
            <div className="doc-tour-image-col" style={{ padding: "18px", background: "#f8fafc" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: "12px", marginBottom: "14px", borderBottom: "1px solid #e2e8f0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "26px", height: "26px", borderRadius: "8px", background: "#0284c7", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "800" }}>+</span>
                  <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>
                    CareScribe <span style={{ fontSize: "10px", background: "#e0f2fe", color: "#0284c7", padding: "2px 6px", borderRadius: "999px" }}>PATIENT</span>
                  </strong>
                </div>
                <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", background: "#fff", border: "1px solid #e2e8f0", padding: "3px 9px", borderRadius: "999px" }}>
                  Sample Preview
                </span>
              </div>

              {activeKey === "appointments" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <div>
                        <div style={{ fontWeight: "800", fontSize: "14px", color: "#0f172a" }}>Dr. Priyanshi</div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>Cardiology • J.J. Hospital, Mumbai</div>
                      </div>
                      <span style={{ fontSize: "11px", fontWeight: "700", background: "#dcfce7", color: "#15803d", padding: "3px 10px", borderRadius: "999px" }}>Confirmed</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "10px", paddingTop: "10px", borderTop: "1px solid #f1f5f9" }}>
                      <span style={{ fontSize: "12px", fontWeight: "700", color: "#0284c7", background: "#f0f9ff", padding: "4px 10px", borderRadius: "8px" }}>Tomorrow • 10:30 AM</span>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <span style={{ fontSize: "11px", fontWeight: "700", color: "#334155", background: "#f1f5f9", padding: "4px 10px", borderRadius: "7px" }}>Reschedule</span>
                        <span style={{ fontSize: "11px", fontWeight: "700", color: "#dc2626", background: "#fef2f2", padding: "4px 10px", borderRadius: "7px" }}>Cancel</span>
                      </div>
                    </div>
                  </div>
                  <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontWeight: "700", fontSize: "13px", color: "#0f172a" }}>Automated Reminder Active</div>
                      <div style={{ fontSize: "11.5px", color: "#64748b" }}>You will receive an alert before your slot starts</div>
                    </div>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#0284c7", background: "#e0f2fe", padding: "4px 10px", borderRadius: "999px" }}>On Time</span>
                  </div>
                </div>
              )}

              {activeKey === "notes" && (
                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                    <div>
                      <div style={{ fontWeight: "800", fontSize: "14px", color: "#0f172a" }}>Note from Dr. Priyanshi</div>
                      <div style={{ fontSize: "11.5px", color: "#64748b" }}>4 December 2026 • General Follow-up</div>
                    </div>
                    <span style={{ fontSize: "11px", fontWeight: "700", background: "#dcfce7", color: "#15803d", padding: "3px 10px", borderRadius: "999px" }}>Signed by Doctor</span>
                  </div>
                  <div style={{ background: "#f8fafc", borderRadius: "10px", padding: "12px", fontSize: "12.5px", color: "#334155", lineHeight: "1.55", marginBottom: "10px" }}>
                    <strong style={{ color: "#0f172a" }}>Care Summary:</strong> Mild viral fever. Stay well hydrated, take adequate rest for 2 days, and monitor temperature.
                  </div>
                  <div style={{ background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: "10px", padding: "10px 12px", fontSize: "12px", color: "#0369a1" }}>
                    <strong>Rx Medications:</strong> Paracetamol 500mg (1-0-1 • After Food • 3 Days)
                  </div>
                </div>
              )}

              {activeKey === "profile" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                      <div>
                        <div style={{ fontWeight: "800", fontSize: "14px", color: "#0f172a" }}>Aarav Patel</div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>32 yrs • Male • Blood Group: <strong style={{ color: "#dc2626" }}>O+</strong></div>
                      </div>
                      <span style={{ fontSize: "10.5px", fontWeight: "700", background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0", padding: "3px 9px", borderRadius: "999px" }}>AES-256 Encrypted</span>
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "11.5px", background: "#f8fafc", border: "1px solid #e2e8f0", padding: "4px 10px", borderRadius: "8px", color: "#334155", fontWeight: "600" }}>BP: 120/80 mmHg</span>
                      <span style={{ fontSize: "11.5px", background: "#f8fafc", border: "1px solid #e2e8f0", padding: "4px 10px", borderRadius: "8px", color: "#334155", fontWeight: "600" }}>Allergies: None</span>
                    </div>
                  </div>
                  <div style={{ background: "#fff", border: "1px solid #c7d2fe", borderRadius: "12px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "11px", fontWeight: "800", color: "#4f46e5", marginBottom: "4px" }}>CARESCRIBE AI HEALTH ASSISTANT</div>
                    <div style={{ fontSize: "12.5px", color: "#334155", lineHeight: "1.45" }}>
                      "Drink plenty of warm fluids and take Paracetamol only after food as advised by Dr. Priyanshi."
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="doc-tour-info-col">
            <span className="doc-preview-eyebrow">{active.eyebrow}</span>
            <h1 className="doc-tour-card-title">{active.title}</h1>
            <p className="doc-tour-card-desc">{active.subtitle}</p>

            <ul className="doc-preview-bullets">
              {active.bullets.map((item, idx) => (
                <li key={idx}>
                  <BsCheckCircleFill className="doc-preview-check" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="doc-guest-cta-row" style={{ marginTop: "22px", marginBottom: 0 }}>
              <button
                type="button"
                className="doc-guest-btn-primary"
                onClick={() => navigate("/login")}
              >
                {isDoctor ? "Sign In as Doctor to Access" : "Sign In as Patient to Access"}
              </button>
              <button
                type="button"
                className="doc-guest-btn-secondary"
                onClick={() => navigate("/register")}
              >
                {isDoctor ? "Register Your Clinic" : "Create Patient Account"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

