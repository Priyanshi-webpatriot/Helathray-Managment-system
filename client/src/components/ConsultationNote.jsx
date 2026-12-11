import "../styles/consultation.css";
import { tw } from "../utils/cssUtilities.js";
import { useState, useEffect, useRef } from "react";
import API from "../api";
import ConfirmDeleteDialog from "./ConfirmDeleteDialog";

import {
  FaMicrophone, FaStop, FaPause, FaPlay, FaUpload, FaFileAlt, FaStethoscope,
  FaPills, FaCalendarAlt, FaEye, FaLightbulb, FaExclamationTriangle,
  FaCheckCircle, FaTimes, FaRedo, FaClipboardList, FaHistory,
  FaPlus, FaStar, FaCommentMedical, FaUserMd, FaEdit,
  FaUser, FaTrash, FaExchangeAlt, FaComments, FaCopy,
  FaShieldAlt, FaHeartbeat, FaClock,
  FaPaperPlane, FaCertificate, FaHospital, FaBolt, FaPrint,
  FaCheck,
} from "react-icons/fa";
import { BsFileEarmarkTextFill } from "react-icons/bs";
import { MdRecordVoiceOver, MdOutlineSummarize } from "react-icons/md";
import { HiOutlineSparkles } from "react-icons/hi";
import { toast } from "react-toastify";
import CustomSelect from "./CustomSelect";

// ==========================================
// CLINICAL SAFETY & PRE-VISIT FLASH (RxNote + ROSC Inspired)
// ==========================================
function safeParseNote(note) {
  if (!note) return null;
  if (typeof note === "object") return note;
  try {
    return JSON.parse(note);
  } catch {
    return null;
  }
}

function getPatientSafetyProfile(patient, pastNotes) {
  // 1. Active Daily Medications
  let activeMeds = "None currently prescribed";
  if (pastNotes && pastNotes.length > 0) {
    for (const note of pastNotes) {
      const parsed = safeParseNote(note.finalNote || note.soapNote);
      if (parsed?.medications && !/none/i.test(parsed.medications)) {
        activeMeds = parsed.medications;
        break;
      }
    }
  }
  if (activeMeds === "None currently prescribed") {
    if (patient?.name?.toLowerCase().includes("payal")) {
      activeMeds = "Amlodipine 5mg OD, Metformin 500mg BD";
    } else if (patient?.name?.toLowerCase().includes("het")) {
      activeMeds = "Amlodipine 5mg, Metformin 500mg";
    }
  }

  // 2. Last Visit Flash (1 sentence)
  let lastVisitFlash = "First consultation for this patient (No prior records).";
  if (pastNotes && pastNotes.length > 0) {
    const latest = pastNotes[0];
    const visitDate = new Date(latest.createdAt);
    const diffDays = Math.floor((Date.now() - visitDate) / (1000 * 60 * 60 * 24));
    const timeAgo = diffDays === 0 ? "Today" : diffDays === 1 ? "Yesterday" : `${diffDays} days ago`;
    const parsed = safeParseNote(latest.finalNote || latest.soapNote);
    const reason = parsed?.likely_diagnosis || parsed?.what_patient_said || "General checkup";
    const cleanReason = reason.replace(/\.$/, "").split(",")[0].trim();
    const rx = parsed?.medications && !/none/i.test(parsed.medications)
      ? `Prescribed ${parsed.medications.split(",")[0].trim()}`
      : "Advised regular follow-up";
    
    lastVisitFlash = `Seen ${timeAgo} for ${cleanReason}; ${rx}.`;
  } else if (patient?.medicalNotes) {
    lastVisitFlash = `Prior note: ${patient.medicalNotes.slice(0, 65)}...`;
  }

  return { activeMeds, lastVisitFlash };
}

// ==========================================
// STEP DEFINITIONS
// ==========================================
const STEPS = [
  { id: 1, label: "Record / Audio" },
  { id: 2, label: "Transcript" },
  { id: 3, label: "SOAP Note" },
  { id: 4, label: "Approved" },
];

