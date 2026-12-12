import { periodRange } from "../expense";

describe("periodRange", () => {
  const now = new Date(2026, 0, 15, 14, 0);
  const local = (year: number, month: number, day: number) => new Date(year, month, day).toISOString();

  it("covers today, the last 7 days and the year", () => {
    expect(periodRange("today", now)).toEqual({ from: local(2026, 0, 15), to: local(2026, 0, 16) });
    expect(periodRange("week", now)).toEqual({ from: local(2026, 0, 9), to: local(2026, 0, 16) });
    expect(periodRange("year", now)).toEqual({ from: local(2026, 0, 1), to: local(2027, 0, 1) });
  });

  it("covers this and last month across a year boundary", () => {
    expect(periodRange("month", now)).toEqual({ from: local(2026, 0, 1), to: local(2026, 1, 1) });
    expect(periodRange("last_month", now)).toEqual({ from: local(2025, 11, 1), to: local(2026, 0, 1) });
    expect(periodRange("all", now)).toBeNull();
  });
});
