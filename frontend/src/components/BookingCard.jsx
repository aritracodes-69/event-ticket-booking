import { formatDateTime, formatPrice } from "../lib/format";
import { dangerOutline } from "./ui";

const STATUS_STYLE = { confirmed: "bg-ok/15 text-ok", cancelled: "bg-slate-500/15 text-muted" };

export default function BookingCard({ booking, onCancel }) {
  const cancelled = booking.status === "cancelled";

  return (
    <article
      aria-label={`Booking for ${booking.event_name}`}
      className={`flex flex-col gap-4 rounded-2xl border border-line bg-panel p-5 sm:flex-row sm:items-center sm:justify-between ${
        cancelled ? "opacity-70" : ""
      }`}
    >
      <div className="min-w-0">
        <div className="mb-1 flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[booking.status]}`}>
            {booking.status}
          </span>
          <span className="font-mono text-xs text-muted">{booking.event_code}</span>
        </div>
        <h3 className="truncate text-lg font-semibold">{booking.event_name}</h3>
        <p className="text-sm text-muted">{booking.venue}</p>
        <p className="text-sm text-muted">
          {booking.event_date ? formatDateTime(booking.event_date) : "This event is no longer listed"}
        </p>
      </div>

      <div className="flex flex-col items-start gap-1.5 sm:items-end">
        <p className="text-sm text-muted">
          {booking.tickets} &times; {formatPrice(booking.price_per_ticket)}
        </p>
        <p className="text-xl font-bold">{formatPrice(booking.total_price)}</p>
        <p className="text-xs text-muted">Booked {formatDateTime(booking.booked_at)}</p>
        {booking.can_cancel ? (
          <button type="button" className={`${dangerOutline} mt-1`} onClick={() => onCancel(booking)}>
            Cancel booking
          </button>
        ) : (
          booking.status === "confirmed" && (
            <p className="text-xs text-muted">Can’t be cancelled once the event has started</p>
          )
        )}
      </div>
    </article>
  );
}
