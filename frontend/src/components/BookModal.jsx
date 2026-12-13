import { useState } from "react";
import Modal from "./Modal";
import { formatPrice } from "../lib/format";

const stepper =
  "grid size-10 place-items-center rounded-xl border border-line text-xl transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40";

/** Choose how many tickets to book. `onConfirm(quantity)` should reject with an Error to show a message here. */
export default function BookModal({ event, onClose, onConfirm }) {
  const maxTickets = event.seats_available;
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const total = Math.round(event.price * quantity * 100) / 100;

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await onConfirm(quantity);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Book tickets" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <p className="font-semibold">{event.name}</p>
          <p className="text-sm text-muted">{event.venue}</p>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">Tickets ({maxTickets} left)</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease tickets"
              className={stepper}
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => q - 1)}
            >
              &minus;
            </button>
            <output data-testid="quantity" aria-live="polite" className="w-8 text-center text-xl font-semibold">
              {quantity}
            </output>
            <button
              type="button"
              aria-label="Increase tickets"
              className={stepper}
              disabled={quantity >= maxTickets}
              onClick={() => setQuantity((q) => q + 1)}
            >
              +
            </button>
          </div>
        </div>

        <div className="flex items-baseline justify-between border-t border-dashed border-line pt-4">
          <span className="text-sm text-muted">
            {quantity} &times; {formatPrice(event.price)}
          </span>
          <span>
            <span className="mr-2 text-sm text-muted">Total</span>
            <strong data-testid="total" className="text-2xl">
              {formatPrice(total)}
            </strong>
          </span>
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-line px-4 py-2.5 text-sm transition hover:bg-panel-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-60"
          >
            {submitting ? "Booking…" : "Confirm booking"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
