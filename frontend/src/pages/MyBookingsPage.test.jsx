import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { api } from "../api/client";
import { ToastProvider } from "../context/ToastContext";
import { formatPrice } from "../lib/format";
import MyBookingsPage from "./MyBookingsPage";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, api: { myBookings: vi.fn(), cancelBooking: vi.fn() } };
});

const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString();
const booking = (overrides) => ({
  id: "b1",
  user_id: "u1",
  event_id: "e1",
  event_code: "CON-001",
  event_name: "Rock Night",
  venue: "Wembley Arena",
  event_date: inDays(7),
  tickets: 2,
  price_per_ticket: 50,
  total_price: 100,
  status: "confirmed",
  booked_at: inDays(-1),
  cancelled_at: null,
  can_cancel: true,
  ...overrides,
});
const BOOKINGS = [
  booking({}),
  booking({ id: "b2", event_name: "Jazz Evening", total_price: 30, tickets: 1, price_per_ticket: 30, status: "cancelled", can_cancel: false }),
  booking({ id: "b3", event_name: "Old Show", total_price: 40, price_per_ticket: 20, event_date: inDays(-1), can_cancel: false }),
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <MyBookingsPage />
      </ToastProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  api.myBookings.mockResolvedValue(BOOKINGS);
});

describe("MyBookingsPage", () => {
  it("lists each booking with its status and total", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Rock Night" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Jazz Evening" })).toBeInTheDocument();
    expect(screen.getByText(formatPrice(100))).toBeInTheDocument();
    expect(screen.getByText("cancelled")).toBeInTheDocument();
  });

  it("offers Cancel only on bookings that can still be cancelled", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Rock Night" });

    expect(screen.getAllByRole("button", { name: /cancel booking/i })).toHaveLength(1);
    expect(screen.getByText(/can.t be cancelled once the event has started/i)).toBeInTheDocument();
  });

  it("asks for confirmation, cancels, and refreshes", async () => {
    api.cancelBooking.mockResolvedValue({});
    renderPage();
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getByRole("button", { name: /^cancel booking$/i }));
    const dialog = screen.getByRole("dialog");
    expect(api.cancelBooking).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: /yes, cancel booking/i }));

    expect(api.cancelBooking).toHaveBeenCalledWith("b1");
    expect(await screen.findByText(/cancelled your booking for rock night/i)).toBeInTheDocument();
    expect(api.myBookings).toHaveBeenCalledTimes(2);
  });

  it("leaves the booking alone when the user keeps it", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getByRole("button", { name: /^cancel booking$/i }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /keep booking/i }));

    expect(api.cancelBooking).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("reports a failed cancellation", async () => {
    api.cancelBooking.mockRejectedValue(new Error("Bookings cannot be cancelled after the event has started"));
    renderPage();
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getByRole("button", { name: /^cancel booking$/i }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /yes, cancel booking/i }));

    expect(await screen.findByText(/cannot be cancelled after the event has started/i)).toBeInTheDocument();
  });

  it("shows an empty state with a link to browse events", async () => {
    api.myBookings.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /browse events/i })).toHaveAttribute("href", "/events");
  });
});
