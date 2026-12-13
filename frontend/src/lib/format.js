/** Display and conversion helpers for prices and dates. */

const CURRENCY = import.meta.env?.VITE_CURRENCY || "USD";

export function formatPrice(value, locale) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: CURRENCY }).format(value);
}

/** Pieces of a date for the ticket's date block. */
export function dateParts(iso, locale) {
  const date = new Date(iso);
  return {
    day: date.getDate(),
    month: date.toLocaleString(locale, { month: "short" }),
    weekday: date.toLocaleString(locale, { weekday: "short" }),
    time: date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }),
  };
}

export function formatDateTime(iso, locale) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

const pad = (n) => String(n).padStart(2, "0");

/** ISO (UTC) -> value for <input type="datetime-local">, in the user's local time. */
export function toLocalInput(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value (local time) -> ISO string in UTC. */
export function localInputToIso(value) {
  return new Date(value).toISOString();
}

/** Start/end of a local calendar day as UTC ISO strings, for date-range filters. */
export function dayStartIso(dateString) {
  return new Date(`${dateString}T00:00:00`).toISOString();
}

export function dayEndIso(dateString) {
  return new Date(`${dateString}T23:59:59`).toISOString();
}
