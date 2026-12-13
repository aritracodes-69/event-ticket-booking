import { buildFilterParams, canBook, getEventStatus, hasActiveFilters } from "./events";

const NOW = Date.parse("2030-01-01T12:00:00Z");
const event = (overrides = {}) => ({
  date: "2030-01-02T12:00:00Z",
  seats_available: 100,
  ...overrides,
});

describe("getEventStatus", () => {
  it("is available for a future event with plenty of seats", () => {
    expect(getEventStatus(event(), NOW)).toBe("available");
  });

  it("flags few_left at 10 seats or fewer", () => {
    expect(getEventStatus(event({ seats_available: 10 }), NOW)).toBe("few_left");
    expect(getEventStatus(event({ seats_available: 11 }), NOW)).toBe("available");
  });

  it("is sold_out at zero seats", () => {
    expect(getEventStatus(event({ seats_available: 0 }), NOW)).toBe("sold_out");
  });

  it("is started once the start time has been reached", () => {
    expect(getEventStatus(event({ date: "2030-01-01T12:00:00Z" }), NOW)).toBe("started");
    expect(getEventStatus(event({ date: "2029-12-31T12:00:00Z" }), NOW)).toBe("started");
  });

  it("reports started even when the event is also sold out", () => {
    expect(getEventStatus(event({ date: "2029-12-31T12:00:00Z", seats_available: 0 }), NOW)).toBe("started");
  });
});

describe("canBook", () => {
  it("allows booking only for available and few_left events", () => {
    expect(canBook(event(), NOW)).toBe(true);
    expect(canBook(event({ seats_available: 3 }), NOW)).toBe(true);
    expect(canBook(event({ seats_available: 0 }), NOW)).toBe(false);
    expect(canBook(event({ date: "2029-12-31T12:00:00Z" }), NOW)).toBe(false);
  });
});

describe("buildFilterParams", () => {
  it("omits empty filters", () => {
    expect(buildFilterParams({ name: "", venue: "  ", category: "", date_from: "", date_to: "", min_price: "", max_price: "" })).toEqual({});
  });

  it("passes text, category and price filters through", () => {
    expect(buildFilterParams({ name: "rock", category: "concert", min_price: "10", max_price: "50" })).toEqual({
      name: "rock",
      category: "concert",
      min_price: "10",
      max_price: "50",
    });
  });

  it("turns date filters into ISO timestamps covering the whole day", () => {
    const params = buildFilterParams({ date_from: "2030-05-01", date_to: "2030-05-02" });

    expect(new Date(params.date_from).getHours()).toBe(0);
    expect(new Date(params.date_to).getHours()).toBe(23);
  });
});

describe("hasActiveFilters", () => {
  it("is false when everything is blank", () => {
    expect(hasActiveFilters({ name: "", venue: " ", category: "" })).toBe(false);
  });

  it("is true when any filter has a value", () => {
    expect(hasActiveFilters({ name: "", category: "sports" })).toBe(true);
  });
});
