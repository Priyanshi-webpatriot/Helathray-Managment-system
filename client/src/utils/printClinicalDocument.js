import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ClinicalDocumentView from "../components/ClinicalDocumentView";
import consultationCss from "../styles/consultation.css?inline";

const OFFICIAL_TYPES = new Set(["certificate", "referral", "discharge", "quick_opd"]);

export function printClinicalDocument(note, data) {
  const type = data?.templateType;
  if (!OFFICIAL_TYPES.has(type)) return false;

  const patient = note?.patient || {};
  const doctor = note?.doctor || {};
  const patientName = patient.name || data.patient_name || data._patient?.name || "Patient";
  const titleByType = {
    certificate: "Medical Certificate",
    referral: "Specialist Referral Letter",
    discharge: "Discharge Summary",
    quick_opd: "OPD Prescription",
  };
  const document = renderToStaticMarkup(
    React.createElement(ClinicalDocumentView, {
      data,
      patient,
      doctor,
      organizationName: doctor.organization?.name || doctor.clinicName,
    }),
  );
  const win = window.open("", "_blank", "width=850,height=900");
  if (!win) return false;

  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${titleByType[type]} - ${patientName}</title><style>${consultationCss}
    @page { size: A4; margin: 14mm; }
    html, body { margin: 0; padding: 0; background: #fff !important; }
    #clinical-print-root, #clinical-print-root * { box-sizing: border-box; }
    #clinical-print-root { width: 100%; min-width: 0; overflow-wrap: anywhere; }
    #clinical-print-root .clinical-paper, #clinical-print-root .discharge-document { width: 100%; max-width: none; min-height: 0; margin: 0; padding: 0; border-radius: 0; box-shadow: none; }
    #clinical-print-root .clinical-paper--certificate { padding: 22px 12px; }
    #clinical-print-root .discharge-document { padding: 22px 12px; }
    #clinical-print-root .certificate-brandline > div { min-width: 0; }
    #clinical-print-root .certificate-serial { max-width: 110px; white-space: normal; overflow-wrap: anywhere; text-align: right; }
    #clinical-print-root .certificate-signatures > div { min-width: 0; overflow-wrap: anywhere; }
    #clinical-print-root .discharge-identity { min-width: 0; }
    #clinical-print-root .discharge-issued { min-width: 0; max-width: 145px; overflow-wrap: anywhere; }
    #clinical-print-root .discharge-issued strong { overflow-wrap: anywhere; }
    #clinical-print-root .paper-entry, #clinical-print-root .discharge-section, #clinical-print-root .certificate-diagnosis, #clinical-print-root .certificate-leave-line, #clinical-print-root .discharge-diagnosis { break-inside: avoid; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style></head><body><main id="clinical-print-root">${document}</main><script>window.onload=()=>window.print();</script></body></html>`);
  win.document.close();
  return true;
}
