import { taxAmount, taxRateLabel, taxRateOf } from "../tax";

describe("taxRateOf", () => {
  it("reads the business rate in hundredths of a percent", () => {
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: 13 })).toBe(1300);
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: 12.5 })).toBe(1250);
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: 0.07 })).toBe(7);
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: 100 })).toBe(10000);
  });

  it("is zero when tax is off, missing or out of range", () => {
    expect(taxRateOf({ taxEnabled: false, defaultTaxRate: 13 })).toBe(0);
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: null })).toBe(0);
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: 0 })).toBe(0);
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: -5 })).toBe(0);
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: 101 })).toBe(0);
    expect(taxRateOf({ taxEnabled: true, defaultTaxRate: Number.NaN })).toBe(0);
    expect(taxRateOf(null)).toBe(0);
  });
});

describe("taxAmount", () => {
  it.each([
    [10000, 1300, 1300],
    [9999, 1300, 1300],
    [12345, 1300, 1605],
    [100, 1250, 13],
    [4, 1250, 1],
    [3, 1250, 0],
    [10000, 0, 0],
    [0, 1300, 0],
    [999_999_999_999, 1300, 130_000_000_000],
  ])("taxes %p at %p as %p", (base, rate, expected) => {
    expect(taxAmount(base, rate)).toBe(expected);
  });

  it("rejects invalid input", () => {
    expect(taxAmount(-1, 1300)).toBeNull();
    expect(taxAmount(100, -1)).toBeNull();
    expect(taxAmount(100, 10001)).toBeNull();
    expect(taxAmount(100.5, 1300)).toBeNull();
  });

  it("labels a rate", () => {
    expect(taxRateLabel(1300)).toBe("13%");
    expect(taxRateLabel(1250)).toBe("12.5%");
  });
});
