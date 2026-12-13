import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EventCard from "./EventCard";

const DAY = 24 * 60 * 60 * 1000;
const makeEvent = (overrides = {}) => ({
  id: "e1",
  event_code: "CON-001",
  name: "Rock Night",
  venue: "Wembley Arena",
  category: "concert",
  date: new Date(Date.now() + 7 * DAY).toISOString(),
  price: 49.99,
  seats_available: 100,
  ...overrides,
});

describe("EventCard", () => {
  it("shows the event details", () => {
    render(<EventCard event={makeEvent()} />);

    expect(screen.getByRole("heading", { name: "Rock Night" })).toBeInTheDocument();
    expect(screen.getByText("Wembley Arena")).toBeInTheDocument();
    expect(screen.getByText("CON-001")).toBeInTheDocument();
    expect(screen.getByText("concert")).toBeInTheDocument();
    expect(screen.getByText(/100 seats left/i)).toBeInTheDocument();
  });

  it("enables Book for an upcoming event with seats and calls onBook", async () => {
    const onBook = vi.fn();
    const event = makeEvent();
    render(<EventCard event={event} onBook={onBook} />);

    const button = screen.getByRole("button", { name: /book tickets/i });
    expect(button).toBeEnabled();
    await userEvent.click(button);

    expect(onBook).toHaveBeenCalledWith(event);
  });

  it("disables Book when the event is sold out", () => {
    render(<EventCard event={makeEvent({ seats_available: 0 })} />);

    expect(screen.getByRole("button", { name: /sold out/i })).toBeDisabled();
  });

  it("disables Book when the event has already started", () => {
    render(<EventCard event={makeEvent({ date: new Date(Date.now() - DAY).toISOString() })} />);

    expect(screen.getByRole("button", { name: /already started/i })).toBeDisabled();
  });

  it("warns when only a few seats are left but still allows booking", () => {
    render(<EventCard event={makeEvent({ seats_available: 3 })} />);

    expect(screen.getByText(/only 3 left/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /book tickets/i })).toBeEnabled();
  });

  it("hides admin actions from regular users", () => {
    render(<EventCard event={makeEvent()} />);

    expect(screen.queryByRole("button", { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add seats/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });

  it("shows admin actions to admins and wires up their handlers", async () => {
    const [onEdit, onAddSeats, onDelete] = [vi.fn(), vi.fn(), vi.fn()];
    const event = makeEvent();
    render(<EventCard event={event} isAdmin onEdit={onEdit} onAddSeats={onAddSeats} onDelete={onDelete} />);

    await userEvent.click(screen.getByRole("button", { name: /edit/i }));
    await userEvent.click(screen.getByRole("button", { name: /add seats/i }));
    await userEvent.click(screen.getByRole("button", { name: /delete/i }));

    expect(onEdit).toHaveBeenCalledWith(event);
    expect(onAddSeats).toHaveBeenCalledWith(event);
    expect(onDelete).toHaveBeenCalledWith(event);
  });
});
