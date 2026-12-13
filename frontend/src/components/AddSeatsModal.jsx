import { useState } from "react";
import Modal from "./Modal";
import { ghostButton, inputClass, labelClass, primaryButton } from "./ui";

/** Admin: add seats to an event. `onSubmit(seats)` should reject with an Error to show its message. */
export default function AddSeatsModal({ event, onClose, onSubmit }) {
  const [seats, setSeats] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(Number.parseInt(seats, 10));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Add seats" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-muted">
          {event.name} currently has {event.seats_available} seats available.
        </p>
        <div>
          <label htmlFor="seats-to-add" className={labelClass}>
            Seats to add
          </label>
          <input
            id="seats-to-add"
            type="number"
            required
            min={1}
            step={1}
            className={inputClass}
            value={seats}
            onChange={(changeEvent) => setSeats(changeEvent.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button type="button" className={ghostButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={submitting} className={primaryButton}>
            {submitting ? "Adding…" : "Add seats"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
