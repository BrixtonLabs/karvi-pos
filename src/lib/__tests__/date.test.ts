import { dateKey, daysBetween, formatDateKey, parseDateKey, shiftDateKey, timestampForDateKey } from "../date";

describe("date keys", () => {
  it("reads and writes local dates", () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(parseDateKey("2026-02-30")).toBeNull();
    expect(parseDateKey("nope")).toBeNull();
    expect(parseDateKey("2026-12-12")?.getDate()).toBe(12);
  });

  it("moves between days across months and years", () => {
    expect(shiftDateKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-10", "2026-12-12")).toBe(2);
    expect(daysBetween("bad", "2026-12-12")).toBeNaN();
  });

  it("names today and yesterday", () => {
    expect(formatDateKey("2026-12-12", "2026-12-12")).toBe("Today");
    expect(formatDateKey("2026-12-11", "2026-12-12")).toBe("Yesterday");
    expect(formatDateKey("2026-12-01", "2026-12-12")).toContain("2026");
  });

  it("uses the current time for today and midday for other days", () => {
    const now = new Date(2026, 11, 12, 9, 15);
    expect(timestampForDateKey("2026-12-12", now)).toBe(now.toISOString());
    expect(new Date(timestampForDateKey("2026-12-10", now)).getHours()).toBe(12);
  });
});
