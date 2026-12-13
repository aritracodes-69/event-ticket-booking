import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { api } from "../api/client";
import { AuthContext } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import EventsPage from "./EventsPage";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: {
      listEvents: vi.fn(),
      searchEvents: vi.fn(),
      bookEvent: vi.fn(),
      createEvent: vi.fn(),
      updateEvent: vi.fn(),
      deleteEvent: vi.fn(),
      addSeats: vi.fn(),
    },
  };
});

const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString();
const EVENTS = [
  { id: "e1", event_code: "CON-001", name: "Rock Night", venue: "Wembley Arena", category: "concert", date: inDays(7), price: 50, seats_available: 100 },
  { id: "e2", event_code: "SPT-002", name: "Cup Final", venue: "City Stadium", category: "sports", date: inDays(10), price: 80, seats_available: 0 },
];

const renderPage = ({ role = "user" } = {}) =>
  render(
    <AuthContext.Provider
      value={{ user: { id: "u1", name: "Tester", role }, loading: false, login: vi.fn(), register: vi.fn(), logout: vi.fn() }}
    >
      <MemoryRouter>
        <ToastProvider>
          <EventsPage />
        </ToastProvider>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  api.listEvents.mockResolvedValue(EVENTS);
  api.searchEvents.mockResolvedValue([EVENTS[0]]);
});

describe("EventsPage (browsing and booking)", () => {
  it("lists the upcoming events", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Rock Night" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Cup Final" })).toBeInTheDocument();
    expect(screen.getByText("2 events")).toBeInTheDocument();
  });

  it("disables booking for the sold-out event only", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Rock Night" });

    expect(screen.getByRole("button", { name: /book tickets/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /sold out/i })).toBeDisabled();
  });

  it("shows an empty state when there are no events", async () => {
    api.listEvents.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(/no upcoming events yet/i)).toBeInTheDocument();
  });

  it("shows a retryable error when loading fails", async () => {
    api.listEvents.mockRejectedValueOnce(new Error("Cannot reach the server."));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    expect(await screen.findByRole("heading", { name: "Rock Night" })).toBeInTheDocument();
  });

  it("searches when a filter is typed", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.type(screen.getByLabelText(/event name/i), "rock");

    await waitFor(() => expect(api.searchEvents).toHaveBeenCalledWith({ name: "rock" }), { timeout: 2000 });
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Cup Final" })).not.toBeInTheDocument());
  });

  it("books tickets through the modal and refreshes the list", async () => {
    api.bookEvent.mockResolvedValue({ id: "b1" });
    renderPage();
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getByRole("button", { name: /book tickets/i }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /increase tickets/i }));
    await userEvent.click(within(dialog).getByRole("button", { name: /confirm booking/i }));

    expect(api.bookEvent).toHaveBeenCalledWith("e1", 2);
    expect(await screen.findByText(/booked 2 tickets for rock night/i)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });

  it("keeps the modal open with the server's message when booking fails", async () => {
    api.bookEvent.mockRejectedValue(new Error("Only 1 seat available"));
    renderPage();
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getByRole("button", { name: /book tickets/i }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /confirm booking/i }));

    expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent("Only 1 seat available");
    await waitFor(() => expect(api.listEvents).toHaveBeenCalledTimes(2));
  });
});

describe("EventsPage (regular user)", () => {
  it("shows no admin controls", async () => {
    renderPage({ role: "user" });
    await screen.findByRole("heading", { name: "Rock Night" });

    expect(screen.queryByRole("button", { name: /new event/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^edit$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^delete$/i })).not.toBeInTheDocument();
  });
});

