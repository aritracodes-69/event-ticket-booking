import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import BookingCard from "../components/BookingCard";
import ConfirmDialog from "../components/ConfirmDialog";
import { primaryButton } from "../components/ui";
import { useToast } from "../context/ToastContext";

export default function MyBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const reload = () => setReloadCount((count) => count + 1);

  useEffect(() => {
    let ignore = false;
    api
      .myBookings()
      .then((data) => {
        if (ignore) return;
        setBookings(data);
        setError("");
      })
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [reloadCount]);

  async function confirmCancel() {
    setCancelling(true);
    try {
      await api.cancelBooking(cancelTarget.id);
      toast(`Cancelled your booking for ${cancelTarget.event_name}`);
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setCancelling(false);
      setCancelTarget(null);
      reload(); // success or failure, show the truth
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">My bookings</h1>
        <p className="text-muted">Your tickets, past and present.</p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-4" aria-label="Loading bookings">
          {[0, 1].map((key) => (
            <div key={key} className="h-32 animate-pulse rounded-2xl border border-line bg-panel" />
          ))}
        </div>
      ) : bookings.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <p className="text-lg font-semibold">No bookings yet</p>
          <p className="mb-5 mt-1 text-sm text-muted">When you book tickets they will show up here.</p>
          <Link to="/events" className={`${primaryButton} inline-block`}>
            Browse events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} onCancel={setCancelTarget} />
          ))}
        </div>
      )}

      {cancelTarget && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`${cancelTarget.tickets} ticket${cancelTarget.tickets > 1 ? "s" : ""} for ${cancelTarget.event_name} will be released.`}
          confirmLabel="Yes, cancel booking"
          dismissLabel="Keep booking"
          danger
          busy={cancelling}
          onConfirm={confirmCancel}
          onClose={() => setCancelTarget(null)}
        />
      )}
    </div>
  );
}
