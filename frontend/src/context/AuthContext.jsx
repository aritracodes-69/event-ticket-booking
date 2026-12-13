import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setToken, setUnauthorizedHandler } from "../api/client";

const STORAGE_KEY = "stubly.token";

export const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

function readStoredToken() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage can be unavailable (private mode); treat as logged out
  }
}

function writeStoredToken(value) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore: the session simply won't survive a reload
  }
}

/** Holds the logged-in user and the JWT. Restores the session from localStorage on load. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(readStoredToken()));

  const clearSession = useCallback(() => {
    setToken(null);
    writeStoredToken(null);
    setUser(null);
  }, []);

  const startSession = useCallback((data) => {
    setToken(data.access_token);
    writeStoredToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    const stored = readStoredToken();
    if (!stored) return;
    setToken(stored);
    api
      .me()
      .then(setUser)
      .catch(clearSession)
      .finally(() => setLoading(false));
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      loading,
      login: async (credentials) => startSession(await api.login(credentials)),
      register: async (details) => startSession(await api.register(details)),
      logout: clearSession,
    }),
    [user, loading, startSession, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