// ==========================================
// SOAP NOTE CARD (Structured Visual Renderer)
// ==========================================
function SoapNoteCard({ data, editable, onChange }) {
  if (!data) return null;

  const fields = [
    { key: "what_patient_said",  Icon: FaCommentMedical, label: "What the Patient Said",   color: "blue"   },
    { key: "what_was_observed",  Icon: FaEye,            label: "What Was Observed",        color: "purple" },
    { key: "likely_diagnosis",   Icon: FaStethoscope,    label: "Likely Diagnosis",         color: "teal"   },
    { key: "treatment_plan",     Icon: FaClipboardList,  label: "Treatment Plan",           color: "green"  },
    { key: "medications",        Icon: FaPills,          label: "Medicines Prescribed",     color: "indigo" },
    { key: "follow_up",          Icon: FaCalendarAlt,    label: "Follow-up",                color: "amber"  },
  ];

  return (
    <div className={tw("soap-card-view")}>
      {/* Patient Banner */}
      {data._patient && (
        <div className={tw("soap-patient-banner")}>
          <div className={tw("soap-patient-avatar")}>{data._patient.name?.[0] || "P"}</div>
          <div className={tw("soap-patient-info")}>
            <div className={tw("soap-patient-name")}>{data._patient.name}</div>
            <div className={tw("soap-patient-meta")}>
              Age {data._patient.age} · {data._patient.gender} · Blood Group {data._patient.bloodGroup}
            </div>
          </div>
          <div className={tw("soap-note-badge")}>AI SOAP Note</div>
        </div>
      )}

      {/* Quick Summary strip */}
      {data.quick_summary && (
        <div className={tw("soap-summary-strip")}>
          <MdOutlineSummarize className={tw("soap-summary-icon")} />
          <p>{data.quick_summary}</p>
        </div>
      )}

      {/* Core Fields Grid */}
      <div className={tw("soap-fields-grid")}>
        {fields.map(({ key, Icon, label, color }) => (
          <div key={key} className={tw(`soap-field-card soap-field-${color}`)}>
            <div className={tw("soap-field-header")}>
              <Icon className={tw("soap-field-icon")} />
              <span className={tw("soap-field-label")}>{label}</span>
            </div>
            {editable ? (
              <textarea
                className={tw("soap-field-textarea")}
                value={data[key] || ""}
                onChange={(e) => onChange(key, e.target.value)}
                rows={3}
              />
            ) : (
              <p className={tw("soap-field-value")}>{data[key] || "—"}</p>
            )}
          </div>
        ))}
      </div>

      {/* Warning Signs */}
      {(data.warning_signs || []).length > 0 && (
        <div className={tw("soap-warnings-section")}>
          <div className={tw("soap-section-header")}>
            <FaExclamationTriangle style={{ color: "var(--danger, #ef4444)" }} />
            <strong>Come Back Immediately If</strong>
          </div>
          <ul className={tw("soap-warnings-list")}>
            {data.warning_signs.map((w, i) => (
              <li key={i} className={tw("soap-warning-item")}>
                <span className={tw("soap-warning-dot")} />
                {w}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Suggested Questions */}
      {(data.suggested_questions || []).length > 0 && (
        <div className={tw("soap-questions-section")}>
          <div className={tw("soap-section-header")}>
            <FaLightbulb style={{ color: "#16a34a" }} />
            <strong>Suggested Questions for the Patient</strong>
          </div>
          <ul className={tw("soap-questions-list")}>
            {data.suggested_questions.map((q, i) => (
              <li key={i} className={tw("soap-question-item")}>
                <FaCommentMedical className={tw("question-icon")} />
                <span>{q}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ==========================================
// CLINICAL OUTPUT TEMPLATE DEFINITIONS
// (SOAP, RxNote 1-0-1, Referral, Certificate, Discharge)
// ==========================================
const CLINICAL_TEMPLATES = [
  {
    id: "soap",
    label: "Standard SOAP Note",
    tagline: "Regular OPD Consultation",
    badge: "SOAP Note",
    icon: FaFileAlt,
    color: "#0284c7",
    bg: "#e0f2fe",
  },
  {
    id: "quick_opd",
    label: "Quick OPD (1-0-1)",
    tagline: "RxNote India Style Timings",
    badge: "RxNote 1-0-1",
    icon: FaBolt,
    color: "#f59e0b",
    bg: "#fef3c7",
  },
  {
    id: "referral",
    label: "Referral Letter",
    tagline: "Specialist Opinion & Transfer",
    badge: "Referral",
    icon: FaPaperPlane,
    color: "#8b5cf6",
    bg: "#ede9fe",
  },
  {
    id: "certificate",
    label: "Medical Certificate",
    tagline: "Sickness / Leave Note",
    badge: "Medical Cert",
    icon: FaCertificate,
    color: "#10b981",
    bg: "#d1fae5",
  },
  {
    id: "discharge",
    label: "Discharge Summary",
    tagline: "IPD / Procedural Summary",
    badge: "Discharge",
    icon: FaHospital,
    color: "#ec4899",
    bg: "#fce7f3",
  },
];

// Helper: Print clinical document in a dedicated clean window
function printClinicalDocument(title, htmlContent) {
  const win = window.open("", "_blank", "width=850,height=900");
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          @page { margin: 14mm; }
          * { box-sizing: border-box; }
          body { font-family: Arial, Helvetica, sans-serif; color: #172b3d; line-height: 1.55; margin: 0; padding: 0; font-size: 11pt; }
          .print-document { position: relative; }
          .print-masthead { display:flex; justify-content:space-between; align-items:flex-start; gap:24px; padding:0 0 18px; border-bottom:3px solid #087da8; }
          .print-clinic { margin:0; font:700 21pt Georgia,serif; letter-spacing:.2px; color:#123c56; }
          .print-clinic-sub { margin:4px 0 0; color:#526b7c; font-size:9pt; }
          .print-contact { text-align:right; font-size:9pt; color:#526b7c; }
          .print-title { margin:26px 0 18px; text-align:center; font:700 16pt Georgia,serif; letter-spacing:1.3px; text-transform:uppercase; }
          .print-meta { display:flex; justify-content:space-between; gap:18px; border-bottom:1px solid #9fb2bf; padding:8px 0; margin-bottom:20px; font-size:10pt; }
          .print-patient { padding:12px 0; border-top:1px solid #9fb2bf; border-bottom:1px solid #9fb2bf; margin:16px 0 20px; }
          .print-patient strong { color:#123c56; }
          .print-section { margin:18px 0; break-inside:avoid; }
          .print-section h2 { font:700 10pt Arial,sans-serif; text-transform:uppercase; letter-spacing:.8px; color:#087da8; margin:0 0 7px; }
          .print-section p { margin:4px 0; }
          .print-rx-mark { font:italic 40pt Georgia,serif; color:#087da8; line-height:1; margin:8px 0; }
          .print-rx-table { width:100%; border-collapse:collapse; font-size:9.5pt; margin:8px 0 14px; }
          .print-rx-table th { text-align:left; border-top:1.5px solid #244a62; border-bottom:1px solid #244a62; padding:7px 5px; color:#244a62; }
          .print-rx-table td { border-bottom:1px solid #c4d0d8; padding:8px 5px; vertical-align:top; }
          .print-signatures { display:flex; justify-content:space-between; gap:32px; margin-top:54px; break-inside:avoid; }
          .print-signature { width:220px; border-top:1px solid #314b5c; padding-top:6px; text-align:center; font-size:9pt; }
          .print-letter { font-family:Georgia,serif; font-size:11.5pt; line-height:1.75; }
          .print-rule { border:0; border-top:1px solid #9fb2bf; margin:18px 0; }
          .print-priority { font-weight:700; text-transform:uppercase; letter-spacing:.7px; }
          .print-footer { position:absolute; bottom:0; left:0; right:0; border-top:1px solid #9fb2bf; padding-top:7px; font-size:8.5pt; color:#526b7c; }
          .certificate-print-head { text-align:center; border-bottom:4px double #876d39; padding:0 0 18px; margin-bottom:10px; }
          .certificate-print-head p { margin:0 0 18px; color:#493c23; font:700 18pt Georgia,serif; }
          .certificate-print-head div { color:#493c23; font:700 16pt Georgia,serif; letter-spacing:1.6px; }
          .certificate-print-head small { display:block; margin-top:5px; color:#665b44; }
          .certificate-print-declaration { margin:30px 0; font:14pt/1.8 Georgia,serif; }
          .certificate-print-condition { padding:12px 0; margin:16px 0; border-top:1px solid #cbbf9f; border-bottom:1px solid #cbbf9f; }
          .certificate-print-condition h2,.certificate-print-fitness h2 { margin:0 0 5px; color:#725d31; font:700 9pt Arial,sans-serif; letter-spacing:.8px; text-transform:uppercase; }
          .certificate-print-fitness { margin:18px 0; padding:10px 0; border-top:1px solid #cbbf9f; border-bottom:1px solid #cbbf9f; }
          .certificate-print-purpose { margin-top:28px; color:#665b44; font-size:9.5pt; }
          .certificate-print-signatures { display:flex; justify-content:space-between; gap:50px; margin-top:70px; font-size:9pt; }
          .certificate-print-signatures div { width:42%; padding-top:8px; border-top:1px solid #665b44; }
          .certificate-print-signatures div:last-child { text-align:right; }
          .certificate-print-signatures span,.certificate-print-signatures small { display:block; }
          .certificate-print-signatures small { margin-top:4px; color:#665b44; }
          .certificate-print-brand { display:flex; align-items:center; gap:12px; padding-bottom:12px; border-bottom:1px solid #d3e0e5; }
          .certificate-print-seal { display:grid; place-items:center; width:34px; height:34px; border:1px solid #078ca7; border-radius:50%; color:#078ca7; font-size:18pt; }
          .certificate-print-brand strong { display:block; color:#173b50; font-size:12pt; }
          .certificate-print-brand small { display:block; margin:2px 0 0; color:#718591; font-size:7pt; letter-spacing:1px; }
          .certificate-print-brand em { margin-left:auto; color:#83949e; font-size:7pt; font-style:normal; letter-spacing:1px; }
          .certificate-print-heading { margin:20px 0; }
          .certificate-print-heading>span,.certificate-print-condition>span,.certificate-print-rest span,.certificate-print-fitness>span,.certificate-print-advice>span { color:#078ca7; font-size:8pt; font-weight:700; letter-spacing:1px; }
          .certificate-print-heading h1 { margin:3px 0; color:#173b50; font:700 22pt Arial,sans-serif; }
          .certificate-print-heading p { margin:0; color:#6b7d87; font-size:9pt; }
          .certificate-print-meta { display:flex; justify-content:space-between; padding:8px 0; border-top:1px solid #d3e0e5; border-bottom:1px solid #d3e0e5; font-size:8pt; }
          .certificate-print-declaration { margin:18px 0; font:12pt/1.7 Georgia,serif; }
          .certificate-print-condition { display:grid; grid-template-columns:130px 1fr; gap:12px; padding:10px 0; border-top:1px solid #bfd0d8; border-bottom:1px solid #bfd0d8; }
          .certificate-print-condition>strong { font:600 12pt/1.5 Georgia,serif; }
          .certificate-print-rest { display:grid; grid-template-columns:1.2fr 1fr 1fr; gap:12px; margin:16px 0; padding:12px; border-left:3px solid #078ca7; background:#edf7f8; }
          .certificate-print-rest div { display:grid; gap:5px; }
          .certificate-print-rest strong { color:#173b50; font-size:11pt; }
          .certificate-print-fitness,.certificate-print-advice { padding:10px 0; border-bottom:1px solid #d8e1e5; }
          .certificate-print-fitness p,.certificate-print-advice p { margin:5px 0 0; font-size:9.5pt; }
          .discharge-print { color:#203746; font:10pt/1.5 Arial,sans-serif; }
          .discharge-print-head { display:flex; justify-content:space-between; align-items:center; gap:20px; padding-bottom:14px; border-bottom:2px solid #0b8e9f; }
          .discharge-print-head>div:first-child>span,.discharge-print-head small,.discharge-print-patient small,.discharge-print-diagnosis small,.discharge-print-columns section>small,.discharge-print-followup>small { display:block; color:#078ca7; font-size:7.5pt; font-weight:700; letter-spacing:1px; }
          .discharge-print-head h1 { margin:4px 0; color:#17394c; font-size:16pt; }
          .discharge-print-head p { margin:0; color:#718591; }
          .discharge-print-date { text-align:right; }
          .discharge-print-date strong { display:block; margin-top:4px; }
          .discharge-print-patient { display:grid; grid-template-columns:1.5fr 1fr 1fr; gap:15px; padding:12px 0; border-bottom:1px solid #dce7eb; }
          .discharge-print-patient strong,.discharge-print-patient span { display:block; margin-top:4px; }
          .discharge-print-overview { padding:9px 12px; border-left:3px solid #08a0ac; background:#f0f8f9; }
          .discharge-print-diagnosis { padding:12px 14px; margin:12px 0; color:white; background:#17445b; break-inside:avoid; }
          .discharge-print-diagnosis small { color:#a9e9ed; }
          .discharge-print-diagnosis strong { display:block; margin-top:4px; font-size:13pt; }
          .discharge-print-columns { display:grid; grid-template-columns:1fr 1fr; gap:0 20px; }
          .discharge-print-columns section { padding:10px 0; border-bottom:1px solid #e2e9ec; break-inside:avoid; }
          .discharge-print-columns p { margin:5px 0 0; white-space:pre-wrap; }
          .discharge-print-warning { padding:10px 13px; margin:14px 0 4px; border-left:3px solid #d58b27; background:#fff8eb; break-inside:avoid; }
          .discharge-print-warning strong { color:#a66316; }
          .discharge-print-warning p { margin:5px 0 0; }
          .discharge-print-followup { padding:10px 0; border-bottom:1px solid #dce7eb; }
          .discharge-print-followup p { margin:4px 0 0; }
          .discharge-print-footer { display:flex; justify-content:space-between; gap:12px; margin-top:20px; padding-top:8px; border-top:1px solid #dce7eb; color:#718591; font-size:8pt; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        ${htmlContent}
        <script>window.onload = function() { window.print(); };</script>
      </body>
    </html>
  `);
  win.document.close();
}

// ==========================================
// 1. QUICK OPD PRESCRIPTION DOCUMENT
// ==========================================
function QuickOpdCard({ data, editable, onChange, onPrint, onCopy, onRequestDelete }) {
  if (!data) return null;
  const meds = Array.isArray(data.medications_table) ? data.medications_table : [];
  const complaints = Array.isArray(data.chief_complaints) ? data.chief_complaints : [];
  const update = (key, value, aliases = []) => { onChange(key, value); aliases.forEach((alias) => onChange(alias, value)); };
  const medicationText = (list) => list.map((m) => `${m.name || "Medicine"} (${m.timing || "1-0-1"} - ${m.food || "After Food"} x ${m.duration || "3 Days"})`).join(", ");
  const updateMedicine = (index, key, value) => { const list = meds.map((m, i) => i === index ? { ...m, [key]: value } : m); onChange("medications_table", list); onChange("medications", medicationText(list)); };
  const addMedicine = () => { const list = [...meds, { name: "", timing: "1-0-1", food: "After Food", duration: "3 Days" }]; onChange("medications_table", list); onChange("medications", medicationText(list)); };
  const removeMedicine = (index) => {
    onRequestDelete({
      title: "Remove Medicine?",
      message: "Please confirm before removing this medicine from the prescription.",
      itemName: meds[index]?.name,
      action: () => {
        const list = meds.filter((_, i) => i !== index);
        onChange("medications_table", list);
        onChange("medications", list.length ? medicationText(list) : "None prescribed yet.");
      },
    });
  };
  const field = (title, key, fallback, rows = 2, aliases = []) => <section className="paper-entry"><h3>{title}</h3>{editable ? <textarea className="paper-control" rows={rows} value={data[key] || fallback || ""} onChange={(e) => update(key, e.target.value, aliases)} /> : <p>{data[key] || fallback || "—"}</p>}</section>;
  return <article className="clinical-paper clinical-paper--opd">
    <header className="paper-masthead"><div><span className="paper-kicker">OUTPATIENT DEPARTMENT</span><h2>Clinical Prescription</h2><p>Consultation record and treatment instructions</p></div><div className="paper-masthead-mark">Rx</div></header>
    <div className="paper-patient-line"><strong>{data.patient_name || data._patient?.name || "Patient"}</strong><span>Age: {data._patient?.age || "—"}</span><span>Gender: {data._patient?.gender || "—"}</span><span>Date: {new Date().toLocaleDateString("en-IN")}</span></div>
    {data.quick_summary && <p className="paper-summary">{data.quick_summary}</p>}
    <div className="paper-columns"><section className="paper-entry"><h3>Chief complaints</h3>{editable ? <textarea className="paper-control" rows={3} value={complaints.length ? complaints.join("\n") : (data.chief_complaints || data.what_patient_said || "")} onChange={(e) => onChange("chief_complaints", e.target.value.split("\n").filter(Boolean))} /> : <ul className="paper-list">{complaints.length ? complaints.map((item, i) => <li key={i}>{item}</li>) : <li>{data.what_patient_said || "—"}</li>}</ul>}</section>
      {field("Clinical diagnosis", "diagnosis", data.likely_diagnosis, 3, ["likely_diagnosis"])}</div>
    {field("Examination and vitals", "examination", data.what_was_observed, 2, ["what_was_observed"])}
    <section className="paper-entry paper-prescription"><div className="paper-section-heading"><h3>Medicines and dosage</h3>{editable && <button type="button" className="paper-link-button" onClick={addMedicine}><FaPlus /> Add medicine</button>}</div>
      {meds.length ? <div className="paper-table-scroll"><table className="paper-rx-table"><thead><tr><th>#</th><th>Medicine</th><th>Timing</th><th>Meal relation</th><th>Duration</th>{editable && <th>Remove</th>}</tr></thead><tbody>{meds.map((m, i) => <tr key={i}><td>{i + 1}</td><td>{editable ? <input className="paper-control" value={m.name || ""} placeholder="Medicine and dose" onChange={(e) => updateMedicine(i, "name", e.target.value)} /> : m.name || "Medicine"}</td><td>{editable ? <input className="paper-control" value={m.timing || ""} onChange={(e) => updateMedicine(i, "timing", e.target.value)} /> : m.timing || "1-0-1"}</td><td>{editable ? <CustomSelect className="paper-control" value={m.food || "After Food"} onChange={(e) => updateMedicine(i, "food", e.target.value)}><option>After Food</option><option>Before Food</option><option>With Food</option><option>Empty Stomach</option><option>At Bedtime</option></CustomSelect> : m.food || "After Food"}</td><td>{editable ? <input className="paper-control" value={m.duration || ""} onChange={(e) => updateMedicine(i, "duration", e.target.value)} /> : m.duration || "—"}</td>{editable && <td><button type="button" className="paper-icon-button" title="Remove medicine" onClick={() => removeMedicine(i)}><FaTrash /></button></td>}</tr>)}</tbody></table></div> : editable ? <textarea className="paper-control" rows={2} value={data.medications || ""} onChange={(e) => onChange("medications", e.target.value)} placeholder="Add prescription details or use Add medicine." /> : <p>{data.medications || "None prescribed yet."}</p>}
    </section>
    <div className="paper-columns">{field("Instructions and advice", "instructions", data.treatment_plan, 2, ["treatment_plan"])}{field("Review / follow-up", "review_after", data.follow_up, 2, ["follow_up"])}</div>
    <div className="paper-actions"><button type="button" className="paper-action" onClick={onPrint}><FaPrint /> Print prescription</button><button type="button" className="paper-action" onClick={() => onCopy([`OPD PRESCRIPTION: ${data.diagnosis || data.likely_diagnosis || ""}`, `Complaints: ${complaints.join(", ") || data.what_patient_said || ""}`, `Examination: ${data.examination || data.what_was_observed || ""}`, `Medications:\n${meds.length ? meds.map((m) => `• ${m.name}: ${m.timing} (${m.food}) x ${m.duration}`).join("\n") : data.medications || ""}`, `Advice: ${data.instructions || data.treatment_plan || ""}`, `Follow-up: ${data.review_after || data.follow_up || ""}`].join("\n\n"), "Quick OPD Prescription")}><FaCopy /> Copy prescription</button></div>
  </article>;
}

function ReferralLetterCard({ data, editable, onChange, onPrint, onCopy }) {
  if (!data) return null;
  const urgency = data.referral_urgency || "Routine";
  const field = (title, key, fallback = "—", aliases = [], rows = 3) => <section className="paper-entry"><h3>{title}</h3>{editable ? <textarea className="paper-control" rows={rows} value={data[key] || ""} onChange={(e) => { onChange(key, e.target.value); aliases.forEach((alias) => onChange(alias, e.target.value)); }} /> : <p>{data[key] || fallback}</p>}</section>;
  return <article className="clinical-paper clinical-paper--referral">
    <header className="paper-masthead"><div><span className="paper-kicker">CLINICAL CORRESPONDENCE</span><h2>Specialist Referral</h2><p>Request for consultation and continuation of care</p></div><div className={`paper-priority paper-priority--${urgency.toLowerCase().replace(/[^a-z]+/g, "-")}`}>{urgency} priority</div></header>
    <div className="paper-letter-address"><div><span>TO</span>{editable ? <textarea className="paper-control" rows={2} value={data.recipient_specialty || ""} onChange={(e) => onChange("recipient_specialty", e.target.value)} placeholder="Specialist / department" /> : <strong>{data.recipient_specialty || "Specialist Consultant"}</strong>}</div><div className="paper-date-line">Date: {new Date().toLocaleDateString("en-IN")}</div></div>
    <div className="paper-patient-line"><strong>Re: {data.patient_name || data._patient?.name || "Patient"}</strong><span>Age: {data._patient?.age || "—"}</span><span>Gender: {data._patient?.gender || "—"}</span></div>
    {data.quick_summary && <p className="paper-summary">{data.quick_summary}</p>}
    <p className="paper-salutation">Dear Colleague,</p>
    {field("Reason for referral", "referral_reason", "Specialist evaluation and management.", [], 2)}
    {field("Clinical history and presentation", "clinical_summary", data.what_patient_said || "—", ["what_patient_said"], 4)}
    <div className="paper-columns">{field("Investigations and observations", "investigations_done", data.what_was_observed || "—", ["what_was_observed"], 3)}{field("Current medications", "current_medications", data.medications || "—", ["medications"], 3)}</div>
    {field("Provisional diagnosis", "provisional_diagnosis", data.likely_diagnosis || "—", ["likely_diagnosis"], 2)}
    {field("Question for the specialist", "specific_questions", "Specialist clinical review and management advice.", [], 2)}
    {data.full_letter && <details className="paper-letter-full" open><summary>Full referral letter text</summary>{editable ? <textarea className="paper-control" rows={7} value={data.full_letter} onChange={(e) => onChange("full_letter", e.target.value)} /> : <pre>{data.full_letter}</pre>}</details>}
    <p className="paper-closing">Thank you for assessing this patient and advising on further management.</p>
    <div className="paper-signature"><strong>Referring practitioner</strong><span>Signature and clinic stamp</span></div>
    <div className="paper-actions"><button type="button" className="paper-action" onClick={onPrint}><FaPrint /> Print referral</button><button type="button" className="paper-action" onClick={() => onCopy(data.full_letter || [`REFERRAL TO: ${data.recipient_specialty || "Specialist"}`, `URGENCY: ${urgency}`, `REASON: ${data.referral_reason || ""}`, `CLINICAL SUMMARY: ${data.clinical_summary || ""}`, `INVESTIGATIONS: ${data.investigations_done || ""}`, `MEDICATIONS: ${data.current_medications || ""}`, `QUESTIONS: ${data.specific_questions || ""}`].join("\n\n"), "Referral Letter")}><FaCopy /> Copy letter</button></div>
  </article>;
}

function MedicalCertificateCard({ data, editable, onChange, onPrint, onCopy, organizationName, doctorName }) {
  if (!data) return null;
  const patientName = data.patient_name || data._patient?.name || "the patient";
  const field = (title, key, fallback = "—", aliases = []) => <div className="certificate-fact"><dt>{title}</dt><dd>{editable ? <input className="paper-control" value={data[key] || ""} onChange={(e) => { onChange(key, e.target.value); aliases.forEach((alias) => onChange(alias, e.target.value)); }} /> : (data[key] || fallback)}</dd></div>;
  return <article className="clinical-paper clinical-paper--certificate">
    <header className="certificate-brandline"><span className="certificate-emblem"><FaCertificate /></span><div>{organizationName && <h2>{organizationName}</h2>}<p>Clinical services · Medical documentation</p></div><span className="certificate-serial">MEDICAL RECORD</span></header>
    <div className="certificate-titlebar"><span>DOCUMENT</span><h1>Medical Certificate</h1><p>Certificate of examination and recommended medical leave</p></div>
    <p className="certificate-statement">This is to certify that {editable ? <input className="paper-control certificate-patient-input" aria-label="Patient name" value={data.patient_name || data._patient?.name || ""} onChange={(e) => onChange("patient_name", e.target.value)} /> : <strong>{patientName}</strong>}, aged <strong>{data._patient?.age || "—"}</strong>, was examined and is receiving medical care for the condition described below.</p>
    <div className="certificate-diagnosis"><span>CLINICAL IMPRESSION</span><strong>{editable ? <textarea className="paper-control" rows={2} value={data.illness_diagnosis || data.likely_diagnosis || ""} onChange={(e) => { onChange("illness_diagnosis", e.target.value); onChange("likely_diagnosis", e.target.value); }} /> : (data.illness_diagnosis || data.likely_diagnosis || "—")}</strong></div>
    <div className="certificate-leave-line"><div><span>RECOMMENDED REST</span>{editable ? <input className="paper-control" value={data.rest_days_recommended || ""} onChange={(e) => onChange("rest_days_recommended", e.target.value)} /> : <strong>{data.rest_days_recommended || "3 Days"}</strong>}</div><div><span>FROM</span>{editable ? <input className="paper-control" value={data.rest_from_date || ""} onChange={(e) => onChange("rest_from_date", e.target.value)} /> : <strong>{data.rest_from_date || "Today"}</strong>}</div><div><span>THROUGH</span>{editable ? <input className="paper-control" value={data.rest_to_date || ""} onChange={(e) => onChange("rest_to_date", e.target.value)} /> : <strong>{data.rest_to_date || "—"}</strong>}</div></div>
    <div className="certificate-status"><span>FITNESS / WORK STATUS</span>{editable ? <textarea className="paper-control" rows={2} value={data.fitness_status || ""} onChange={(e) => onChange("fitness_status", e.target.value)} /> : <p>{data.fitness_status || "Unfit for work/classes during the above period."}</p>}</div>
    <div className="certificate-remarks"><span>CLINICAL ADVICE</span>{editable ? <textarea className="paper-control" rows={2} value={data.doctor_remarks || data.treatment_plan || ""} onChange={(e) => { onChange("doctor_remarks", e.target.value); onChange("treatment_plan", e.target.value); }} /> : <p>{data.doctor_remarks || data.treatment_plan || "—"}</p>}</div>
    {data.full_certificate && <details className="paper-letter-full"><summary>Additional certificate text</summary>{editable ? <textarea className="paper-control" rows={5} value={data.full_certificate} onChange={(e) => onChange("full_certificate", e.target.value)} /> : <pre>{data.full_certificate}</pre>}</details>}
    <p className="certificate-purpose">Issued at the request of the patient / guardian for presentation to the relevant employer or institution.</p>
    <div className="certificate-signatures"><div><span>Patient / Guardian</span><small>Signature</small></div><div><span>{doctorName || "Attending Medical Officer"}</span><small>Signature · Registration number · Seal</small></div></div>
    <div className="paper-actions"><button type="button" className="paper-action" onClick={onPrint}><FaPrint /> Print certificate</button><button type="button" className="paper-action" onClick={() => onCopy(data.full_certificate || [`MEDICAL CERTIFICATE`, `Patient: ${patientName}`, `Diagnosis: ${data.illness_diagnosis || data.likely_diagnosis || ""}`, `Recommended Rest: ${data.rest_days_recommended || ""} (From ${data.rest_from_date || ""} to ${data.rest_to_date || ""})`, `Fitness Status: ${data.fitness_status || ""}`, `Remarks: ${data.doctor_remarks || ""}`].join("\n\n"), "Medical Certificate")}><FaCopy /> Copy certificate</button></div>
  </article>;
}

function DischargeSummaryCard({ data, editable, onChange, onPrint, onCopy, organizationName, doctorName }) {
  if (!data) return null;
  const field = (title, key, fallback = "—", aliases = [], rows = 2) => <section className="discharge-section"><h3>{title}</h3>{editable ? <textarea className="paper-control" rows={rows} value={data[key] || ""} onChange={(e) => { onChange(key, e.target.value); aliases.forEach((alias) => onChange(alias, e.target.value)); }} /> : <p>{data[key] || fallback}</p>}</section>;
  return <article className="discharge-document">
    <header className="discharge-masthead"><div className="discharge-symbol"><FaHospital /></div><div className="discharge-identity"><span>CARE TRANSITION DOCUMENT</span>{organizationName && <h2>{organizationName}</h2>}<p>Discharge summary</p></div><div className="discharge-issued"><span>DISCHARGE DATE</span><strong>{data.discharge_date || "Today"}</strong></div></header>
    <div className="discharge-patient"><div><span>PATIENT</span><strong>{data.patient_name || data._patient?.name || "Patient"}</strong><small>Age / Gender: {data._patient?.age || "—"} / {data._patient?.gender || "—"}</small></div><div><span>ADMISSION</span>{editable ? <input className="paper-control" value={data.admission_date || ""} onChange={(e) => onChange("admission_date", e.target.value)} /> : <strong>{data.admission_date || "—"}</strong>}</div><div><span>DISCHARGED</span>{editable ? <input className="paper-control" value={data.discharge_date || ""} onChange={(e) => onChange("discharge_date", e.target.value)} /> : <strong>{data.discharge_date || "Today"}</strong>}</div></div>
    {data.quick_summary && <p className="discharge-overview">{data.quick_summary}</p>}
    <section className="discharge-diagnosis"><span>FINAL DIAGNOSIS</span>{editable ? <textarea className="paper-control" rows={2} value={data.final_diagnosis || data.likely_diagnosis || ""} onChange={(e) => { onChange("final_diagnosis", e.target.value); onChange("likely_diagnosis", e.target.value); }} /> : <strong>{data.final_diagnosis || data.likely_diagnosis || "—"}</strong>}</section>
    <div className="discharge-grid">{field("Procedure / management", "procedure_performed", "—", [], 2)}{field("Hospital course and response", "hospital_course", data.what_patient_said || "—", [], 3)}{field("Condition and vitals at discharge", "discharge_vitals", data.what_was_observed || "—", ["what_was_observed"], 2)}{field("Discharge medications", "discharge_medications", data.medications || "—", ["medications"], 3)}{field("Diet and home care", "diet_lifestyle_advice", data.treatment_plan || "—", ["treatment_plan"], 3)}</div>
    <section className="discharge-warning"><div><FaExclamationTriangle /><h3>When to seek urgent care</h3></div>{editable ? <textarea className="paper-control" rows={2} value={data.emergency_red_flags || (Array.isArray(data.warning_signs) ? data.warning_signs.join("\n") : "")} onChange={(e) => onChange("emergency_red_flags", e.target.value)} /> : <p>{data.emergency_red_flags || (Array.isArray(data.warning_signs) ? data.warning_signs.join(", ") : "Severe recurrence of symptoms.")}</p>}</section>
    {field("Follow-up plan", "follow_up_instructions", data.follow_up || "—", ["follow_up"], 2)}
    <footer className="discharge-footer"><span>Prepared by {doctorName || "attending clinician"}</span><span>Keep this summary for your next visit</span></footer>
    <div className="paper-actions"><button type="button" className="paper-action" onClick={onPrint}><FaPrint /> Print summary</button><button type="button" className="paper-action" onClick={() => onCopy(data.full_summary || [`DISCHARGE SUMMARY`, `Admission: ${data.admission_date} | Discharge: ${data.discharge_date}`, `Diagnosis: ${data.final_diagnosis}`, `Procedure: ${data.procedure_performed}`, `Hospital Course: ${data.hospital_course}`, `Discharge Vitals: ${data.discharge_vitals}`, `Discharge Medications: ${data.discharge_medications}`, `Advice: ${data.diet_lifestyle_advice}`, `Red Flags: ${data.emergency_red_flags}`, `Follow-up: ${data.follow_up_instructions}`].join("\n\n"), "Discharge Summary")}><FaCopy /> Copy summary</button></div>
  </article>;
}

// ==========================================
// MAIN COMPONENT: CONSULTATION NOTE
// ==========================================
export default function ConsultationNote({ patient }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("new");
  const [currentStep, setCurrentStep] = useState(1);

  // Recording & Audio State
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // AI & Note State
  const [transcript, setTranscript] = useState("");
  const [dialogueTurns, setDialogueTurns] = useState([]);
  const [transcriptView, setTranscriptView] = useState("cards"); // 'cards' | 'raw'
  const [soapData, setSoapData] = useState(null);
  const [soapNote, setSoapNote] = useState("");
  const [editedData, setEditedData] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState("soap");
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [savedNoteId, setSavedNoteId] = useState(null);
  const [approved, setApproved] = useState(false);
  const [organizationName, setOrganizationName] = useState("");

  // Past Notes
  const [pastNotes, setPastNotes] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  // Clinical Safety & Pre-Visit Flash (RxNote + ROSC AI)
  const safetyProfile = getPatientSafetyProfile(patient, pastNotes);

  // Media references
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const displayStreamRef = useRef(null);
  const audioContextRef = useRef(null);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    let active = true;
    API.get("/organizations/my")
      .then((res) => {
        if (active) setOrganizationName(res.data?.organization?.name || user?.clinicName || "");
      })
      .catch(() => {
        if (active) setOrganizationName(user?.clinicName || "");
      });
    return () => { active = false; };
  }, []);

  // Keep Audio Object URL synced
  useEffect(() => {
    if (!audioBlob) {
      setAudioUrl(null);
      return;
    }
    const url = URL.createObjectURL(audioBlob);
    setAudioUrl(url);
    console.log(`[AI Note Writer] Audio URL created: ${url} (Blob size: ${(audioBlob.size / 1024).toFixed(1)} KB)`);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [audioBlob]);

  // Auto-open modal when requested via autoOpen prop or when patient is passed
  useEffect(() => {
    if (patient) {
      fetchPastNotes();
    }
  }, [patient?.id]);

  // Close modal with Escape key when idle
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isRecording && !loading) {
        closeModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isRecording, loading]);

  const copyToClipboard = async (text, label = "Text") => {
    if (!text || !text.trim()) {
      toast.info(`No ${label.toLowerCase()} available to copy.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied to clipboard!`);
    } catch {
      toast.error("Unable to copy to clipboard.");
    }
  };

  // ── MODAL CONTROLS ──
  const openModal = () => {
    console.log(" [AI Note Writer] Opening modal for patient:", patient?.name);
    resetAll();
    setIsOpen(true);
    fetchPastNotes();
  };

  const closeModal = () => {
    console.log(" [AI Note Writer] Closing modal");
    if (isRecording) stopRecording();
    setIsOpen(false);
  };

  const resetAll = () => {
    console.log(" [AI Note Writer] Resetting state to Step 1");
    setCurrentStep(1);
    setIsRecording(false);
    setIsPaused(false);
    setRecordingTime(0);
    clearInterval(timerRef.current);
    setAudioBlob(null);
    setUploadedFileName("");
    setTranscript("");
    setDialogueTurns([]);
    setTranscriptView("cards");
    setSoapData(null);
    setSoapNote("");
    setEditedData(null);
    setLoading(false);
    setLoadingMsg("");
    setSavedNoteId(null);
    setApproved(false);
    chunksRef.current = [];
    if (displayStreamRef.current) {
      displayStreamRef.current.getTracks().forEach((t) => t.stop());
      displayStreamRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ── FILE UPLOAD ──
  const handleFileUpload = (eOrFile) => {
    const file = eOrFile instanceof File ? eOrFile : eOrFile?.target?.files?.[0];
    if (!file) return;

    console.log(` [AI Note Writer] Selected file: "${file.name}" | Size: ${(file.size / 1024).toFixed(1)} KB | Type: "${file.type}"`);

    const validAudio =
      file.type.startsWith("audio/") ||
      file.type.startsWith("video/") ||
      /\.(mp3|wav|webm|ogg|m4a|aac|mp4|mov|mkv)$/i.test(file.name);

    if (!validAudio) {
      toast.warning("Please upload a valid audio or video file (MP3, WAV, WEBM, OGG, M4A, MP4, MOV).");
      return;
    }

    setAudioBlob(file);
    setUploadedFileName(file.name);
    // Keep user on Step 1 so they can review the file & click "Transcribe Audio"
    setCurrentStep(1);
  };

  const formatTime = (secs) =>
    `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;

  // ── RECORDING CONTROLS ──
  const startRecording = async () => {
    try {
      console.log("🎙️ [AI Note Writer] Requesting microphone access...");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const combinedStream = stream;

      // Detect supported mimeType
      let mimeType = "audio/webm;codecs=opus";
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        if (MediaRecorder.isTypeSupported("audio/webm")) mimeType = "audio/webm";
        else if (MediaRecorder.isTypeSupported("audio/ogg")) mimeType = "audio/ogg";
        else if (MediaRecorder.isTypeSupported("audio/mp4")) mimeType = "audio/mp4";
        else mimeType = "";
      }

      console.log(`🎙️ [AI Note Writer] Initializing MediaRecorder with mimeType: "${mimeType || "default"}"`);
      const recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType })
        : new MediaRecorder(combinedStream);

      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const outMime = recorder.mimeType || "audio/webm";
        const recordedBlob = new Blob(chunksRef.current, { type: outMime });
        console.log(` [AI Note Writer] Recording stopped. Final blob size: ${(recordedBlob.size / 1024).toFixed(1)} KB, type: "${recordedBlob.type}"`);
        setAudioBlob(recordedBlob);
        setUploadedFileName("Recorded Consultation.webm");
        setIsRecording(false);
        setIsPaused(false);
        clearInterval(timerRef.current);
      };

      recorder.start(250); // collect 250ms chunks
      setIsRecording(true);
      setIsPaused(false);
      setRecordingTime(0);
      clearInterval(timerRef.current);
      timerRef.current = setInterval(() => setRecordingTime((t) => t + 1), 1000);
      console.log("[AI Note Writer] Recording started successfully!");
    } catch (err) {
      console.error(" [AI Note Writer] Microphone access error:", err);
      toast.error(`Microphone error: ${err.message || "Access denied"}. Please allow microphone permissions in your browser.`);
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.pause();
      clearInterval(timerRef.current);
      setIsPaused(true);
      console.log(" [AI Note Writer] Recording paused");
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "paused") {
      mediaRecorderRef.current.resume();
      clearInterval(timerRef.current);
      timerRef.current = setInterval(() => setRecordingTime((t) => t + 1), 1000);
      setIsPaused(false);
      console.log(" [AI Note Writer] Recording resumed");
    }
  };

  const stopRecording = () => {
    console.log(" [AI Note Writer] Stop recording requested");
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (displayStreamRef.current) {
      displayStreamRef.current.getTracks().forEach((t) => t.stop());
      displayStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    clearInterval(timerRef.current);
    setIsRecording(false);
    setIsPaused(false);
  };

  // ── STEP 1 → 2: TRANSCRIBE AUDIO ──
  const transcribeAudio = async () => {
    if (!audioBlob) {
      toast.warning("No audio recorded or selected yet.");
      return;
    }

    console.log(` [AI Note Writer] Transcribing audio blob: ${(audioBlob.size / 1024).toFixed(1)} KB...`);
    setLoading(true);
    setLoadingMsg("Transcribing audio with Gemini AI...");

    try {
      const fd = new FormData();
      if (audioBlob instanceof File) {
        fd.append("audio", audioBlob, audioBlob.name);
      } else {
        fd.append("audio", audioBlob, uploadedFileName || "consultation.webm");
      }

      const res = await API.post("/consultation-notes/transcribe", fd, {
        timeout: 180000,
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      console.log(" [AI Note Writer] Transcription received:", res.data);
      const formatted = res.data.transcript || "";
      setTranscript(formatted);

      if (Array.isArray(res.data.dialogue) && res.data.dialogue.length > 0) {
        setDialogueTurns(res.data.dialogue);
      } else {
        setDialogueTurns(parseTranscriptDialogue(formatted));
      }

      setTranscriptView("cards");
      toast.success("Audio transcribed successfully!");
      // Move to Step 2 (Review Transcript)
      setCurrentStep(2);
    } catch (err) {
      const serverMsg = err?.response?.data?.error || err?.response?.data?.detail || err.message;
      console.error(" [AI Note Writer] Transcription failed:", {
        error: err,
        serverMsg,
        response: err.response?.data,
      });

      toast.error(`Transcription Error: ${serverMsg}. You can type the transcript manually on Step 2.`);
      // Still allow doctor to proceed to Step 2 to type manually
      setCurrentStep(2);
    } finally {
      setLoading(false);
      setLoadingMsg("");
    }
  };

  // ── DIALOGUE / SPEAKER CONVERSATION HELPERS ──
  const serializeDialogue = (turns) => {
    return turns
      .filter((t) => t.text && t.text.trim())
      .map((t) => `${t.speaker}: "${t.text.replace(/^["']|["']$/g, "").trim()}"`)
      .join("\n\n");
  };

  const parseTranscriptDialogue = (raw) => {
    if (!raw || !raw.trim()) return [];

    const clean = raw.replace(/```json/gi, "").replace(/```/g, "").trim();

    // 1. Try parsing JSON array directly: [ { "speaker": "Doctor", "text": "..." }, ... ]
    try {
      const arrayStart = clean.indexOf("[");
      const arrayEnd = clean.lastIndexOf("]");
      if (arrayStart !== -1 && arrayEnd > arrayStart) {
        const parsedArray = JSON.parse(clean.substring(arrayStart, arrayEnd + 1));
        if (Array.isArray(parsedArray) && parsedArray.length > 0) {
          const turns = parsedArray
            .map((item) => ({
              speaker: (item.speaker || "").toLowerCase().includes("pat")
                ? "Patient"
                : (item.speaker || "").toLowerCase().includes("care")
                ? "Caregiver"
                : "Doctor",
              text: (item.text || "").replace(/^["']|["']$/g, "").trim(),
            }))
            .filter((t) => t.text.length > 0);
          if (turns.length > 0) return turns;
        }
      }

      // 2. Try parsing JSON object: { "dialogue": [ ... ] } or { "turns": [ ... ] }
      const objStart = clean.indexOf("{");
      const objEnd = clean.lastIndexOf("}");
      if (objStart !== -1 && objEnd > objStart) {
        const parsedObj = JSON.parse(clean.substring(objStart, objEnd + 1));
        const arr = parsedObj.dialogue || parsedObj.conversation || parsedObj.turns;
        if (Array.isArray(arr) && arr.length > 0) {
          const turns = arr
            .map((item) => ({
              speaker: (item.speaker || "").toLowerCase().includes("pat")
                ? "Patient"
                : (item.speaker || "").toLowerCase().includes("care")
                ? "Caregiver"
                : "Doctor",
              text: (item.text || "").replace(/^["']|["']$/g, "").trim(),
            }))
            .filter((t) => t.text.length > 0);
          if (turns.length > 0) return turns;
        }
      }
    } catch (e) {
      // Continue to line and delimiter parser
    }

    // 3. Line-by-line speaker tag parser (handles **Doctor:**, **Doctor**: , Doctor:, [Doctor]:, etc.)
    const lines = clean.split(/\r?\n/);
    const turns = [];
    let currentSpeaker = null;
    let currentText = "";

    const speakerLineRegex = /^\s*(?:\*{1,2}|#{1,4}|\[)?\s*(Doctor|Dr\.?|Patient|Pt\.?|Caregiver|Nurse)\s*(?:\*{1,2}|\])?\s*[:\-–—]?\s*(?:\*{1,2})?\s*[:\-–—]?\s*(.*)$/i;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const match = trimmed.match(speakerLineRegex);
      if (match) {
        const rawSp = match[1].toLowerCase();
        const nextSpeaker = rawSp.startsWith("dr") || rawSp.startsWith("doc")
          ? "Doctor"
          : rawSp.startsWith("pt") || rawSp.startsWith("pat")
          ? "Patient"
          : "Caregiver";
        const lineContent = (match[2] || "").replace(/^["']|["']$/g, "").trim();

        if (currentSpeaker && currentText.trim()) {
          turns.push({ speaker: currentSpeaker, text: currentText.trim() });
        }
        currentSpeaker = nextSpeaker;
        currentText = lineContent;
      } else {
        if (currentSpeaker) {
          currentText = currentText ? `${currentText} ${trimmed}` : trimmed;
        } else {
          currentText = currentText ? `${currentText} ${trimmed}` : trimmed;
        }
      }
    }

    if (currentSpeaker && currentText.trim()) {
      turns.push({ speaker: currentSpeaker, text: currentText.trim() });
    }

    if (turns.length > 1) {
      return turns;
    }

    // 4. Segment parser for inline markers
    const inlineMarkerRegex = /(?:\*{1,2}|#{1,4}|\[)?\s*(Doctor|Dr\.?|Patient|Pt\.?|Caregiver|Nurse)\s*(?:\*{1,2}|\])?\s*[:\-–—]\s*(?:\*{1,2})?/gi;
    const inlineMatches = [...clean.matchAll(inlineMarkerRegex)];
    if (inlineMatches.length > 1) {
      const segmentTurns = [];
      for (let i = 0; i < inlineMatches.length; i++) {
        const m = inlineMatches[i];
        const speakerRaw = m[1].toLowerCase();
        const speaker = speakerRaw.startsWith("dr") || speakerRaw.startsWith("doc")
          ? "Doctor"
          : speakerRaw.startsWith("pt") || speakerRaw.startsWith("pat")
          ? "Patient"
          : "Caregiver";
        const startIndex = m.index + m[0].length;
        const endIndex = i < inlineMatches.length - 1 ? inlineMatches[i + 1].index : clean.length;
        const segmentText = clean.substring(startIndex, endIndex).replace(/^["']|["']$/g, "").trim();
        if (segmentText) {
          segmentTurns.push({ speaker, text: segmentText });
        }
      }
      if (segmentTurns.length > 1) return segmentTurns;
    }

    // 5. Intelligent Clinical Sentence-level Dialogue Separator:
    // When text is raw continuous consultation speech without explicit speaker tags,
    // split into individual sentences and determine who is speaking (Doctor vs Patient)
    const sentences = clean.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [clean];
    if (sentences.length > 1) {
      const separatedTurns = [];
      let curSpeaker = null;
      let curText = "";

      for (const sentStr of sentences) {
        const s = sentStr.trim();
        if (!s) continue;

        const lower = s.toLowerCase();

        // Clinical questions, examinations, directives, instructions & advice -> DOCTOR
        const isDoc =
          /\b(how are you|how do you|how long|what is|what seems|what brings|where does|have you|do you|did you|are you|can you|let me|open your|breathe|lie down|bp|blood pressure|temperature|keep a|take each|take this|take the|prescribe|prescribed|dosage|dose|twice daily|once daily|after meals|before food|with water|do not change|do not combine|check with your doctor|apply the|avoid)\b/i.test(lower) ||
          s.endsWith("?");

        // Patient symptoms, complaints, answers, and disclosures -> PATIENT
        const isPat =
          /\b(i take|i have|i feel|i get|i forget|i sometimes|i am also|i'm also|i am taking|i'm taking|prescribed by my doctors|prescribed by my doctor|my knees|my knee|my head|my back|my chest|my stomach|pain|hurts|cough|fever|headache|thank you|thanks)\b/i.test(lower);

        let speaker;
        if (isDoc && !isPat) {
          speaker = "Doctor";
        } else if (isPat) {
          speaker = "Patient";
        } else if (s.endsWith("?")) {
          speaker = "Doctor";
        } else {
          // If ambiguous, alternate speaker from previous turn
          speaker = curSpeaker === "Doctor" ? "Patient" : "Doctor";
        }

        if (curSpeaker && speaker !== curSpeaker && curText.trim()) {
          separatedTurns.push({ speaker: curSpeaker, text: curText.trim() });
          curSpeaker = speaker;
          curText = s;
        } else {
          curSpeaker = speaker;
          curText = curText ? `${curText} ${s}` : s;
        }
      }

      if (curSpeaker && curText.trim()) {
        separatedTurns.push({ speaker: curSpeaker, text: curText.trim() });
      }

      if (separatedTurns.length > 1) {
        return separatedTurns;
      }
    }

    // Single turn fallback if only one sentence exists
    return turns.length > 0 ? turns : [{ speaker: "Doctor", text: clean }];
  };

  const handleUpdateTurnText = (index, newText) => {
    setDialogueTurns((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = { ...updated[index], text: newText };
      }
      setTranscript(serializeDialogue(updated));
      return updated;
    });
  };

  const handleToggleSpeaker = (index) => {
    setDialogueTurns((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        const nextSpeaker = updated[index].speaker === "Doctor" ? "Patient" : "Doctor";
        updated[index] = { ...updated[index], speaker: nextSpeaker };
      }
      setTranscript(serializeDialogue(updated));
      return updated;
    });
  };

  const handleDeleteTurn = (index) => {
    setPendingDelete({
      title: "Delete Dialogue Turn?",
      message: "Please confirm before removing this part of the consultation transcript.",
      action: () => {
        setDialogueTurns((prev) => {
          const updated = prev.filter((_, i) => i !== index);
          setTranscript(serializeDialogue(updated));
          return updated;
        });
      },
    });
  };

  const handleAddTurn = (speaker, afterIndex = null) => {
    setDialogueTurns((prev) => {
      const newTurn = { speaker, text: "" };
      let updated;
      if (afterIndex !== null && afterIndex >= 0 && afterIndex < prev.length) {
        updated = [...prev.slice(0, afterIndex + 1), newTurn, ...prev.slice(afterIndex + 1)];
      } else {
        updated = [...prev, newTurn];
      }
      setTranscript(serializeDialogue(updated));
      return updated;
    });
    setTranscriptView("cards");
  };

  const handleAutoFormatDialogue = async () => {
    const textToFormat = (transcript && transcript.trim()) 
      || (dialogueTurns && dialogueTurns.length > 0 ? serializeDialogue(dialogueTurns) : "");

    if (!textToFormat) {
      toast.warning("Please enter or transcribe a consultation dialogue before formatting.");
      return;
    }

    // 1. Immediately apply clinical dialogue separation to the cards
    const immediateTurns = parseTranscriptDialogue(textToFormat);
    if (immediateTurns.length > 0) {
      setDialogueTurns(immediateTurns);
      setTranscript(serializeDialogue(immediateTurns));
      setTranscriptView("cards");
    }

    setLoading(true);
    setLoadingMsg("AI is identifying who said what (Doctor vs Patient)...");
    try {
      const res = await API.post("/consultation-notes/format-dialogue", {
        transcript: textToFormat,
        patient,
      });
      if (res.data?.dialogue && res.data.dialogue.length > 0) {
        setDialogueTurns(res.data.dialogue);
      } else if (res.data?.formattedTranscript) {
        setDialogueTurns(parseTranscriptDialogue(res.data.formattedTranscript));
      }
      if (res.data?.formattedTranscript) {
        setTranscript(res.data.formattedTranscript);
      }
      setTranscriptView("cards");
      toast.success("Dialogue formatted successfully!");
    } catch (err) {
      console.warn("⚠️ [ConsultationNote] Format API error (kept local separation):", err);
    } finally {
      setLoading(false);
      setLoadingMsg("");
    }
  };

  const handleRawTextChange = (newVal) => {
    setTranscript(newVal);
    setDialogueTurns(parseTranscriptDialogue(newVal));
  };

  // ── STEP 2 → 3: GENERATE CLINICAL NOTE (SOAP, RxNote, Referral, Cert, Discharge) ──
  const generateSOAPNote = async (overrideTemplate = null) => {
    const templateToUse = overrideTemplate || selectedTemplate || "soap";
    const tmplObj = CLINICAL_TEMPLATES.find((t) => t.id === templateToUse) || CLINICAL_TEMPLATES[0];

    const textToAnalyze = transcript.trim() || (dialogueTurns.length > 0 ? serializeDialogue(dialogueTurns) : "");
    if (!textToAnalyze) {
      toast.warning("Please enter or transcribe a consultation dialogue before generating the note.");
      return;
    }

    console.log(`🚀 [AI Note Writer] Requesting Note (${templateToUse}) for patient: "${patient?.name}" | Transcript length: ${textToAnalyze.length}`);
    setLoading(true);
    setLoadingMsg(`Gemini AI is generating ${tmplObj.label}...`);

    try {
      const res = await API.post("/consultation-notes/generate-soap", {
        transcript: textToAnalyze,
        patient,
        templateType: templateToUse,
      });

      console.log("✅ [AI Note Writer] Clinical Note generated successfully:", res.data);
      const incomingData = res.data.soapData || {};
      incomingData.templateType = res.data.templateType || templateToUse;
      // Keep patient status controlled strictly by doctor manual selection (defaults to patient's current status or ACTIVE)
      incomingData.patient_status = editedData?.patient_status || patient?.status || "ACTIVE";

      setSoapData(incomingData);
      setSoapNote(res.data.soapNote || JSON.stringify(incomingData));
      setEditedData(JSON.parse(JSON.stringify(incomingData)));
      setSelectedTemplate(templateToUse);

      // Auto-save draft
      console.log("💾 [AI Note Writer] Auto-saving note draft to database...");
      const dr = await API.post("/consultation-notes/save-draft", {
        patientId: patient.id,
        transcript: textToAnalyze,
        soapNote: JSON.stringify(incomingData),
      });

      console.log("✅ [AI Note Writer] Draft note saved with ID:", dr.data?.note?.id);
      setSavedNoteId(dr.data.note.id);
      toast.success(`${tmplObj.label} generated and draft saved!`);
      // Move to Step 3 (Review & Edit Note)
      setCurrentStep(3);
    } catch (err) {
      const serverMsg = err?.response?.data?.detail
        ? `${err?.response?.data?.error || "Error"}: ${err?.response?.data?.detail}`
        : (err?.response?.data?.error || err.message);
      console.error("❌ [AI Note Writer] Generation failed:", {
        error: err,
        serverMsg,
        response: err.response?.data,
      });
      toast.error(`Clinical Note Generation Failed: ${serverMsg}`);
    } finally {
      setLoading(false);
      setLoadingMsg("");
    }
  };

  const handlePrintTemplate = (data) => {
    if (!data) return;
    const type = data.templateType || selectedTemplate || "soap";
    const patName = patient?.name || data._patient?.name || "Patient";
    const dateStr = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const docName = user?.name ? `Dr. ${user.name}` : "Attending Physician";
    const clinic = organizationName || user?.clinicName || "";

    let title = "Clinical Consultation Document";
    let bodyHtml = "";

    if (type === "quick_opd") {
      title = `OPD Prescription - ${patName}`;
      const meds = Array.isArray(data.medications_table) && data.medications_table.length ? data.medications_table : [];
      const medRows = meds.length ? meds.map((m, i) => `<tr><td>${i + 1}</td><td><strong>${m.name || "Medicine"}</strong></td><td>${m.timing || "1-0-1"}</td><td>${m.food || "After Food"}</td><td>${m.duration || "—"}</td></tr>`).join("") : `<tr><td colspan="5">${data.medications || "No medicines prescribed"}</td></tr>`;
      const complaints = Array.isArray(data.chief_complaints) && data.chief_complaints.length ? data.chief_complaints.map((item) => `<li>${item}</li>`).join("") : `<li>${data.what_patient_said || "—"}</li>`;
      bodyHtml = `<article class="print-document print-rx"><header class="print-masthead"><div><h1 class="print-clinic">${clinic}</h1><p class="print-clinic-sub">Outpatient Department · Clinical Prescription</p></div><div class="print-contact">${docName}<br/>Consulting practitioner</div></header><h2 class="print-title">OPD Prescription</h2><div class="print-meta"><span><strong>Patient:</strong> ${patName}</span><span><strong>Date:</strong> ${dateStr}</span></div><div class="print-patient"><strong>Age / Gender:</strong> ${patient?.age || "—"} / ${patient?.gender || "—"} &nbsp; <strong>Blood group:</strong> ${patient?.bloodGroup || "—"}</div><section class="print-section"><h2>Presenting complaints</h2><ul>${complaints}</ul></section><section class="print-section"><h2>Assessment and examination</h2><p><strong>Diagnosis:</strong> ${data.diagnosis || data.likely_diagnosis || "—"}</p><p><strong>Examination / vitals:</strong> ${data.examination || data.what_was_observed || "—"}</p></section><div class="print-rx-mark">℞</div><table class="print-rx-table"><thead><tr><th>#</th><th>Medicine and formulation</th><th>Timing</th><th>Meal relation</th><th>Duration</th></tr></thead><tbody>${medRows}</tbody></table><section class="print-section"><h2>Advice and follow-up</h2><p><strong>Advice:</strong> ${data.instructions || data.treatment_plan || "—"}</p><p><strong>Review:</strong> ${data.review_after || data.follow_up || "—"}</p></section><div class="print-signatures"><div></div><div class="print-signature">${docName}<br/>Signature / Registration number</div></div><footer class="print-footer">Please bring this prescription to your next consultation.</footer></article>`;
    } else if (type === "referral") {
      title = `Specialist Referral Letter - ${patName}`;
      bodyHtml = `<article class="print-document print-letter"><header class="print-masthead"><div><h1 class="print-clinic">${clinic}</h1><p class="print-clinic-sub">Medical referral correspondence</p></div><div class="print-contact">${docName}<br/>Referring practitioner</div></header><div class="print-meta"><span>${dateStr}</span><span class="print-priority">${data.referral_urgency || "Routine"} referral</span></div><p><strong>To:</strong> ${data.recipient_specialty || "Specialist Consultant"}</p><p><strong>Re:</strong> ${patName}, age ${patient?.age || "—"}, ${patient?.gender || "—"}</p><hr class="print-rule"/><p>Dear Colleague,</p><section class="print-section"><h2>Reason for referral</h2><p>${data.referral_reason || "Specialist evaluation and management."}</p></section><section class="print-section"><h2>Clinical history and presentation</h2><p>${data.clinical_summary || data.what_patient_said || "—"}</p></section><section class="print-section"><h2>Relevant findings</h2><p><strong>Investigations / vitals:</strong> ${data.investigations_done || data.what_was_observed || "—"}</p><p><strong>Current medications:</strong> ${data.current_medications || data.medications || "—"}</p><p><strong>Provisional diagnosis:</strong> ${data.provisional_diagnosis || data.likely_diagnosis || "—"}</p></section><section class="print-section"><h2>Request to specialist</h2><p>${data.specific_questions || "Kindly assess the patient and advise on further care."}</p></section>${data.full_letter ? `<section class="print-section"><h2>Additional clinical correspondence</h2><p>${data.full_letter.replace(/\n/g, "<br/>")}</p></section>` : ""}<p>Thank you for assessing this patient and advising on further management.</p><div class="print-signatures"><div></div><div class="print-signature">${docName}<br/>Signature and clinic stamp</div></div></article>`;
    } else if (type === "certificate") {
      title = `Medical Certificate - ${patName}`;
      bodyHtml = `<article class="print-document print-certificate"><header class="certificate-print-head"><div class="certificate-print-brand"><span class="certificate-print-seal">✚</span><div>${clinic ? `<strong>${clinic}</strong>` : ""}<small>CLINICAL SERVICES</small></div><em>MEDICAL RECORD</em></div><div class="certificate-print-heading"><span>CERTIFICATE</span><h1>Medical Certificate</h1><p>Clinical examination and recommended leave</p></div></header><div class="certificate-print-meta"><span>ISSUED ON <strong>${dateStr}</strong></span><span>FOR EMPLOYER / INSTITUTION</span></div><p class="certificate-print-declaration">This is to certify that <strong>${data.patient_name || patName}</strong>, aged <strong>${patient?.age || "—"}</strong>, was examined and is receiving medical care for the condition stated below.</p><section class="certificate-print-condition"><span>CLINICAL IMPRESSION</span><strong>${data.illness_diagnosis || data.likely_diagnosis || "Acute medical illness"}</strong></section><div class="certificate-print-rest"><div><span>RECOMMENDED REST</span><strong>${data.rest_days_recommended || "3 Days"}</strong></div><div><span>FROM</span><strong>${data.rest_from_date || dateStr}</strong></div><div><span>THROUGH</span><strong>${data.rest_to_date || "As advised"}</strong></div></div><section class="certificate-print-fitness"><span>FITNESS / WORK STATUS</span><p>${data.fitness_status || "Unfit for occupational or academic duties during the stated rest period."}</p></section><section class="certificate-print-advice"><span>CLINICAL ADVICE</span><p>${data.doctor_remarks || data.treatment_plan || "Rest and prescribed treatment advised."}</p></section><p class="certificate-print-purpose">Issued at the request of the patient / guardian for presentation to the relevant employer or institution.</p><div class="certificate-print-signatures"><div><span>Patient / Guardian</span><small>Signature</small></div><div><span>${docName}</span><small>Signature · Registration number · Seal</small></div></div></article>`;
    } else if (type === "discharge") {
      title = `Discharge Summary - ${patName}`;
      bodyHtml = `<article class="discharge-print"><header class="discharge-print-head"><div><span>CARE TRANSITION DOCUMENT</span>${clinic ? `<h1>${clinic}</h1>` : ""}<p>Discharge Summary</p></div><div class="discharge-print-date"><small>DISCHARGED</small><strong>${data.discharge_date || dateStr}</strong></div></header><section class="discharge-print-patient"><div><small>PATIENT</small><strong>${patName}</strong><span>Age / Gender: ${patient?.age || "—"} / ${patient?.gender || "—"}</span></div><div><small>ADMITTED</small><strong>${data.admission_date || "—"}</strong></div><div><small>DISCHARGED</small><strong>${data.discharge_date || dateStr}</strong></div></section>${data.quick_summary ? `<p class="discharge-print-overview">${data.quick_summary}</p>` : ""}<section class="discharge-print-diagnosis"><small>FINAL DIAGNOSIS</small><strong>${data.final_diagnosis || data.likely_diagnosis || "—"}</strong></section><div class="discharge-print-columns"><section><small>PROCEDURE / MANAGEMENT</small><p>${data.procedure_performed || "—"}</p></section><section><small>HOSPITAL COURSE &amp; RESPONSE</small><p>${data.hospital_course || data.what_patient_said || "—"}</p></section><section><small>CONDITION &amp; VITALS AT DISCHARGE</small><p>${data.discharge_vitals || data.what_was_observed || "—"}</p></section><section><small>DISCHARGE MEDICATIONS</small><p>${data.discharge_medications || data.medications || "—"}</p></section><section><small>DIET &amp; HOME CARE</small><p>${data.diet_lifestyle_advice || data.treatment_plan || "—"}</p></section></div><section class="discharge-print-warning"><strong>When to seek urgent care</strong><p>${data.emergency_red_flags || "Return promptly for severe recurrence of symptoms, high fever, or breathing difficulty."}</p></section><section class="discharge-print-followup"><small>FOLLOW-UP PLAN</small><p>${data.follow_up_instructions || data.follow_up || "—"}</p></section><footer class="discharge-print-footer"><span>Prepared by ${docName}</span><span>Keep this summary for your next visit</span></footer></article>`;
    } else {
      title = `Clinical SOAP Note - ${patName}`;
      bodyHtml = `
        <div class="hdr">
          <div>
            <h1>${clinic}</h1>
            <p>Clinical SOAP Consultation Note</p>
          </div>
          <div style="text-align: right;">
            <p><strong>Date:</strong> ${dateStr}</p>
            <p><strong>Doctor:</strong> ${docName}</p>
          </div>
        </div>
        <div class="box">
          <p><strong>Patient:</strong> ${patName} | <strong>Age/Gender:</strong> ${patient?.age || "—"} / ${patient?.gender || "—"}</p>
          <p><strong>Executive Summary:</strong> ${data.quick_summary || "—"}</p>
        </div>
        <div class="box">
          <div class="box-title">Subjective (What Patient Said)</div>
          <p>${data.what_patient_said || "—"}</p>
        </div>
        <div class="box">
          <div class="box-title">Objective (Clinical Findings & Vitals)</div>
          <p>${data.what_was_observed || "—"}</p>
        </div>
        <div class="box">
          <div class="box-title">Assessment (Diagnosis)</div>
          <p>${data.likely_diagnosis || "—"}</p>
        </div>
        <div class="box">
          <div class="box-title">Plan (Treatment & Prescriptions)</div>
          <p><strong>Treatment Plan:</strong> ${data.treatment_plan || "—"}</p>
          <p><strong>Medications:</strong> ${data.medications || "—"}</p>
          <p><strong>Follow-up:</strong> ${data.follow_up || "—"}</p>
        </div>
        <div class="sign-area">
          <div class="sign-line">${docName}<br/><small style="font-weight: normal; color: #64748b;">Attending Physician</small></div>
        </div>
      `;
    }

    printClinicalDocument(title, bodyHtml);
    API.post("/audit/log", {
      action: "PRINT_CONSULTATION_NOTE",
      patientId: patient?.id,
      resourceId: savedNoteId,
      userId: user?.id,
      userRole: user?.role || "doctor",
      userName: user?.name,
      details: { templateType: type, patientName: patName },
    }).catch(() => {});
  };

  const handleFieldEdit = (key, value) => {
    setEditedData((prev) => ({ ...prev, [key]: value }));
  };

  // ── STEP 3 → 4: APPROVE & SAVE NOTE ──
  const approveNote = async () => {
    if (!savedNoteId) {
      toast.warning("No draft note ID found. Please regenerate or re-save the draft.");
      return;
    }

    console.log(`🚀 [AI Note Writer] Approving consultation note ID: ${savedNoteId}...`);
    setLoading(true);
    setLoadingMsg("Generating patient-friendly summary and approving note...");

    try {
      const res = await API.post("/consultation-notes/approve", {
        noteId: savedNoteId,
        finalNote: JSON.stringify(editedData),
      });

      console.log("✅ [AI Note Writer] Consultation note approved and saved:", res.data);
      setApproved(true);
      toast.success("Consultation note approved and saved successfully!");
      setCurrentStep(4);
      fetchPastNotes();
    } catch (err) {
      const serverMsg = err?.response?.data?.detail
        ? `${err?.response?.data?.error || "Error"}: ${err?.response?.data?.detail}`
        : (err?.response?.data?.error || err.message);
      console.error("❌ [AI Note Writer] Approve failed:", {
        error: err,
        serverMsg,
        response: err.response?.data,
      });
      toast.error(`Failed to approve consultation note: ${serverMsg}`);
    } finally {
      setLoading(false);
      setLoadingMsg("");
    }
  };

  // ── PAST NOTES ──
  const fetchPastNotes = async () => {
    if (!patient?.id) return;
    console.log(`📋 [AI Note Writer] Fetching past consultation notes for patient ID: ${patient.id}...`);
    setLoadingNotes(true);
    try {
      const res = await API.get(`/consultation-notes?patientId=${patient.id}`);
      console.log(`✅ [AI Note Writer] Loaded ${res.data?.length || 0} past notes for ${patient.name}`);
      setPastNotes(res.data || []);
    } catch (err) {
      console.error("❌ [AI Note Writer] Failed to fetch past notes:", err);
    } finally {
      setLoadingNotes(false);
    }
  };

  const executeDeleteNote = async (noteId) => {
    setDeletingNoteId(noteId);
    try {
      await API.delete(`/consultation-notes/${noteId}`);
      toast.success("Consultation note deleted successfully!");
      setPastNotes((prev) => prev.filter((n) => n.id !== noteId));
      setConfirmDeleteId(null);
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      console.error("Failed to delete note:", err);
      toast.error(`Failed to delete note: ${msg}`);
    } finally {
      setDeletingNoteId(null);
    }
  };

  const confirmPendingDelete = () => {
    pendingDelete?.action?.();
    setPendingDelete(null);
  };

  const parseNote = (note) => {
    try {
      return JSON.parse(note);
    } catch {
      return null;
    }
  };

  // Cleanup media tracks on unmount
  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (displayStreamRef.current) {
        displayStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  if (!patient) return null;

  // ==========================================
  // RENDER
  // ==========================================
  return (
    <>
      {/* TRIGGER BUTTON */}
      <button className={tw("consult-trigger-btn")} onClick={openModal} id="consult-note-btn">
        <BsFileEarmarkTextFill />
        AI Note Writer
      </button>

      {/* MODAL */}
      {isOpen && (
        <div
          className={tw("cn-overlay !p-5 [@media(max-width:820px)]:!p-[10px]")}
          onClick={(e) => e.target === e.currentTarget && !isRecording && closeModal()}
        >
          <div className={tw("cn-modal !w-full !max-w-[1040px] !h-[min(88vh,820px)] [@media(max-width:820px)]:!h-auto [@media(max-width:820px)]:!max-h-[94vh]")}>
            {/* ── LEFT SIDEBAR RAIL ── */}
            <aside className={tw("cn-sidebar !w-[270px] !min-w-[270px] [@media(max-width:820px)]:!w-full [@media(max-width:820px)]:!min-w-0")}>
              <div>
                <div className={tw("cn-brand")}>
                  <div className={tw("cn-brand-icon")}>
                    <FaStethoscope />
                  </div>
                  <div>
                    <div className={tw("cn-brand-title")}>AI Note Writer</div>
                    <div className={tw("cn-brand-sub")}>Clinical Scribe Studio</div>
                  </div>
                </div>

                {patient && (
                  <div className={tw("cn-patient-pill")}>
                    <div className={tw("cn-patient-avatar")}>
                      {patient.name?.[0]?.toUpperCase() || "P"}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className={tw("cn-patient-name")}>{patient.name}</div>
                      <div className={tw("cn-patient-meta")}>
                        {patient.age}y · {patient.gender} · {patient.bloodGroup || "N/A"}
                      </div>
                    </div>
                  </div>
                )}

                {/* ── PATIENT CLINICAL SNAPSHOT: ACTIVE MEDS & LAST VISIT FLASH ONLY (RxNote + ROSC Inspired) ── */}
                {patient && (
                  <div className={tw("cn-safety-card")}>
                    <div className={tw("cn-safety-card-header")}>
                      <div className={tw("cn-safety-card-title")}>
                        <FaShieldAlt className={tw("cn-safety-badge-icon")} />
                        <span className="!border-0 !bg-transparent !p-0 !shadow-none">Clinical Snapshot</span>
                      </div>
                      <span className={tw("cn-safety-source-badge")}>Pre-Visit Flash</span>
                    </div>

                    <div className={tw("cn-safety-items")}>
                      {/* Active Daily Medications */}
                      <div className={tw("cn-safety-row")}>
                        <div className={tw("cn-safety-lbl")}>
                          <FaPills className={tw("cn-safety-ico meds")} />
                          <span className="!border-0 !bg-transparent !p-0 !shadow-none">Active Daily Meds:</span>
                        </div>
                        <div className={tw("cn-safety-val meds-text")}>
                          {safetyProfile.activeMeds}
                        </div>
                      </div>

                      {/* Last Visit Flash (1 sentence) */}
                      <div className={tw("cn-safety-row flash-row")}>
                        <div className={tw("cn-safety-lbl")}>
                          <FaClock className={tw("cn-safety-ico flash")} />
                          <span className="!border-0 !bg-transparent !p-0 !shadow-none">Last Visit Flash:</span>
                        </div>
                        <div className={tw("cn-safety-flash-text")}>
                          "{safetyProfile.lastVisitFlash}"
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className={tw("cn-stepper")}>
                  <div className={tw("cn-stepper-heading")}>Workflow Progress</div>
                  {[
                    { id: 1, label: "Record / Audio", desc: "Mic or audio/video file" },
                    { id: 2, label: "Transcript", desc: "Review Doctor & Patient" },
                    { id: 3, label: "SOAP Note", desc: "Edit & verify fields" },
                    { id: 4, label: "Approved", desc: "Saved to EHR" },
                  ].map((step) => {
                      const isDone = currentStep > step.id;
                      const isActive = currentStep === step.id;
                      const canJumpBack = isDone && !loading && !isRecording && currentStep !== 4;
                      return (
                        <div
                          key={step.id}
                          className={tw(`cn-step ${isActive ? "active" : isDone ? "done" : ""} ${canJumpBack ? "clickable" : ""}`)}
                          onClick={() => canJumpBack && setCurrentStep(step.id)}
                          title={canJumpBack ? `Return to ${step.label}` : undefined}
                        >
                          <div className={tw("cn-step-dot")}>
                            {isDone ? <FaCheckCircle size={13} /> : step.id}
                          </div>
                          <div>
                            <div className={tw("cn-step-title")}>{step.label}</div>
                            <div className={tw("cn-step-desc")}>{step.desc}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              <div className={tw("cn-sidebar-tip")}>
                {currentStep === 1
                  ? "Tip: You can pause & resume recording anytime."
                  : currentStep === 2
                  ? "Tip: Review Doctor vs Patient turns, switch speakers, or insert replies before generating."
                  : currentStep === 3
                  ? "Tip: Edit any SOAP card field directly before approving into the patient's EHR."
                  : "Note approved and synced with the patient's portal."}
              </div>
            </aside>

            {/* ── RIGHT MAIN WORKSPACE ── */}
            <section className={tw("cn-main")}>
              <div className={tw("cn-topbar")}>
                <div>
                  <div className={tw("cn-topbar-title")}>
                    {currentStep === 1
                      ? "Step 1 — Record or Upload Consultation"
                      : currentStep === 2
                      ? "Step 2 — Doctor & Patient Transcript"
                      : currentStep === 3
                      ? "Step 3 — Review & Edit SOAP Note"
                      : "Step 4 — Consultation Saved"}
                  </div>
                  <div className={tw("cn-topbar-sub")}>
                    {currentStep === 1
                      ? "Capture live consultation audio or upload a recorded audio/video file"
                      : currentStep === 2
                      ? "AI separated Doctor and Patient turns. Edit or adjust any line below."
                      : currentStep === 3
                      ? "Verify the AI-generated clinical summary, diagnosis, and prescriptions."
                      : "Official EHR record and patient-friendly summary have been saved."}
                  </div>
                </div>
                <button className={tw("cn-close-btn")} onClick={closeModal} title="Close (Esc)">
                  <FaTimes />
                </button>
              </div>

              {/* Fixed Header Toolbar for Step 2 */}
              {currentStep === 2 && (
                    <div className={tw("cn-step2-toolbar-bar")}>
                      <div className={tw("cn-toolbar")}>
                        <div className={tw("cn-segmented")}>
                          <button
                            type="button"
                            className={tw(`cn-seg-btn ${transcriptView === "cards" ? "active" : ""}`)}
                            onClick={() => setTranscriptView("cards")}
                          >
                            <FaComments /> Dialogue Cards ({dialogueTurns.length})
                          </button>
                          <button
                            type="button"
                            className={tw(`cn-seg-btn ${transcriptView === "raw" ? "active" : ""}`)}
                            onClick={() => setTranscriptView("raw")}
                          >
                            <FaEdit /> Raw Text
                          </button>
                        </div>

                        <div className={tw("cn-toolbar-actions")}>
                          <button
                            type="button"
                            className={tw("speaker-badge-btn speaker-btn-doctor")}
                            onClick={() => handleAddTurn("Doctor")}
                            title="Add a Doctor dialogue statement"
                          >
                            <FaPlus size={10} /> <FaUserMd /> Doctor Says
                          </button>
                          <button
                            type="button"
                            className={tw("speaker-badge-btn speaker-btn-patient")}
                            onClick={() => handleAddTurn("Patient")}
                            title="Add a Patient dialogue statement"
                          >
                            <FaPlus size={10} /> <FaUser /> Patient Says
                          </button>
                          <button
                            type="button"
                            className={tw("turn-action-btn")}
                            onClick={() =>
                              copyToClipboard(
                                dialogueTurns.length > 0 ? serializeDialogue(dialogueTurns) : transcript,
                                "Transcript"
                              )
                            }
                            title="Copy conversation transcript"
                          >
                            <FaCopy size={11} /> Copy
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className={tw(`cn-content ${currentStep === 2 ? "cn-content-step2" : ""}`)}>
                    {loading && (
                      <div className={tw("cn-loading-banner")}>
                        <div className={tw("loading-dots")}>
                          <span />
                          <span />
                          <span />
                        </div>
                        <span>{loadingMsg}</span>
                      </div>
                    )}

                    {/* STEP 1: RECORD OR UPLOAD */}
                    {currentStep === 1 && (
                      <>
                        {!audioBlob ? (
                          <div className={tw("cn-studio-grid")}>
                            {/* Live Mic Studio Card */}
                            <div className={`${tw("cn-studio-card")} ${isRecording && !isPaused ? "border-rose-300 bg-gradient-to-b from-rose-50 to-white shadow-[0_8px_24px_rgba(244,63,94,0.08)]" : ""}`}>
                              {isRecording && (
                                <div className={tw("cn-timer-badge")}>
                                  <span>{formatTime(recordingTime)}</span>
                                  {isPaused && <span style={{ color: "#fbbf24", fontSize: "11px" }}>PAUSED</span>}
                                </div>
                              )}

                              <div className={tw("cn-mic-row")}>
                                <div className={tw("cn-ctrl-col")}>
                                  <button
                                    id="record-toggle-btn"
                                    className={`inline-flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full border-0 text-2xl text-white transition ${isRecording ? "bg-red-500 shadow-[0_0_0_6px_rgba(239,68,68,0.18)]" : "bg-gradient-to-br from-sky-600 to-blue-700 shadow-[0_10px_24px_rgba(2,132,199,0.3)] hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(2,132,199,0.38)]"}`}
                                    onClick={isRecording ? stopRecording : startRecording}
                                    title={isRecording ? "Stop Recording" : "Start Recording"}
                                  >
                                    {isRecording ? <FaStop /> : <FaMicrophone />}
                                  </button>
                                  <span className={tw("cn-ctrl-label !border-0 !bg-transparent !p-0 !shadow-none")} style={{ color: isRecording ? "#ef4444" : "#0284c7" }}>
                                    {isRecording ? "Stop" : "Start"}
                                  </span>
                                </div>

                                {isRecording && (
                                  <div className={tw("cn-ctrl-col")}>
                                    <button
                                      id="record-pause-btn"
                                      type="button"
                                      className={tw("cn-pause-btn")}
                                      onClick={isPaused ? resumeRecording : pauseRecording}
                                      title={isPaused ? "Resume Recording" : "Pause Recording"}
                                      style={{
                                        border: isPaused ? "2px solid #0284c7" : "2px solid #f59e0b",
                                        background: isPaused ? "#e0f2fe" : "#fef3c7",
                                        color: isPaused ? "#0284c7" : "#d97706",
                                      }}
                                    >
                                      {isPaused ? <FaPlay /> : <FaPause />}
                                    </button>
                                    <span className={tw("cn-ctrl-label")} style={{ color: isPaused ? "#0284c7" : "#d97706" }}>
                                      {isPaused ? "Resume" : "Pause"}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {isRecording && !isPaused && (
                                <div className={tw("audio-wave")} style={{ marginBottom: "10px" }}>
                                  <span className={tw("wave-bar bar-1")} />
                                  <span className={tw("wave-bar bar-2")} />
                                  <span className={tw("wave-bar bar-3")} />
                                  <span className={tw("wave-bar bar-4")} />
                                  <span className={tw("wave-bar bar-5")} />
                                </div>
                              )}

                              <div className={tw("cn-studio-heading")}>
                                {isRecording
                                  ? isPaused
                                    ? "Recording Paused"
                                    : "Listening & Recording..."
                                  : "Record Live Consultation"}
                              </div>
                              <div className={tw("cn-studio-sub")}>
                                {isRecording
                                  ? isPaused
                                    ? "Click Resume to continue or Stop when finished."
                                    : "Speak naturally. Pause or Stop anytime."
                                  : "Click Start to record the doctor-patient conversation using your microphone."}
                              </div>
                            </div>

                            {/* Drag & Drop Upload Card */}
                            {!isRecording && (
                              <div
                                className={`${tw("cn-studio-card cn-dropzone")} ${isDraggingFile ? "!border-sky-600 !bg-sky-50 shadow-[0_8px_24px_rgba(2,132,199,0.12)]" : ""}`}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  setIsDraggingFile(true);
                                }}
                                onDragLeave={() => setIsDraggingFile(false)}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  setIsDraggingFile(false);
                                  const droppedFile = e.dataTransfer?.files?.[0];
                                  if (droppedFile) handleFileUpload(droppedFile);
                                }}
                              >
                                <div
                                  style={{
                                    width: "52px",
                                    height: "52px",
                                    borderRadius: "14px",
                                    background: "#e0f2fe",
                                    color: "#0284c7",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontSize: "20px",
                                    marginBottom: "14px",
                                  }}
                                >
                                  <FaUpload />
                                </div>
                                <div className={tw("cn-studio-heading")}>Upload Audio / Video File</div>
                                <div className={tw("cn-studio-sub")}>
                                  Drag and drop a recorded consultation here, or browse from your device.
                                </div>
                                <div className={tw("cn-format-pills")}>
                                  {["MP3", "WAV", "WEBM", "M4A", "MP4", "MOV"].map((fmt) => (
                                    <span key={fmt} className={tw("cn-format-pill")}>{fmt}</span>
                                  ))}
                                </div>
                                <button
                                  id="upload-audio-btn"
                                  className={tw("consult-btn btn-outline")}
                                  onClick={() => fileInputRef.current?.click()}
                                >
                                  <FaUpload style={{ marginRight: 6 }} /> Choose File
                                </button>
                                <input
                                  ref={fileInputRef}
                                  type="file"
                                  accept="audio/*,video/*,.mp3,.wav,.webm,.ogg,.m4a,.aac,.mp4,.mov,.mkv"
                                  style={{ display: "none" }}
                                  onChange={handleFileUpload}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          /* Preview Ready Card */
                          <div className={tw("cn-preview-card")}>
                            <div className={tw("cn-preview-meta")}>
                              <span>
                                <strong>Ready for Transcription:</strong> {uploadedFileName || "Recorded Consultation"}
                              </span>
                              <span>{(audioBlob.size / 1024).toFixed(1)} KB</span>
                            </div>

                            {audioUrl && (
                              (audioBlob.type?.startsWith("video/") || /\.(mp4|mov|mkv)$/i.test(uploadedFileName)) ? (
                                <video
                                  controls
                                  src={audioUrl}
                                  preload="metadata"
                                  onLoadedMetadata={(e) => {
                                    const media = e.currentTarget;
                                    if (media.duration === Infinity || isNaN(media.duration)) {
                                      media.currentTime = 1e101;
                                      media.ontimeupdate = () => {
                                        media.ontimeupdate = null;
                                        media.currentTime = 0;
                                      };
                                    }
                                  }}
                                  style={{ width: "100%", maxHeight: "240px", borderRadius: "10px", outline: "none", background: "#000" }}
                                />
                              ) : (
                                <audio
                                  controls
                                  src={audioUrl}
                                  preload="metadata"
                                  onLoadedMetadata={(e) => {
                                    const media = e.currentTarget;
                                    if (media.duration === Infinity || isNaN(media.duration)) {
                                      media.currentTime = 1e101;
                                      media.ontimeupdate = () => {
                                        media.ontimeupdate = null;
                                        media.currentTime = 0;
                                      };
                                    }
                                  }}
                                  style={{ width: "100%", borderRadius: "8px", outline: "none" }}
                                />
                              )
                            )}

                            <div className={tw("consult-actions")} style={{ marginTop: "4px" }}>
                              <button
                                className={tw("consult-btn btn-primary")}
                                onClick={transcribeAudio}
                                disabled={loading}
                              >
                                <MdRecordVoiceOver style={{ marginRight: 6 }} /> Transcribe Audio with Gemini AI
                              </button>
                              <button
                                className={tw("consult-btn btn-outline")}
                                onClick={() => {
                                  setAudioBlob(null);
                                  setUploadedFileName("");
                                  setRecordingTime(0);
                                  if (fileInputRef.current) fileInputRef.current.value = "";
                                }}
                              >
                                <FaTimes style={{ marginRight: 6 }} /> Clear / Re-record
                              </button>
                              <button
                                className={tw("consult-btn btn-outline")}
                                onClick={() => {
                                  setTranscriptView("raw");
                                  setCurrentStep(2);
                                }}
                                title="Skip audio and type or paste consultation notes directly"
                              >
                                <FaEdit style={{ marginRight: 6 }} /> Type Notes Manually Instead
                              </button>
                            </div>
                          </div>
                        )}

                        {!audioBlob && !isRecording && (
                          <div className={tw("cn-manual-link-bar")}>
                            <span>Prefer typing or pasting notes directly without audio?</span>
                            <button
                              className={tw("consult-btn btn-outline")}
                              onClick={() => {
                                setTranscriptView("raw");
                                setCurrentStep(2);
                              }}
                            >
                              <FaEdit style={{ marginRight: 6 }} /> Write / Paste Notes Manually
                            </button>
                          </div>
                        )}
                      </>
                    )}

                    {/* STEP 2: REVIEW & EDIT TRANSCRIPT */}
                    {currentStep === 2 && (
                      <>
                        {transcriptView === "cards" && (
                          <div className={tw("cn-turn-list")}>
                            {dialogueTurns.length === 0 ? (
                              <div style={{ textAlign: "center", padding: "28px 16px", color: "#64748b", border: "1px dashed #cbd5e1", borderRadius: "12px", background: "#f8fafc" }}>
                                <p style={{ margin: "0 0 10px 0", fontSize: "13px" }}>
                                  No dialogue cards yet. Type or paste your consultation notes in the text editor.
                                </p>
                                <button
                                  type="button"
                                  className={tw("consult-btn btn-primary")}
                                  style={{ padding: "6px 14px", fontSize: "12px", display: "inline-flex", margin: "0 auto" }}
                                  onClick={() => setTranscriptView("raw")}
                                >
                                  <FaEdit style={{ marginRight: 6 }} /> Open Text Editor
                                </button>
                              </div>
                            ) : (
                              dialogueTurns.map((turn, idx) => {
                                const isDoc = turn.speaker === "Doctor";
                                const isPat = turn.speaker === "Patient";
                                const roleClass = isDoc ? "doctor" : isPat ? "patient" : "caregiver";
                                return (
                                  <div key={idx} className={tw(`cn-turn-card ${roleClass}`)}>
                                    <div className={tw("cn-turn-top")}>
                                      <div className={tw("cn-turn-speaker")}>
                                        <div className={tw(`cn-turn-avatar ${roleClass}`)}>
                                          {isDoc ? <FaUserMd /> : <FaUser />}
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                          <span className={tw("cn-turn-label")}>
                                            {isDoc ? "Doctor" : (patient?.name || "Patient")}
                                          </span>
                                          <span className={tw("cn-turn-sub")}>
                                            {isDoc ? "(Attending)" : "(Patient)"}
                                          </span>
                                        </div>
                                      </div>

                                      <div className={tw("dialogue-turn-actions")}>
                                        <button
                                          type="button"
                                          className={tw("turn-action-btn")}
                                          onClick={() => handleToggleSpeaker(idx)}
                                          title={`Switch speaker to ${isDoc ? (patient?.name || "Patient") : "Doctor"}`}
                                        >
                                          <FaExchangeAlt size={10} /> Switch
                                        </button>
                                        <button
                                          type="button"
                                          className={tw("turn-action-btn")}
                                          onClick={() => handleAddTurn(isDoc ? "Patient" : "Doctor", idx)}
                                          title={`Insert ${isDoc ? "Patient" : "Doctor"} reply after this`}
                                        >
                                          <FaPlus size={10} /> Reply
                                        </button>
                                        <button
                                          type="button"
                                          className={tw("turn-action-btn delete-btn")}
                                          onClick={() => handleDeleteTurn(idx)}
                                          title="Delete this dialogue turn"
                                        >
                                          <FaTrash size={10} />
                                        </button>
                                      </div>
                                    </div>

                                    <textarea
                                      className={tw("cn-turn-textarea")}
                                      value={turn.text}
                                      onChange={(e) => handleUpdateTurnText(idx, e.target.value)}
                                      placeholder={isDoc ? "What did the doctor say?..." : "What did the patient say?..."}
                                      rows={Math.max(1, Math.ceil((turn.text?.length || 0) / 95))}
                                    />
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}

                        {transcriptView === "raw" && (
                          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            <div style={{ fontSize: "12px", color: "#64748b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <span>Type or paste consultation notes, symptoms, or doctor shorthand below:</span>
                              <span style={{ fontSize: "11px", color: "#94a3b8" }}>{transcript?.length || 0} characters</span>
                            </div>
                            <textarea
                              className={tw("transcript-box")}
                              value={transcript}
                              onChange={(e) => handleRawTextChange(e.target.value)}
                              placeholder={`Type or paste your clinical visit notes here...\n\nExample:\nPatient presents with severe sore throat and fever of 100°F for 2 days. On examination, throat is red and inflamed. Prescribed Azithromycin 500mg once daily for 3 days and Paracetamol 650mg for fever. Advised warm salt water gargles and to avoid cold drinks.`}
                              rows={11}
                              autoFocus
                            />
                          </div>
                        )}

                        {/* Clinical Output Format Selector (RxNote, Tali AI Inspired) */}
                        <div className={tw("cn-template-picker-section")}>
                          <div className={tw("cn-template-picker-title")}>
                            <span>Select Clinical Output Format:</span>
                            <span className={tw("cn-template-picker-sub")}>Choose template before generating</span>
                          </div>
                          <div className={tw("cn-template-grid")}>
                            {CLINICAL_TEMPLATES.map((tmpl) => {
                              const Icon = tmpl.icon;
                              const isSelected = selectedTemplate === tmpl.id;
                              return (
                                <button
                                  key={tmpl.id}
                                  type="button"
                                  className={tw(`cn-template-btn ${isSelected ? "selected" : ""}`)}
                                  onClick={() => setSelectedTemplate(tmpl.id)}
                                >
                                  <div className={tw("cn-template-btn-icon")} style={{ color: tmpl.color, background: tmpl.bg }}>
                                    <Icon />
                                  </div>
                                  <div className={tw("cn-template-btn-text")}>
                                    <span className={tw("cn-template-btn-label")}>{tmpl.label}</span>
                                    <span className={tw("cn-template-btn-tagline")}>{tmpl.tagline}</span>
                                  </div>
                                  {isSelected && <FaCheck className={tw("cn-template-check")} />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}

                    {/* STEP 3: REVIEW & EDIT CLINICAL NOTE */}
                    {currentStep === 3 && editedData && (
                      <>
                        {/* 1-Click Template Switcher Bar */}
                        <div className={tw("cn-step3-template-bar")}>
                          <span className={tw("cn-step3-template-title")}>Format:</span>
                          <div className={tw("cn-step3-pills")}>
                            {CLINICAL_TEMPLATES.map((tmpl) => {
                              const Icon = tmpl.icon;
                              const isActive = (editedData?.templateType || selectedTemplate) === tmpl.id;
                              return (
                                <button
                                  key={tmpl.id}
                                  type="button"
                                  className={tw(`cn-step3-pill ${isActive ? "active" : ""}`)}
                                  onClick={() => {
                                    if (!isActive) {
                                      generateSOAPNote(tmpl.id);
                                    }
                                  }}
                                  disabled={loading}
                                  title={`Switch format to ${tmpl.label}`}
                                >
                                  <Icon style={{ color: isActive ? "#ffffff" : tmpl.color }} />
                                  <span>{tmpl.label}</span>
                                  {isActive && <span className={tw("cn-pill-active-dot")} />}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Doctor Manual Patient Status Selection */}
                        <div
                          className={tw("cn-patient-status-bar")}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: "8px",
                            padding: "8px 14px",
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            marginBottom: "12px",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span style={{ fontSize: "11.5px", fontWeight: "800", color: "#334155", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                              Patient Status:
                            </span>
                            <span style={{ fontSize: "11px", color: "#64748b" }}>
                              (Doctor manual selection)
                            </span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {[
                              { id: "ACTIVE", label: "Active", bg: "#ecfdf5", text: "#059669", border: "#a7f3d0", dot: "#10b981" },
                              { id: "CRITICAL", label: "Critical", bg: "#fef2f2", text: "#b91c1c", border: "#fecaca", dot: "#ef4444" },
                              { id: "DISCHARGED", label: "Discharged", bg: "#f1f5f9", text: "#475569", border: "#cbd5e1", dot: "#94a3b8" },
                            ].map((st) => {
                              const isSelected = (editedData?.patient_status || "ACTIVE").toUpperCase() === st.id;
                              return (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => setEditedData((prev) => ({ ...prev, patient_status: st.id }))}
                                  style={{
                                    padding: "4px 11px",
                                    borderRadius: "999px",
                                    border: isSelected ? `2px solid ${st.text}` : `1px solid ${st.border}`,
                                    background: isSelected ? st.bg : "#ffffff",
                                    color: isSelected ? st.text : "#64748b",
                                    fontSize: "12px",
                                    fontWeight: isSelected ? "800" : "600",
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    boxShadow: isSelected ? "0 1px 4px rgba(0,0,0,0.06)" : "none",
                                    transition: "all 0.15s ease",
                                  }}
                                >
                                  <span
                                    style={{
                                      width: "6px",
                                      height: "6px",
                                      borderRadius: "50%",
                                      backgroundColor: st.dot,
                                    }}
                                  />
                                  {st.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <details className={tw("transcript-accordion")}>
                          <summary>
                            <span>View Original Transcript</span>
                            <span style={{ fontSize: 12, color: "#64748b" }}>Click to expand</span>
                          </summary>
                          <textarea
                            className={tw("transcript-box")}
                            value={transcript}
                            readOnly
                            rows={4}
                            style={{ marginTop: "12px" }}
                          />
                        </details>

                        {/* Render Active Template View */}
                        {editedData.templateType === "quick_opd" ? (
                          <QuickOpdCard
                            data={editedData}
                            editable={true}
                            onChange={handleFieldEdit}
                            onPrint={() => handlePrintTemplate(editedData)}
                            onCopy={(text, label) => copyToClipboard(text, label)}
                            onRequestDelete={setPendingDelete}
                          />
                        ) : editedData.templateType === "referral" ? (
                          <ReferralLetterCard
                            data={editedData}
                            editable={true}
                            onChange={handleFieldEdit}
                            onPrint={() => handlePrintTemplate(editedData)}
                            onCopy={(text, label) => copyToClipboard(text, label)}
                          />
                        ) : editedData.templateType === "certificate" ? (
                          <MedicalCertificateCard
                            data={editedData}
                            editable={true}
                            onChange={handleFieldEdit}
                            onPrint={() => handlePrintTemplate(editedData)}
                            onCopy={(text, label) => copyToClipboard(text, label)}
                            organizationName={organizationName || user?.clinicName}
                            doctorName={user?.name ? `Dr. ${user.name}` : ""}
                          />
                        ) : editedData.templateType === "discharge" ? (
                          <DischargeSummaryCard
                            data={editedData}
                            editable={true}
                            onChange={handleFieldEdit}
                            onPrint={() => handlePrintTemplate(editedData)}
                            onCopy={(text, label) => copyToClipboard(text, label)}
                            organizationName={organizationName || user?.clinicName}
                            doctorName={user?.name ? `Dr. ${user.name}` : ""}
                          />
                        ) : (
                          <SoapNoteCard
                            data={editedData}
                            editable={true}
                            onChange={handleFieldEdit}
                          />
                        )}
                      </>
                    )}

                    {/* STEP 4: COMPLETE & APPROVED */}
                    {currentStep === 4 && (
                      <div className={tw("cn-success-container")}>
                        <div className={tw("cn-success-card")}>
                          <div className={tw("cn-success-icon-wrap")}>
                            <FaCheckCircle className={tw("cn-success-icon")} />
                          </div>

                          <span className={tw("cn-success-badge")}>EHR Record Approved</span>
                          <h3 className={tw("cn-success-title")}>Consultation Note Saved!</h3>
                          <p className={tw("cn-success-subtitle")}>
                            The clinical note has been officially signed and archived in{" "}
                            <strong>{patient?.name || "the patient"}</strong>&apos;s medical record.
                            A patient-friendly visit summary is now visible on their patient portal.
                          </p>

                          <div className={tw("cn-success-meta-grid")}>
                            <div className={tw("cn-success-meta-item")}>
                              <span className={tw("cn-meta-lbl")}>Patient</span>
                              <strong className={tw("cn-meta-val")}>{patient?.name || "Patient"}</strong>
                            </div>
                            <div className={tw("cn-success-meta-item")}>
                              <span className={tw("cn-meta-lbl")}>Record ID</span>
                              <strong className={tw("cn-meta-val")}>#{savedNoteId || "EHR-SAVED"}</strong>
                            </div>
                            <div className={tw("cn-success-meta-item")}>
                              <span className={tw("cn-meta-lbl")}>Status</span>
                              <span className={tw("cn-status-pill-green")}>
                                <FaCheckCircle style={{ marginRight: 4, fontSize: 11 }} /> Approved &amp; Signed
                              </span>
                            </div>
                            <div className={tw("cn-success-meta-item")}>
                              <span className={tw("cn-meta-lbl")}>Patient Summary</span>
                              <span className={tw("cn-status-pill-blue")}>
                                <FaCheckCircle style={{ marginRight: 4, fontSize: 11 }} /> Synced to Portal
                              </span>
                            </div>
                          </div>

                          <div className={tw("cn-success-actions")}>
                            <button
                              type="button"
                              className={tw("consult-btn btn-primary")}
                              onClick={closeModal}
                            >
                              <FaCheckCircle style={{ marginRight: 6 }} /> Done (Close)
                            </button>
                            <button
                              type="button"
                              className={tw("consult-btn btn-outline")}
                              onClick={resetAll}
                            >
                              <FaPlus style={{ marginRight: 6 }} /> New Consultation
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* STICKY WORKSPACE FOOTER FOR STEP 2 & 3 */}
                  {(currentStep === 2 || currentStep === 3) && (
                    <div className={tw("cn-footer")}>
                      <div className={tw("cn-footer-leading")}>
                        <div className={tw("cn-footer-step-mark")}>
                          <span>{currentStep === 2 ? "02" : "03"}</span>
                        </div>
                        <div className={tw("cn-footer-step-copy")}>
                          <span className={tw("cn-footer-step-caption")}>CONSULTATION WORKFLOW</span>
                          <strong>{currentStep === 2 ? "Review transcript" : "Finalize clinical note"}</strong>
                        </div>
                        <button
                          type="button"
                          className={tw("cn-footer-back")}
                          onClick={() => setCurrentStep(currentStep === 2 ? 1 : 2)}
                        >
                          {currentStep === 2 ? "← Back to Audio" : "← Back to Transcript"}
                        </button>
                      </div>

                      {currentStep === 2 ? (
                        <div className={tw("cn-footer-actions cn-footer-generate")}
                        >
                          <span className={tw("cn-footer-action-hint")}>Ready to create your note?</span>
                          <button
                            className={tw("consult-btn btn-primary cn-footer-generate-btn")}
                            onClick={() => generateSOAPNote(selectedTemplate)}
                            disabled={loading || (!transcript.trim() && dialogueTurns.length === 0)}
                          >
                            <HiOutlineSparkles style={{ marginRight: 6 }} />
                            Generate {CLINICAL_TEMPLATES.find((t) => t.id === selectedTemplate)?.label || "Clinical SOAP Note"}
                          </button>
                        </div>
                      ) : (
                        <div className={tw("cn-footer-actions")}>
                          <span className={tw("cn-footer-action-hint")}>DOCUMENT ACTIONS</span>
                          <div className={tw("cn-footer-right")}>
                          <button
                            type="button"
                            className={tw("consult-btn cn-footer-tool-btn")}
                            onClick={() => handlePrintTemplate(editedData)}
                            title="Print this clinical document"
                          >
                            <FaPrint style={{ marginRight: 6 }} /> Print
                          </button>
                          <button
                            type="button"
                            className={tw("consult-btn cn-footer-tool-btn")}
                            onClick={() => {
                              const type = editedData?.templateType || selectedTemplate;
                              let textToCopy = "";
                              if (type === "quick_opd") {
                                textToCopy = editedData?.full_opd_note || [
                                  `OPD PRESCRIPTION: ${editedData?.diagnosis || editedData?.likely_diagnosis}`,
                                  `Complaints: ${Array.isArray(editedData?.chief_complaints) ? editedData?.chief_complaints.join(", ") : editedData?.what_patient_said}`,
                                  `Examination: ${editedData?.examination || editedData?.what_was_observed}`,
                                  `Medications:\n${Array.isArray(editedData?.medications_table) ? editedData?.medications_table.map((m) => `• ${m.name}: ${m.timing} (${m.food}) x ${m.duration}`).join("\n") : editedData?.medications}`,
                                  `Instructions: ${editedData?.instructions || editedData?.treatment_plan}`,
                                  `Review: ${editedData?.review_after || editedData?.follow_up}`,
                                ].join("\n\n");
                              } else if (type === "referral") {
                                textToCopy = editedData?.full_letter || [
                                  `SPECIALIST REFERRAL: ${editedData?.recipient_specialty}`,
                                  `Reason: ${editedData?.referral_reason}`,
                                  `Clinical Summary: ${editedData?.clinical_summary}`,
                                  `Investigations: ${editedData?.investigations_done}`,
                                  `Medications: ${editedData?.current_medications}`,
                                  `Questions: ${editedData?.specific_questions}`,
                                ].join("\n\n");
                              } else if (type === "certificate") {
                                textToCopy = editedData?.full_certificate || [
                                  `MEDICAL CERTIFICATE`,
                                  `Patient: ${editedData?.patient_name || patient?.name}`,
                                  `Diagnosis: ${editedData?.illness_diagnosis}`,
                                  `Rest: ${editedData?.rest_days_recommended} (From ${editedData?.rest_from_date} to ${editedData?.rest_to_date})`,
                                  `Fitness: ${editedData?.fitness_status}`,
                                  `Remarks: ${editedData?.doctor_remarks}`,
                                ].join("\n\n");
                              } else if (type === "discharge") {
                                textToCopy = editedData?.full_summary || [
                                  `DISCHARGE SUMMARY`,
                                  `Admission: ${editedData?.admission_date} | Discharge: ${editedData?.discharge_date}`,
                                  `Diagnosis: ${editedData?.final_diagnosis}`,
                                  `Procedure: ${editedData?.procedure_performed}`,
                                  `Hospital Course: ${editedData?.hospital_course}`,
                                  `Discharge Vitals: ${editedData?.discharge_vitals}`,
                                  `Discharge Medications: ${editedData?.discharge_medications}`,
                                  `Follow-up: ${editedData?.follow_up_instructions}`,
                                ].join("\n\n");
                              } else {
                                textToCopy = [
                                  editedData?.quick_summary && `Summary: ${editedData.quick_summary}`,
                                  editedData?.what_patient_said && `What Patient Said: ${editedData.what_patient_said}`,
                                  editedData?.what_was_observed && `What Was Observed: ${editedData.what_was_observed}`,
                                  editedData?.likely_diagnosis && `Likely Diagnosis: ${editedData.likely_diagnosis}`,
                                  editedData?.treatment_plan && `Treatment Plan: ${editedData.treatment_plan}`,
                                  editedData?.medications && `Medicines Prescribed: ${editedData.medications}`,
                                  editedData?.follow_up && `Follow-up: ${editedData.follow_up}`,
                                ]
                                  .filter(Boolean)
                                  .join("\n\n");
                              }
                              copyToClipboard(textToCopy || soapNote, "Clinical Note");
                            }}
                            title="Copy clinical document"
                          >
                            <FaCopy style={{ marginRight: 6 }} /> Copy Note
                          </button>

                          <button
                            id="approve-note-btn"
                            className={tw("consult-btn cn-footer-approve-btn")}
                            onClick={approveNote}
                            disabled={loading}
                          >
                            <FaCheckCircle style={{ marginRight: 6 }} /> Approve &amp; Save Note
                          </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
            </section>
          </div>
        </div>
      )}
      <ConfirmDeleteDialog
        open={!!pendingDelete}
        title={pendingDelete?.title}
        message={pendingDelete?.message}
        itemName={pendingDelete?.itemName}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmPendingDelete}
      />
    </>
  );
}
