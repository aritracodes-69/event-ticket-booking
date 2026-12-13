import { useState } from "react";
import Modal from "./Modal";
import { CATEGORIES } from "../lib/events";
import { localInputToIso, toLocalInput } from "../lib/format";
import { ghostButton, inputClass, labelClass, primaryButton } from "./ui";

const EMPTY = { event_code: "", name: "", venue: "", category: CATEGORIES[0], date: "", price: "", seats_available: "" };
const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Create (no `event`) or edit (with `event`) form for admins.
 * `onSubmit(payload)` should reject with an Error to show its message here.
 * Seats are only entered when creating; afterwards they change through bookings and "Add seats".
 */
export default function EventFormModal({ event, onClose, onSubmit }) {
  const editing = Boolean(event);
  const [form, setForm] = useState(() =>
    editing
      ? {
          event_code: event.event_code,
          name: event.name,
          venue: event.venue,
          category: event.category,
          date: toLocalInput(event.date),
          price: String(event.price),
          seats_available: "",
        }
      : EMPTY,
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const bind = (key) => ({
    id: `event-${key}`,
    value: form[key],
    onChange: (changeEvent) => setForm({ ...form, [key]: changeEvent.target.value }),
  });

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    setError("");
    const payload = {
      event_code: form.event_code.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      date: localInputToIso(form.date),
      price: Number(form.price),
    };
    if (!editing) payload.seats_available = Number.parseInt(form.seats_available, 10);

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const field = (key, label, inputProps) => (
    <div>
      <label htmlFor={`event-${key}`} className={labelClass}>
        {label}
      </label>
      <input required className={inputClass} {...bind(key)} {...inputProps} />
    </div>
  );

  return (
    <Modal title={editing ? "Edit event" : "New event"} onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {field("event_code", "Event code", { type: "text", maxLength: 30, placeholder: "e.g. CON-2026-001" })}
          {field("name", "Name", { type: "text", maxLength: 150 })}
          {field("venue", "Venue", { type: "text", maxLength: 150 })}
          <div>
            <label htmlFor="event-category" className={labelClass}>
              Category
            </label>
            <select id="event-category" className={inputClass} {...bind("category")}>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {capitalise(category)}
                </option>
              ))}
            </select>
          </div>
          {field("date", "Date & time", { type: "datetime-local" })}
          {field("price", "Price", { type: "number", min: 0, step: "0.01", placeholder: "0.00" })}
          {!editing && field("seats_available", "Seats available", { type: "number", min: 0, step: 1 })}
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
            {submitting ? "Saving…" : editing ? "Save changes" : "Create event"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
