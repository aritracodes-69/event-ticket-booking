/** Thin fetch wrapper for the backend API: auth header, JSON, and readable errors. */

const BASE_URL = import.meta.env?.VITE_API_URL ?? "";

export class ApiError extends Error {
  constructor(message, status, body = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

let token = null;
let onUnauthorized = null;

export const setToken = (value) => {
  token = value;
};

/** Called when a request made WITH a token comes back 401 (expired/invalid session). */
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

/** FastAPI sends either {detail: "text"} or {detail: [{loc, msg}, ...]} for validation errors. */
export function errorMessage(body, status) {
  const detail = body?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = (item.loc ?? []).filter((part) => part !== "body" && part !== "query").join(".");
        const message = String(item.msg ?? "Invalid value").replace(/^Value error, /, "");
        return field ? `${field}: ${message}` : message;
      })
      .join("; ");
  }
  return `Request failed (${status})`;
}

function buildUrl(path, params) {
  const query = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.append(key, String(value));
  });
  const queryString = query.toString();
  return `${BASE_URL}${path}${queryString ? `?${queryString}` : ""}`;
}

async function request(path, { method = "GET", body, params } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Please check your connection and try again.", 0);
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(errorMessage(data, response.status), response.status, data);
  }
  return data;
}

export const api = {
  register: (body) => request("/api/auth/register", { method: "POST", body }),
  login: (body) => request("/api/auth/login", { method: "POST", body }),
  me: () => request("/api/auth/me"),

  listEvents: () => request("/api/events"),
  searchEvents: (params) => request("/api/events/search", { params }),
  createEvent: (body) => request("/api/events", { method: "POST", body }),
  updateEvent: (id, body) => request(`/api/events/${id}`, { method: "PUT", body }),
  deleteEvent: (id) => request(`/api/events/${id}`, { method: "DELETE" }),
  addSeats: (id, seats) => request(`/api/events/${id}/add-seats`, { method: "POST", body: { seats } }),

  bookEvent: (id, tickets) => request(`/api/events/${id}/book`, { method: "POST", body: { tickets } }),
  myBookings: () => request("/api/bookings/me"),
  cancelBooking: (id) => request(`/api/bookings/${id}/cancel`, { method: "POST" }),
};
