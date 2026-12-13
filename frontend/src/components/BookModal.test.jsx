import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BookModal from "./BookModal";
import { formatPrice } from "../lib/format";

const makeEvent = (overrides = {}) => ({
  id: "e1",
  name: "Rock Night",
  venue: "Wembley Arena",
  price: 49.99,
  seats_available: 5,
  ...overrides,
});

const setup = (props = {}) =>
  render(<BookModal event={makeEvent()} onClose={vi.fn()} onConfirm={vi.fn().mockResolvedValue()} {...props} />);

describe("BookModal", () => {
  it("starts at one ticket with the matching total", () => {
    setup();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByTestId("quantity")).toHaveTextContent("1");
    expect(screen.getByTestId("total")).toHaveTextContent(formatPrice(49.99));
  });

  it("updates the total as the quantity changes", async () => {
    setup();

    await userEvent.click(screen.getByRole("button", { name: /increase tickets/i }));

    expect(screen.getByTestId("quantity")).toHaveTextContent("2");
    expect(screen.getByTestId("total")).toHaveTextContent(formatPrice(99.98));
  });

  it("cannot go below one ticket", () => {
    setup();

    expect(screen.getByRole("button", { name: /decrease tickets/i })).toBeDisabled();
  });

  it("cannot go above the seats available", async () => {
    setup({ event: makeEvent({ seats_available: 2 }) });

    await userEvent.click(screen.getByRole("button", { name: /increase tickets/i }));

    expect(screen.getByTestId("quantity")).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: /increase tickets/i })).toBeDisabled();
  });

  it("confirms with the chosen quantity", async () => {
    const onConfirm = vi.fn().mockResolvedValue();
    setup({ onConfirm });

    await userEvent.click(screen.getByRole("button", { name: /increase tickets/i }));
    await userEvent.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(onConfirm).toHaveBeenCalledWith(2);
  });

  it("shows the server's error and lets the user try again", async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error("Only 1 seat available"));
    setup({ onConfirm });

    await userEvent.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only 1 seat available");
    expect(screen.getByRole("button", { name: /confirm booking/i })).toBeEnabled();
  });

  it("closes on Escape and on Cancel", async () => {
    const onClose = vi.fn();
    setup({ onClose });

    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
