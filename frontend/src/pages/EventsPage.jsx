import { useEffect, useState } from "react";
import { api } from "../api/client";
import AddSeatsModal from "../components/AddSeatsModal";
import BookModal from "../components/BookModal";
import ConfirmDialog from "../components/ConfirmDialog";
import EventCard from "../components/EventCard";
import EventFilters, { EMPTY_FILTERS } from "../components/EventFilters";
import EventFormModal from "../components/EventFormModal";
import { ghostButton, primaryButton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { buildFilterParams, hasActiveFilters } from "../lib/events";

const DEBOUNCE_MS = 300;

export default function EventsPage() {
  const toast = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [applied, setApplied] = useState(EMPTY_FILTERS); // debounced copy that drives the request
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [bookTarget, setBookTarget] = useState(null);
  const [formTarget, setFormTarget] = useState(null); // null | "new" | an event being edited
  const [seatsTarget, setSeatsTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const reload = () => setReloadCount((count) => count + 1);
  const active = hasActiveFilters(filters);

  useEffect(() => {
    const timer = setTimeout(() => setApplied(filters), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [filters]);

  useEffect(() => {
    let ignore = false; // drop answers from outdated requests
    setLoading(true);
    const request = hasActiveFilters(applied) ? api.searchEvents(buildFilterParams(applied)) : api.listEvents();
    request
      .then((data) => {
        if (ignore) return;
        setEvents(data);
        setError("");
      })
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [applied, reloadCount]);

  async function handleBook(quantity) {
    try {
      await api.bookEvent(bookTarget.id, quantity);
      toast(`Booked ${quantity} ticket${quantity > 1 ? "s" : ""} for ${bookTarget.name}`);
      setBookTarget(null);
      reload();
    } catch (err) {
      reload(); // seats may have changed; refresh so the numbers are right
      throw err; // BookModal shows the message
    }
  }

  async function handleSave(payload) {
    if (formTarget === "new") {
      await api.createEvent(payload);
      toast(`Created ${payload.name}`);
    } else {
      await api.updateEvent(formTarget.id, payload);
      toast(`Updated ${payload.name}`);
    }
    setFormTarget(null);
    reload();
  }

  async function handleAddSeats(seats) {
    await api.addSeats(seatsTarget.id, seats);
    toast(`Added ${seats} seat${seats > 1 ? "s" : ""} to ${seatsTarget.name}`);
    setSeatsTarget(null);
    reload();
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await api.deleteEvent(deleteTarget.id);
      toast(`Deleted ${deleteTarget.name}`);
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
      reload();
    }
  }

  // Keep the booking modal in sync with refreshed seat counts.
  const liveTarget = bookTarget ? (events.find((event) => event.id === bookTarget.id) ?? bookTarget) : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Upcoming events</h1>
          <p className="text-muted">Find your next night out.</p>
        </div>
        {isAdmin && (
          <button type="button" className={primaryButton} onClick={() => setFormTarget("new")}>
            New event
          </button>
        )}
      </header>

      <EventFilters
        filters={filters}
        active={active}
        onChange={setFilters}
        onReset={() => {
          setFilters(EMPTY_FILTERS);
          setApplied(EMPTY_FILTERS);
        }}
      />

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
          <span>{error}</span>
          <button type="button" className={`${ghostButton} !py-1.5`} onClick={reload}>
            Retry
          </button>
        </div>
      )}

      {loading && events.length === 0 ? (
        <div className="space-y-4" aria-label="Loading events">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-36 animate-pulse rounded-2xl border border-line bg-panel" />
          ))}
        </div>
      ) : events.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <p className="text-lg font-semibold">{active ? "No events match your filters" : "No upcoming events yet"}</p>
          <p className="mt-1 text-sm text-muted">
            {active ? "Try widening your search." : isAdmin ? "Use “New event” to add the first one." : "Check back soon."}
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted">
            {events.length} event{events.length === 1 ? "" : "s"}
          </p>
          <div aria-busy={loading} className={`grid gap-4 transition-opacity ${loading ? "opacity-60" : ""}`}>
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isAdmin={isAdmin}
                onBook={setBookTarget}
                onEdit={setFormTarget}
                onAddSeats={setSeatsTarget}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
        </>
      )}

      {liveTarget && <BookModal event={liveTarget} onClose={() => setBookTarget(null)} onConfirm={handleBook} />}

      {isAdmin && formTarget && (
        <EventFormModal
          event={formTarget === "new" ? undefined : formTarget}
          onClose={() => setFormTarget(null)}
          onSubmit={handleSave}
        />
      )}
      {isAdmin && seatsTarget && (
        <AddSeatsModal event={seatsTarget} onClose={() => setSeatsTarget(null)} onSubmit={handleAddSeats} />
      )}
      {isAdmin && deleteTarget && (
        <ConfirmDialog
          title="Delete this event?"
          message={`${deleteTarget.name} will be removed permanently. Events with confirmed bookings cannot be deleted.`}
          confirmLabel="Yes, delete event"
          dismissLabel="Keep event"
          danger
          busy={deleting}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
