import {
  dateParts,
  dayEndIso,
  dayStartIso,
  formatPrice,
  localInputToIso,
  toLocalInput,
} from "./format";

describe("formatPrice", () => {
  it("formats an amount with two decimals", () => {
    expect(formatPrice(49.99, "en-US")).toContain("49.99");
  });

  it("always shows cents, even for whole amounts", () => {
    expect(formatPrice(20, "en-US")).toContain("20.00");
  });
});

describe("dateParts", () => {
  it("splits an ISO date into display parts", () => {
    const parts = dateParts("2030-05-01T18:30:00", "en-US");

    expect(parts.day).toBe(1);
    expect(parts.month).toBe("May");
    expect(parts.weekday).toBe("Wed");
    expect(parts.time).toMatch(/6:30\s?PM/);
  });
});

describe("datetime-local conversion", () => {
  it("round-trips a local datetime through ISO and back", () => {
    const iso = localInputToIso("2030-05-01T18:30");

    expect(iso.endsWith("Z")).toBe(true);
    expect(toLocalInput(iso)).toBe("2030-05-01T18:30");
  });
});

describe("day boundaries for date filters", () => {
  it("starts the day at local midnight", () => {
    const start = new Date(dayStartIso("2030-05-01"));
    expect([start.getDate(), start.getHours(), start.getMinutes()]).toEqual([1, 0, 0]);
  });

  it("ends the day at 23:59 local time", () => {
    const end = new Date(dayEndIso("2030-05-01"));
    expect([end.getDate(), end.getHours(), end.getMinutes()]).toEqual([1, 23, 59]);
  });
});
