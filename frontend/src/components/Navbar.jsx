import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ghostButton } from "./ui";

const navLink = ({ isActive }) =>
  `rounded-lg px-3 py-1.5 text-sm transition ${isActive ? "bg-panel-2 text-white" : "text-muted hover:text-white"}`;

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/events" className="flex items-center gap-2 text-xl font-bold">
          <span className="text-accent" aria-hidden="true">
            🎟️
          </span>
          Stubly
        </Link>

        {user && (
          <nav aria-label="Main" className="flex items-center gap-1">
            <NavLink to="/events" className={navLink}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navLink}>
              My bookings
            </NavLink>
          </nav>
        )}

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden text-sm text-muted sm:inline">
                {user.name}
                {user.role === "admin" && (
                  <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent">admin</span>
                )}
              </span>
              <button type="button" onClick={logout} className={`${ghostButton} !px-3 !py-1.5`}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={`${ghostButton} !px-3 !py-1.5`}>
                Log in
              </Link>
              <Link to="/register" className="rounded-xl bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
