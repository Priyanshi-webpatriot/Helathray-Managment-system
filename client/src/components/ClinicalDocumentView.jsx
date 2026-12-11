import React from "react";
import "../styles/consultation.css";
import { FaCertificate, FaHospital, FaBolt, FaPaperPlane } from "react-icons/fa";

export default function ClinicalDocumentView({ data = {}, patient = {}, doctor = {}, organizationName }) {
  const type = data.templateType;
  const org = organizationName || doctor?.organization?.name || doctor?.clinicName || "";
  const patientName = data.patient_name || patient?.name || data._patient?.name || "Patient";
  const doctorName = doctor?.name ? `Dr. ${doctor.name}` : "Attending clinician";
  const Field = ({ title, children }) => <section className="paper-entry"><h3>{title}</h3><p>{children || "—"}</p></section>;

  if (type === "certificate") return <article className="clinical-paper clinical-paper--certificate">
    <header className="certificate-brandline"><span className="certificate-emblem"><FaCertificate /></span><div>{org && <h2>{org}</h2>}<p>Clinical services · Medical documentation</p></div><span className="certificate-serial">MEDICAL RECORD</span></header>
    <div className="certificate-titlebar"><span>DOCUMENT</span><h1>Medical Certificate</h1><p>Certificate of examination and recommended medical leave</p></div>
    <p className="certificate-statement">This is to certify that <strong>{patientName}</strong>, aged <strong>{patient?.age || "—"}</strong>, was examined and is receiving medical care for the condition described below.</p>
    <div className="certificate-diagnosis"><span>CLINICAL IMPRESSION</span><strong>{data.illness_diagnosis || data.likely_diagnosis || "—"}</strong></div>
    <div className="certificate-leave-line"><div><span>RECOMMENDED REST</span><strong>{data.rest_days_recommended || "3 Days"}</strong></div><div><span>FROM</span><strong>{data.rest_from_date || "Today"}</strong></div><div><span>THROUGH</span><strong>{data.rest_to_date || "—"}</strong></div></div>
    <div className="certificate-status"><span>FITNESS / WORK STATUS</span><p>{data.fitness_status || "Unfit for work/classes during the above period."}</p></div>
    <div className="certificate-remarks"><span>CLINICAL ADVICE</span><p>{data.doctor_remarks || data.treatment_plan || "—"}</p></div>
    <p className="certificate-purpose">Issued at the request of the patient / guardian for presentation to the relevant employer or institution.</p>
    <div className="certificate-signatures"><div><span>Patient / Guardian</span><small>Signature</small></div><div><span>{doctorName}</span><small>Signature · Registration number · Seal</small></div></div>
  </article>;

  if (type === "discharge") return <article className="discharge-document">
    <header className="discharge-masthead"><div className="discharge-symbol"><FaHospital /></div><div className="discharge-identity"><span>CARE TRANSITION DOCUMENT</span>{org && <h2>{org}</h2>}<p>Discharge summary</p></div><div className="discharge-issued"><span>DISCHARGE DATE</span><strong>{data.discharge_date || "Today"}</strong></div></header>
    <div className="discharge-patient"><div><span>PATIENT</span><strong>{patientName}</strong><small>Age / Gender: {patient?.age || "—"} / {patient?.gender || "—"}</small></div><div><span>ADMISSION</span><strong>{data.admission_date || "—"}</strong></div><div><span>DISCHARGED</span><strong>{data.discharge_date || "Today"}</strong></div></div>
    {data.quick_summary && <p className="discharge-overview">{data.quick_summary}</p>}
    <section className="discharge-diagnosis"><span>FINAL DIAGNOSIS</span><strong>{data.final_diagnosis || data.likely_diagnosis || "—"}</strong></section>
    <div className="discharge-grid"><Field title="Procedure / management">{data.procedure_performed}</Field><Field title="Hospital course and response">{data.hospital_course || data.what_patient_said}</Field><Field title="Condition and vitals at discharge">{data.discharge_vitals || data.what_was_observed}</Field><Field title="Discharge medications">{data.discharge_medications || data.medications}</Field><Field title="Diet and home care">{data.diet_lifestyle_advice || data.treatment_plan}</Field></div>
    <section className="discharge-warning"><div><FaBolt /><h3>When to seek urgent care</h3></div><p>{data.emergency_red_flags || (Array.isArray(data.warning_signs) ? data.warning_signs.join(", ") : "Severe recurrence of symptoms.")}</p></section>
    <Field title="Follow-up plan">{data.follow_up_instructions || data.follow_up}</Field>
    <footer className="discharge-footer"><span>Prepared by {doctorName}</span><span>Keep this summary for your next visit</span></footer>
  </article>;

  if (type === "referral") return <article className="clinical-paper clinical-paper--referral">
    <header className="paper-masthead"><div><span className="paper-kicker">CLINICAL CORRESPONDENCE</span>{org && <h2>{org}</h2>}<p>Specialist referral</p></div><div className="paper-priority">{data.referral_urgency || "Routine"} priority</div></header>
    <div className="paper-letter-address"><div><span>TO</span><strong>{data.recipient_specialty || "Specialist Consultant"}</strong></div><div className="paper-date-line">{new Date().toLocaleDateString("en-IN")}</div></div>
    <div className="paper-patient-line"><strong>Re: {patientName}</strong><span>Age: {patient?.age || "—"}</span><span>Gender: {patient?.gender || "—"}</span></div>
    <p className="paper-salutation">Dear Colleague,</p><Field title="Reason for referral">{data.referral_reason || "Specialist evaluation and management."}</Field><Field title="Clinical history and presentation">{data.clinical_summary || data.what_patient_said}</Field>
    <div className="paper-columns"><Field title="Investigations and observations">{data.investigations_done || data.what_was_observed}</Field><Field title="Current medications">{data.current_medications || data.medications}</Field></div><Field title="Provisional diagnosis">{data.provisional_diagnosis || data.likely_diagnosis}</Field><Field title="Question for the specialist">{data.specific_questions || "Specialist clinical review and management advice."}</Field>
    <p className="paper-closing">Thank you for assessing this patient and advising on further management.</p><div className="paper-signature"><strong>{doctorName}</strong><span>Signature and clinic stamp</span></div>
  </article>;

  if (type === "quick_opd") return <article className="clinical-paper clinical-paper--opd">
    <header className="paper-masthead"><div><span className="paper-kicker">OUTPATIENT DEPARTMENT</span>{org && <h2>{org}</h2>}<p>Clinical prescription</p></div><div className="paper-masthead-mark">Rx</div></header>
    <div className="paper-patient-line"><strong>{patientName}</strong><span>Age: {patient?.age || "—"}</span><span>Gender: {patient?.gender || "—"}</span></div>
    <div className="paper-columns"><Field title="Chief complaints">{Array.isArray(data.chief_complaints) ? data.chief_complaints.join("; ") : data.chief_complaints || data.what_patient_said}</Field><Field title="Clinical diagnosis">{data.diagnosis || data.likely_diagnosis}</Field></div><Field title="Examination and vitals">{data.examination || data.what_was_observed}</Field>
    <section className="paper-entry paper-prescription"><h3>Medicines and dosage</h3>{Array.isArray(data.medications_table) && data.medications_table.length ? <div className="paper-table-scroll"><table className="paper-rx-table"><thead><tr><th>#</th><th>Medicine</th><th>Timing</th><th>Meal relation</th><th>Duration</th></tr></thead><tbody>{data.medications_table.map((m,i)=><tr key={i}><td>{i+1}</td><td>{m.name}</td><td>{m.timing}</td><td>{m.food}</td><td>{m.duration}</td></tr>)}</tbody></table></div> : <p>{data.medications || "No medicines prescribed."}</p>}</section>
    <div className="paper-columns"><Field title="Instructions and advice">{data.instructions || data.treatment_plan}</Field><Field title="Review / follow-up">{data.review_after || data.follow_up}</Field></div>
  </article>;
  return null;
}
