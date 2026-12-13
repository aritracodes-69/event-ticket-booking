import { CATEGORIES } from "../lib/events";
import { ghostButton, inputClass, labelClass } from "./ui";

export const EMPTY_FILTERS = {
  name: "",
  venue: "",
  category: "",
  date_from: "",
  date_to: "",
  min_price: "",
  max_price: "",
};

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Controlled search form. The parent owns the filter state (and debounces it). */
export default function EventFilters({ filters, onChange, onReset, active }) {
  const field = (key, label, inputProps = {}) => (
    <div>
      <label htmlFor={`filter-${key}`} className={labelClass}>
        {label}
      </label>
      <input
        id={`filter-${key}`}
        className={inputClass}
        value={filters[key]}
        onChange={(event) => onChange({ ...filters, [key]: event.target.value })}
        {...inputProps}
      />
    </div>
  );

  return (
    <section aria-label="Search and filter events" className="rounded-2xl border border-line bg-panel p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {field("name", "Event name", { type: "search", placeholder: "e.g. Rock Night" })}
        {field("venue", "Venue", { type: "search", placeholder: "e.g. Arena" })}
        <div>
          <label htmlFor="filter-category" className={labelClass}>
            Category
          </label>
          <select
            id="filter-category"
            className={inputClass}
            value={filters.category}
            onChange={(event) => onChange({ ...filters, category: event.target.value })}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {capitalise(category)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field("min_price", "Min price", { type: "number", min: 0, step: "any", placeholder: "0" })}
          {field("max_price", "Max price", { type: "number", min: 0, step: "any", placeholder: "Any" })}
        </div>
        {field("date_from", "From date", { type: "date" })}
        {field("date_to", "To date", { type: "date" })}
      </div>
      {active && (
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={onReset} className={ghostButton}>
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
