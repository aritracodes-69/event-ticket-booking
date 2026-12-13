/** Event status rules and search-filter helpers (UI side; the server enforces them again). */
import { dayEndIso, dayStartIso } from "./format";

export const CATEGORIES = ["concert", "conference", "sports", "theatre"];
export const LOW_SEATS_THRESHOLD = 10;

/** "started" beats "sold_out": a past event is over, whatever its seats. */
export function getEventStatus(event, now = Date.now()) {
  if (new Date(event.date).getTime() <= now) return "started";
  if (event.seats_available <= 0) return "sold_out";
  if (event.seats_available <= LOW_SEATS_THRESHOLD) return "few_left";
  return "available";
}

export function canBook(event, now = Date.now()) {
  const status = getEventStatus(event, now);
  return status === "available" || status === "few_left";
}

const clean = (value) => (typeof value === "string" ? value.trim() : value);

/** UI filter state -> API query params. Blank values are dropped. */
export function buildFilterParams(filters) {
  const params = {};
  for (const key of ["name", "venue", "category", "min_price", "max_price"]) {
    const value = clean(filters[key]);
    if (value !== undefined && value !== null && value !== "") params[key] = value;
  }
  if (filters.date_from) params.date_from = dayStartIso(filters.date_from);
  if (filters.date_to) params.date_to = dayEndIso(filters.date_to);
  return params;
}

export function hasActiveFilters(filters) {
  return Object.values(filters).some((value) => String(value ?? "").trim() !== "");
}
