import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { api } from "../api/client";
import { ToastProvider } from "../context/ToastContext";
import EventsPage from "./EventsPage";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, api: { listEvents: vi.fn(), searchEvents: vi.fn(), bookEvent: vi.fn() } };
});

const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString();
const EVENTS = [
  { id: "e1", event_code: "CON-001", name: "Rock Night", venue: "Wembley Arena", category: "concert", date: inDays(7), price: 50, seats_available: 100 },
  { id: "e2", event_code: "SPT-002", name: "Cup Final", venue: "City Stadium", category: "sports", date: inDays(10), price: 80, seats_available: 0 },
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <EventsPage />
      </ToastProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  api.listEvents.mockResolvedValue(EVENTS);
  api.searchEvents.mockResolvedValue([EVENTS[0]]);
});

describe("EventsPage", () => {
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
