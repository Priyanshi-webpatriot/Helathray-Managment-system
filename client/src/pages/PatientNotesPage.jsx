import "../styles/patientDoctors.css";
import { tw } from "../utils/cssUtilities.js";
import PatientNoteCard from "../components/PatientNoteCard";

export default function PatientNotesPage() {
  return (
    <div className={tw("patient-web-container")} style={{ padding: "48px 28px 60px 28px" }}>
      <PatientNoteCard isDedicatedPage={true} />
    </div>
  );
}
