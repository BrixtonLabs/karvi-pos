import { periodRange } from "../sales-history";

describe("periodRange", () => {
  const now = new Date(2026, 11, 11, 15, 30);
  const local = (year: number, month: number, day: number) => new Date(year, month, day).toISOString();

  it("covers the chosen days in local time", () => {
    expect(periodRange("all", now)).toEqual({});
    expect(periodRange("today", now)).toEqual({ from: local(2026, 11, 11), to: local(2026, 11, 12) });
    expect(periodRange("yesterday", now)).toEqual({ from: local(2026, 11, 10), to: local(2026, 11, 11) });
    expect(periodRange("week", now)).toEqual({ from: local(2026, 11, 5), to: local(2026, 11, 12) });
    expect(periodRange("month", now)).toEqual({ from: local(2026, 11, 1), to: local(2026, 11, 12) });
  });

  it("crosses month boundaries", () => {
    expect(periodRange("yesterday", new Date(2026, 2, 1, 9))).toEqual({ from: local(2026, 1, 28), to: local(2026, 2, 1) });
  });
});
