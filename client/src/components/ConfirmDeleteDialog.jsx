import { FaTimes, FaTrash } from "react-icons/fa";
import { tw } from "../utils/cssUtilities.js";

export default function ConfirmDeleteDialog({
  open,
  title = "Delete this item?",
  message = "Please confirm before permanently removing this item.",
  itemName,
  onCancel,
  onConfirm,
  busy = false,
  confirmLabel = "Delete",
}) {
  if (!open) return null;

  return (
    <div className={tw("patient-modal-overlay")} onClick={() => !busy && onCancel?.()}>
      <section
        className={tw("patient-modal-card")}
        style={{ maxWidth: "460px" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className={tw("patient-modal-header")}>
          <div>
            <h3 id="confirm-delete-title">{title}</h3>
            <p>{message}</p>
          </div>
          <button
            type="button"
            className={tw("patient-modal-close-btn")}
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
          >
            <FaTimes />
          </button>
        </header>
        <div className={tw("patient-modal-body")}>
          <p style={{ margin: 0, fontSize: "14px", color: "#334155", lineHeight: 1.55 }}>
            Are you sure you want to delete{itemName ? <> <strong style={{ color: "#0f172a" }}>{itemName}</strong></> : " this item"}?
          </p>
        </div>
        <footer className={tw("patient-modal-footer")}>
          <button type="button" className={tw("modal-cancel-btn")} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={tw("btn-danger")}
            style={{ padding: "10px 20px", display: "inline-flex", alignItems: "center", gap: "8px" }}
            onClick={onConfirm}
            disabled={busy}
          >
            <FaTrash /> {busy ? "Deleting..." : confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}
