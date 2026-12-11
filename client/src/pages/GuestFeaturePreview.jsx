import { tw } from "../utils/cssUtilities.js";
import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  BsCheckCircleFill,
  BsShieldLock,
  BsLightningChargeFill,
  BsCalendar2Check,
  BsFileEarmarkMedical,
  BsActivity,
  BsClockHistory,
} from "react-icons/bs";

const PATIENT_FEATURES = {
  appointments: {
    tabLabel: "Appointments",
    eyebrow: "Zero Queue OPD Visits",
    title: "Book Confirmed Doctor Slots & Get Timely Reminders",
    subtitle:
      "Pick your preferred specialist, see real-time available time slots, and manage or reschedule upcoming visits anytime.",
    pills: ["Real-Time Slot Availability", "Instant Confirmation", "Automated Reminders"],
    bullets: [
      "Live slot availability across verified specialists & clinics",
      "Instant booking confirmation with zero phone delays",
      "Automated reminders before every scheduled consultation",
    ],
    steps: [
      { title: "Choose Specialist & Clinic", desc: "Browse verified doctors by specialty, city, or clinic timing." },
      { title: "Pick an Available Slot", desc: "See real-time open slots with zero double-booking conflicts." },
      { title: "Get Instant Alerts", desc: "Receive timely appointment reminders and reschedule in one click." },
    ],
    capabilities: [
      { title: "Conflict-Free Booking", desc: "Real-time slot locking ensures your confirmed time is reserved only for you." },
      { title: "1-Click Reschedule", desc: "Plans changed? Move or cancel upcoming appointments directly from your portal." },
      { title: "Timely Reminders", desc: "Never miss a follow-up with automated notifications before every visit." },
    ],
  },
  notes: {
    tabLabel: "Health Notes",
    eyebrow: "Clear Care Instructions & Rx",
    title: "Understand Your Visit Summary & Prescriptions Easily",
    subtitle:
      "Every approved consultation automatically generates a clear, plain-language summary with your prescribed medicines and follow-up plan.",
    pills: ["Doctor-Signed Summaries", "Clear 1-0-1 Rx Timings", "Print & Archive Ready"],
    bullets: [
      "Doctor-signed visit summaries in easy-to-read language",
      "Clear medication dosages, meal timings, and follow-up dates",
      "Print or review past consultation notes anytime",
    ],
    steps: [
      { title: "Doctor Completes Visit", desc: "Your doctor reviews and signs the structured clinical note." },
      { title: "AI Simplifies Summary", desc: "CareScribe creates an easy-to-read patient care summary automatically." },
      { title: "Access Anytime", desc: "Read your medicines, dosages, and follow-up advice from any device." },
    ],
    capabilities: [
      { title: "Plain-Language Advice", desc: "No confusing medical jargon — understand your diagnosis and next steps clearly." },
      { title: "Structured Prescriptions", desc: "Exact medicine names, meal relations, and duration organized in one card." },
      { title: "Complete Visit History", desc: "All signed consultation notes stay archived chronologically for future visits." },
    ],
  },
  profile: {
    tabLabel: "Health Profile",
    eyebrow: "Private EHR & 24/7 Guidance",
    title: "Your Encrypted Health Profile & Personal AI Assistant",
    subtitle:
      "Keep your blood group, allergies, vitals, and medical history safe with AES-256 encryption and get instant 24/7 health guidance.",
    pills: ["AES-256-GCM Encrypted", "24/7 AI Health Chat", "Unified Medical History"],
    bullets: [
      "AES-256 encrypted medical history, allergies, and vitals",
      "24/7 AI Health Assistant tailored to your health questions",
      "All your clinics, doctors, and records in one secure portal",
    ],
    steps: [
      { title: "Maintain Your Profile", desc: "Keep your blood group, contact, and allergy notes up to date." },
      { title: "Sync Clinical Records", desc: "Approved consultation records and vitals sync straight to your EHR." },
      { title: "Ask AI Anytime", desc: "Get instant, clear answers to everyday health and medication questions." },
    ],
    capabilities: [
      { title: "Bank-Grade Encryption", desc: "Sensitive medical notes and history are encrypted at rest using AES-256-GCM." },
      { title: "24/7 AI Assistant", desc: "Ask follow-up questions about symptoms, diet, or care instructions anytime." },
      { title: "Portable EHR Timeline", desc: "Share accurate blood group, allergies, and history with any specialist." },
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
    pills: ["Conflict-Free OPD Slots", "Automated Patient Alerts", "Calendar & Queue View"],
    bullets: [
      "View daily, weekly, and monthly OPD schedules in one calendar",
      "Prevent slot conflicts with real-time availability checks",
      "Send automated appointment & reschedule alerts to patients",
      "Reschedule or cancel consultations in a single click",
    ],
    steps: [
      { title: "Select Patient & Date", desc: "Pick an existing patient and view your live available OPD slots." },
      { title: "Confirm Conflict-Free Slot", desc: "Transactional slot locking prevents overlapping bookings." },
      { title: "Auto-Notify Both Sides", desc: "Instant reminders keep both you and your patient on schedule." },
    ],
    capabilities: [
      { title: "Live Slot Validation", desc: "Automatically checks your clinic timing and blocks already-booked slots." },
      { title: "Self-Scoped Security", desc: "Your schedule stays isolated and protected by verified doctor JWT auth." },
      { title: "Fast Rescheduling", desc: "Update consultation dates or cancel visits with instant notification updates." },
    ],
  },
  ehr: {
    tabLabel: "Patient EHR",
    eyebrow: "Patient EHR & AI Co-pilot",
    title: "Encrypted EHR & Clinical AI Assistant",
    subtitle:
      "Review patient medical history, vitals, and generate AI-assisted clinical insights.",
    image: "/images/doctor-preview/patient-ehr-copilot.jpg",
    pills: ["AES-256 Encrypted EHR", "AI Clinical Co-pilot", "1-Click PDF Reports"],
    bullets: [
      "Access AES-256 encrypted patient medical records & vitals",
      "Ask the AI Clinical Co-pilot for visit summaries & drug checks",
      "Track patient status (Active, Critical, Discharged) seamlessly",
      "Export structured clinical PDF reports in 1 click",
    ],
    steps: [
      { title: "Open Assigned Patient", desc: "Select any patient from your roster to load encrypted EHR records." },
      { title: "Query AI Co-pilot", desc: "Ask clinical questions about vitals, past diagnoses, or medication plans." },
      { title: "Export Clinical PDF", desc: "Generate clean, structured medical reports ready for sharing or filing." },
    ],
    capabilities: [
      { title: "PHI-Safe AI Context", desc: "Patient identifiers are sanitized before AI analysis while preserving clinical accuracy." },
      { title: "Status Tracking", desc: "Update patient clinical status (Active, Critical, Discharged) in real time." },
      { title: "Audit-Logged Access", desc: "Every EHR view and PDF export is recorded for HIPAA-style accountability." },
    ],
  },
  history: {
    tabLabel: "Patient History",
    eyebrow: "AI Voice-to-SOAP Scribe",
    title: "Patients Consultation History & SOAP Archive",
    subtitle:
      "Record consultations, review AI-structured SOAP notes, and sign approved records.",
    image: "/images/doctor-preview/ai-soap-scribe.jpg",
    pills: ["Voice-to-SOAP Scribe", "OPD Rx & Certificates", "1-Click Sign & Sync"],
    bullets: [
      "Convert consultation audio into Doctor/Patient dialogue turns",
      "Generate structured SOAP, OPD Rx, Referral, or Certificate notes",
      "Edit drafts, approve & sign with automatic EHR sync",
      "Print clean clinical prescriptions & patient summaries anytime",
    ],
    steps: [
      { title: "Record or Upload Audio", desc: "Capture consultation speech and format Doctor/Patient dialogue." },
      { title: "Generate Clinical Note", desc: "Produce SOAP, Quick OPD, Referral, or Medical Certificate formats in seconds." },
      { title: "Approve & Sync", desc: "Sign off to update Medical Records and deliver a friendly summary to the patient." },
    ],
    capabilities: [
      { title: "Multi-Template Scribe", desc: "Switch between SOAP, OPD Prescription, Referral Letter, and Fitness Certificate." },
      { title: "Searchable Archive", desc: "Filter past consultations by patient name, diagnosis, date range, or approval status." },
      { title: "Print-Ready Output", desc: "Print formatted clinical documents or patient care summaries cleanly." },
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
  const otherFeatures = Object.entries(featuresMap).filter(([k]) => k !== activeKey);

  useEffect(() => {
    const targetRole = isDoctor ? "doctor" : "patient";
    if (localStorage.getItem("guestPortal") !== targetRole) {
      localStorage.setItem("guestPortal", targetRole);
      window.dispatchEvent(new Event("guestPortalChanged"));
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [isDoctor, activeKey]);

  const getTabIcon = (key) => {
    if (key === "appointments") return <BsCalendar2Check />;
    if (key === "notes") return <BsFileEarmarkMedical />;
    if (key === "ehr" || key === "profile") return <BsActivity />;
    return <BsClockHistory />;
  };

  return (
    <div className={tw("gfp-page")}>
      {/* ── 1. TOP BAR & HERO HEADER ── */}
      <section className={tw("gfp-hero")}>
        <div className={tw("gfp-container")}>
          <div className={tw("gfp-hero-copy")}>
            <span className={tw("doc-preview-eyebrow")}>{active.eyebrow}</span>
            <h1 className={tw("gfp-hero-title")}>{active.title}</h1>
            <p className={tw("gfp-hero-sub")}>{active.subtitle}</p>
            <div className={tw("gfp-pill-row")}>
              {active.pills.map((p, idx) => (
                <span key={idx} className={tw("gfp-highlight-pill")}>
                  <BsLightningChargeFill style={{ color: "#0284c7" }} />
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. MAIN PREVIEW CARD ── */}
      <section className={tw("gfp-section")}>
        <div className={tw("gfp-container")}>
          <div className={tw("doc-tour-card")} style={{ background: "#ffffff" }}>
            {isDoctor ? (
              <div className={tw("doc-tour-image-col")}>
                <img src={active.image} alt={active.title} className={tw("doc-tour-preview-img")} />
              </div>
            ) : (
              <div className={tw("doc-tour-image-col")} style={{ padding: "18px", background: "#f8fafc" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: "12px", marginBottom: "14px", borderBottom: "1px solid #e2e8f0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ width: "26px", height: "26px", borderRadius: "8px", background: "linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "800" }}>+</span>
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
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
                        <div>
                          <div style={{ fontWeight: "800", fontSize: "14px", color: "#0f172a" }}>Dr. Priyanshi</div>
                          <div style={{ fontSize: "12px", color: "#64748b" }}>Cardiology • J.J. Hospital, Mumbai</div>
                        </div>
                        <span style={{ fontSize: "11px", fontWeight: "700", background: "#dcfce7", color: "#15803d", padding: "3px 10px", borderRadius: "999px" }}>Confirmed</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginTop: "10px", paddingTop: "10px", borderTop: "1px solid #f1f5f9" }}>
                        <span style={{ fontSize: "12px", fontWeight: "700", color: "#0284c7", background: "#f0f9ff", padding: "4px 10px", borderRadius: "8px" }}>Tomorrow • 10:30 AM</span>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "11px", fontWeight: "700", color: "#334155", background: "#f1f5f9", padding: "4px 10px", borderRadius: "7px" }}>Reschedule</span>
                          <span style={{ fontSize: "11px", fontWeight: "700", color: "#dc2626", background: "#fef2f2", padding: "4px 10px", borderRadius: "7px" }}>Cancel</span>
                        </div>
                      </div>
                    </div>
                    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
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
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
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
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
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

            <div className={tw("doc-tour-info-col")}>
              <span className={tw("doc-preview-eyebrow")}>What You Get</span>
              <h2 className={tw("doc-tour-card-title")}>{active.tabLabel} Workspace</h2>
              <p className={tw("doc-tour-card-desc")}>{active.subtitle}</p>

              <ul className={tw("doc-preview-bullets")}>
                {active.bullets.map((item, idx) => (
                  <li key={idx}>
                    <BsCheckCircleFill className={tw("doc-preview-check")} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className={tw("doc-guest-cta-row")} style={{ marginTop: "22px", marginBottom: 0 }}>
                <button
                  type="button"
                  className={tw("doc-guest-btn-primary")}
                  onClick={() => navigate("/login")}
                >
                  {isDoctor ? "Sign In as Doctor to Access" : "Sign In as Patient to Access"}
                </button>
                <button
                  type="button"
                  className={tw("doc-guest-btn-secondary")}
                  onClick={() => navigate("/register", { state: { role: isDoctor ? "doctor" : "patient" } })}
                >
                  {isDoctor ? "Register Your Clinic" : "Create Patient Account"}
                </button>
              </div>
            </div>
          </div>

          {/* ── 3. HOW IT WORKS (CONNECTED TIMELINE WORKFLOW) ── */}
          <div className={tw("gfp-block")}>
            <div className={tw("gfp-block-header gfp-header-center")}>
              <span className={tw("doc-preview-eyebrow")}>Simple 3-Step Flow</span>
              <h2 className={tw("gfp-block-title")}>How It Works</h2>
              <p className={tw("gfp-block-sub")}>Get started in under a minute with a guided, zero-friction clinical workflow.</p>
            </div>
            <div className={tw("gfp-timeline-grid")}>
              {active.steps.map((st, idx) => (
                <div key={idx} className={tw("gfp-step-card")}>
                  <div className={tw("gfp-step-top")}>
                    <span className={tw("gfp-step-num")}>{idx + 1}</span>
                    <span className={tw("gfp-step-tag")}>Step 0{idx + 1}</span>
                  </div>
                  <h3 className={tw("gfp-card-title")}>{st.title}</h3>
                  <p className={tw("gfp-card-desc")}>{st.desc}</p>
                  <div className={tw("gfp-step-footer")}>
                    <span className={tw("gfp-step-dot")} />
                    <span>{idx === 0 ? "Quick Setup" : idx === 1 ? "Real-Time Processing" : "Instant Delivery"}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── 4. KEY CAPABILITIES (COLOR-CODED BENTO CARDS) ── */}
          <div className={tw("gfp-block")}>
            <div className={tw("gfp-block-header gfp-header-center")}>
              <span className={tw("doc-preview-eyebrow")}>Built for Clinical Trust</span>
              <h2 className={tw("gfp-block-title")}>Key Capabilities</h2>
              <p className={tw("gfp-block-sub")}>Designed for speed, accuracy, and complete patient privacy.</p>
            </div>
            <div className={tw("gfp-grid-3")}>
              {active.capabilities.map((cap, idx) => {
                const variants = [
                  { cls: "gfp-cap-blue", tag: "SMART WORKFLOW", Icon: BsLightningChargeFill, badge: "Real-Time" },
                  { cls: "gfp-cap-teal", tag: "PRIVACY & SAFETY", Icon: BsShieldLock, badge: "AES-256 Protected" },
                  { cls: "gfp-cap-indigo", tag: "SEAMLESS SYNC", Icon: BsCheckCircleFill, badge: "1-Click Ready" },
                ];
                const v = variants[idx % variants.length];
                const CapIcon = v.Icon;
                return (
                  <div key={idx} className={tw(`gfp-cap-card ${v.cls}`)}>
                    <div className={tw("gfp-cap-top")}>
                      <div className={tw("gfp-cap-icon")}>
                        <CapIcon />
                      </div>
                      <span className={tw("gfp-cap-tag")}>{v.tag}</span>
                    </div>
                    <h3 className={tw("gfp-card-title")}>{cap.title}</h3>
                    <p className={tw("gfp-card-desc")}>{cap.desc}</p>
                    <div className={tw("gfp-cap-footer")}>
                      <BsCheckCircleFill />
                      <span>{v.badge}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── 5. SECURITY TRUST BAR ── */}
          <div className={tw("gfp-security-bar")}>
            <div className={tw("gfp-security-icon")}>
              <BsShieldLock />
            </div>
            <div>
              <strong>Protected by AES-256 Encryption &amp; Role-Based JWT Security</strong>
              <p>
                Real patient records, appointments, and clinical notes are only accessible after signing in with a verified {isDoctor ? "Doctor" : "Patient"} account.
              </p>
            </div>
          </div>

          {/* ── 6. EXPLORE OTHER FEATURES + BOTTOM CTA ── */}
          <div className={tw("gfp-bottom-cta")}>
            <div>
              <h3 className={tw("gfp-bottom-title")}>Ready to use {active.tabLabel}?</h3>
              <p className={tw("gfp-bottom-sub")}>Sign in or explore the other tools in the {isDoctor ? "Doctor" : "Patient"} Portal.</p>
            </div>
            <div className={tw("gfp-bottom-actions")}>
              {otherFeatures.map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  className={tw("gfp-other-link")}
                  onClick={() => navigate(`/preview/${isDoctor ? "doctor" : "patient"}/${key}`)}
                >
                  {getTabIcon(key)}
                  <span>{item.tabLabel}</span>
                </button>
              ))}
              <button
                type="button"
                className={tw("doc-guest-btn-primary")}
                onClick={() => navigate("/login")}
              >
                Sign In Now
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