describe("EventsPage (admin)", () => {
  it("shows the New event button and per-event controls", async () => {
    renderPage({ role: "admin" });
    await screen.findByRole("heading", { name: "Rock Night" });

    expect(screen.getByRole("button", { name: /new event/i })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^edit$/i })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /^add seats$/i })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /^delete$/i })).toHaveLength(2);
  });

  it("creates an event from the form and refreshes the list", async () => {
    api.createEvent.mockResolvedValue({ id: "e3" });
    renderPage({ role: "admin" });
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getByRole("button", { name: /new event/i }));
    const form = within(screen.getByRole("dialog"));
    await userEvent.type(form.getByLabelText(/event code/i), "DRM-100");
    await userEvent.type(form.getByLabelText(/^name$/i), "Drama Night");
    await userEvent.type(form.getByLabelText(/^venue$/i), "Old Theatre");
    await userEvent.selectOptions(form.getByLabelText(/category/i), "theatre");
    fireEvent.change(form.getByLabelText(/date & time/i), { target: { value: "2030-05-01T18:30" } });
    await userEvent.type(form.getByLabelText(/^price$/i), "45.5");
    await userEvent.type(form.getByLabelText(/seats available/i), "120");
    await userEvent.click(form.getByRole("button", { name: /create event/i }));

    expect(api.createEvent).toHaveBeenCalledWith({
      event_code: "DRM-100",
      name: "Drama Night",
      venue: "Old Theatre",
      category: "theatre",
      date: new Date("2030-05-01T18:30").toISOString(),
      price: 45.5,
      seats_available: 120,
    });
    expect(await screen.findByText(/created drama night/i)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });

  it("shows the server's error inside the form, e.g. a duplicate event code", async () => {
    api.createEvent.mockRejectedValue(new Error("An event with this code already exists"));
    renderPage({ role: "admin" });
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getByRole("button", { name: /new event/i }));
    const form = within(screen.getByRole("dialog"));
    await userEvent.type(form.getByLabelText(/event code/i), "CON-001");
    await userEvent.type(form.getByLabelText(/^name$/i), "Copycat");
    await userEvent.type(form.getByLabelText(/^venue$/i), "Somewhere");
    fireEvent.change(form.getByLabelText(/date & time/i), { target: { value: "2030-05-01T18:30" } });
    await userEvent.type(form.getByLabelText(/^price$/i), "10");
    await userEvent.type(form.getByLabelText(/seats available/i), "5");
    await userEvent.click(form.getByRole("button", { name: /create event/i }));

    expect(await form.findByRole("alert")).toHaveTextContent("An event with this code already exists");
  });

  it("edits an event with its current values prefilled and without a seats field", async () => {
    api.updateEvent.mockResolvedValue({ id: "e1" });
    renderPage({ role: "admin" });
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getAllByRole("button", { name: /^edit$/i })[0]);
    const form = within(screen.getByRole("dialog"));
    expect(form.getByLabelText(/^name$/i)).toHaveValue("Rock Night");
    expect(form.queryByLabelText(/seats available/i)).not.toBeInTheDocument();

    await userEvent.clear(form.getByLabelText(/^name$/i));
    await userEvent.type(form.getByLabelText(/^name$/i), "Rock Night Reloaded");
    await userEvent.click(form.getByRole("button", { name: /save changes/i }));

    expect(api.updateEvent).toHaveBeenCalledTimes(1);
    const [id, payload] = api.updateEvent.mock.calls[0];
    expect(id).toBe("e1");
    expect(payload).toMatchObject({ name: "Rock Night Reloaded", event_code: "CON-001", venue: "Wembley Arena", price: 50 });
    expect(payload).not.toHaveProperty("seats_available");
    expect(await screen.findByText(/updated rock night reloaded/i)).toBeInTheDocument();
  });

  it("adds seats to an event", async () => {
    api.addSeats.mockResolvedValue({ id: "e1" });
    renderPage({ role: "admin" });
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getAllByRole("button", { name: /^add seats$/i })[0]);
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.type(dialog.getByLabelText(/seats to add/i), "25");
    await userEvent.click(dialog.getByRole("button", { name: /^add seats$/i }));

    expect(api.addSeats).toHaveBeenCalledWith("e1", 25);
    expect(await screen.findByText(/added 25 seats to rock night/i)).toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });

  it("asks before deleting, then deletes and refreshes", async () => {
    api.deleteEvent.mockResolvedValue(null);
    renderPage({ role: "admin" });
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getAllByRole("button", { name: /^delete$/i })[0]);
    expect(api.deleteEvent).not.toHaveBeenCalled();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /yes, delete event/i }));

    expect(api.deleteEvent).toHaveBeenCalledWith("e1");
    expect(await screen.findByText(/deleted rock night/i)).toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });

  it("reports why an event could not be deleted", async () => {
    api.deleteEvent.mockRejectedValue(new Error("Cannot delete an event that has confirmed bookings"));
    renderPage({ role: "admin" });
    await screen.findByRole("heading", { name: "Rock Night" });

    await userEvent.click(screen.getAllByRole("button", { name: /^delete$/i })[0]);
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /yes, delete event/i }));

    expect(await screen.findByText(/confirmed bookings/i)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
