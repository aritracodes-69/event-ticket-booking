import Modal from "./Modal";
import { dangerButton, ghostButton, primaryButton } from "./ui";

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirm",
  dismissLabel = "Cancel",
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-muted">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" className={ghostButton} onClick={onClose}>
          {dismissLabel}
        </button>
        <button type="button" disabled={busy} onClick={onConfirm} className={danger ? dangerButton : primaryButton}>
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
