import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import LoginPage from "./LoginPage";

function renderLogin({ user = null, login = vi.fn().mockResolvedValue({}) } = {}) {
  render(
    <AuthContext.Provider value={{ user, loading: false, login, register: vi.fn(), logout: vi.fn() }}>
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/events" element={<p>Events page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return login;
}

describe("LoginPage", () => {
  it("submits the entered credentials", async () => {
    const login = renderLogin();

    await userEvent.type(screen.getByLabelText(/email/i), "alice@example.com");
    await userEvent.type(screen.getByLabelText(/password/i), "password123");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    expect(login).toHaveBeenCalledWith({ email: "alice@example.com", password: "password123" });
  });

  it("goes to the events page after a successful login", async () => {
    renderLogin();

    await userEvent.type(screen.getByLabelText(/email/i), "alice@example.com");
    await userEvent.type(screen.getByLabelText(/password/i), "password123");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    expect(await screen.findByText("Events page")).toBeInTheDocument();
  });

  it("shows the server's error message", async () => {
    renderLogin({ login: vi.fn().mockRejectedValue(new Error("Invalid email or password")) });

    await userEvent.type(screen.getByLabelText(/email/i), "alice@example.com");
    await userEvent.type(screen.getByLabelText(/password/i), "wrong-pass");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("redirects an already logged-in user to the events page", () => {
    renderLogin({ user: { id: "1", name: "Alice", role: "user" } });

    expect(screen.getByText("Events page")).toBeInTheDocument();
  });
});
