import CategoryBadge from "./CategoryBadge";
import { canBook, getEventStatus } from "../lib/events";
import { dateParts, formatPrice } from "../lib/format";

const BOOK_LABEL = { sold_out: "Sold out", started: "Already started" };
const NOTE_STYLE = { sold_out: "text-danger", started: "text-muted", few_left: "text-accent", available: "text-ok" };

function seatsNote(status, seats) {
  if (status === "sold_out") return "No seats left";
  if (status === "started") return "Event has started";
  if (status === "few_left") return `Only ${seats} left`;
  return `${seats} seats left`;
}

const adminButton =
  "rounded-lg border border-line px-2.5 py-1 text-xs text-muted transition hover:border-accent hover:text-white";

/** A ticket-shaped event card: details on the left, a perforated stub with price and actions on the right. */
export default function EventCard({ event, isAdmin = false, onBook, onEdit, onDelete, onAddSeats }) {
  const status = getEventStatus(event);
  const { weekday, day, month, time } = dateParts(event.date);

  return (
    <article className="relative flex flex-col rounded-2xl border border-line bg-panel transition-colors hover:border-accent/50 sm:flex-row">
      <div className="flex flex-1 gap-4 p-5">
        <div
          className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-panel-2"
          aria-hidden="true"
        >
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">{month}</span>
          <span className="text-2xl font-bold leading-none">{day}</span>
        </div>
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <CategoryBadge category={event.category} />
            <span className="font-mono text-xs text-muted">{event.event_code}</span>
          </div>
          <h3 className="truncate text-lg font-semibold">{event.name}</h3>
          <p className="text-sm text-muted">{event.venue}</p>
          <p className="mt-1 text-sm text-muted">
            {weekday} · {time}
          </p>
        </div>
      </div>

      {/* Perforation with notches: horizontal on mobile, vertical from sm up. */}
      <div
        className="relative h-0 border-t-2 border-dashed border-line sm:h-auto sm:w-0 sm:border-l-2 sm:border-t-0"
        aria-hidden="true"
      >
        <span className="absolute left-0 top-0 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" />
        <span className="absolute left-full top-0 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink sm:left-0 sm:top-full" />
      </div>

      <div className="flex flex-col justify-between gap-3 p-5 sm:w-56">
        <div>
          <p className="text-2xl font-bold">{formatPrice(event.price)}</p>
          <p className="text-xs text-muted">per ticket</p>
          <p className={`mt-1 text-sm font-medium ${NOTE_STYLE[status]}`}>{seatsNote(status, event.seats_available)}</p>
        </div>

        <button
          type="button"
          disabled={!canBook(event)}
          onClick={() => onBook?.(event)}
          className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-panel-2 disabled:text-muted"
        >
          {BOOK_LABEL[status] ?? "Book tickets"}
        </button>

        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={adminButton} onClick={() => onEdit?.(event)}>
              Edit
            </button>
            <button type="button" className={adminButton} onClick={() => onAddSeats?.(event)}>
              Add seats
            </button>
            <button type="button" className={`${adminButton} hover:border-danger hover:text-danger`} onClick={() => onDelete?.(event)}>
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
