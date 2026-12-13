import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import RegisterPage from "./RegisterPage";

function renderRegister(register = vi.fn().mockResolvedValue({})) {
  render(
    <AuthContext.Provider value={{ user: null, loading: false, login: vi.fn(), register, logout: vi.fn() }}>
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/events" element={<p>Events page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return register;
}

async function fillForm({ password = "password123", confirm = "password123" } = {}) {
  await userEvent.type(screen.getByLabelText(/^name$/i), "Alice");
  await userEvent.type(screen.getByLabelText(/^email$/i), "alice@example.com");
  await userEvent.type(screen.getByLabelText(/^password$/i), password);
  await userEvent.type(screen.getByLabelText(/confirm password/i), confirm);
  await userEvent.click(screen.getByRole("button", { name: /sign up/i }));
}

describe("RegisterPage", () => {
  it("registers with the entered details and lands on the events page", async () => {
    const register = renderRegister();

    await fillForm();

    expect(register).toHaveBeenCalledWith({ name: "Alice", email: "alice@example.com", password: "password123" });
    expect(await screen.findByText("Events page")).toBeInTheDocument();
  });

  it("blocks mismatched passwords without calling the server", async () => {
    const register = renderRegister();

    await fillForm({ confirm: "different123" });

    expect(await screen.findByRole("alert")).toHaveTextContent("Passwords do not match");
    expect(register).not.toHaveBeenCalled();
  });

  it("shows the server's error, e.g. an email that is already taken", async () => {
    renderRegister(vi.fn().mockRejectedValue(new Error("An account with this email already exists")));

    await fillForm();

    expect(await screen.findByRole("alert")).toHaveTextContent("An account with this email already exists");
  });
});
