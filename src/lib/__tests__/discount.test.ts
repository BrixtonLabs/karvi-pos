import { discountAmount, discountLabel, isValidDiscount, parseDiscount, parsePercent, toDiscountInput, toPercentInput } from "../discount";

describe("parsePercent", () => {
  it.each([
    ["10", 1000],
    ["12.5", 1250],
    ["0.25", 25],
    [".5", 50],
    ["100", 10000],
    [" 7 ", 700],
  ])("reads %p as %p", (input, expected) => {
    expect(parsePercent(input)).toBe(expected);
  });

  it.each(["", ".", "abc", "-5", "100.01", "101", "1.234", "1,5"])("rejects %p", (input) => {
    expect(parsePercent(input)).toBeNull();
  });

  it("writes a percentage back the way it was typed", () => {
    expect(toPercentInput(1000)).toBe("10");
    expect(toPercentInput(1250)).toBe("12.5");
    expect(toPercentInput(25)).toBe("0.25");
    expect(toPercentInput(10000)).toBe("100");
  });
});

describe("discountAmount", () => {
  it("is zero without a discount", () => {
    expect(discountAmount(12000, null)).toBe(0);
    expect(discountAmount(12000, undefined)).toBe(0);
  });

  it("takes a fixed amount off", () => {
    expect(discountAmount(12000, { type: "amount", value: 500 })).toBe(500);
    expect(discountAmount(12000, { type: "amount", value: 12000 })).toBe(12000);
  });

  it("refuses an amount larger than what it applies to", () => {
    expect(discountAmount(12000, { type: "amount", value: 12001 })).toBeNull();
    expect(discountAmount(0, { type: "amount", value: 1 })).toBeNull();
  });

  it("takes a percentage off, rounded to the nearest minor unit", () => {
    expect(discountAmount(12000, { type: "percent", value: 1000 })).toBe(1200);
    expect(discountAmount(9999, { type: "percent", value: 1250 })).toBe(1250);
    expect(discountAmount(333, { type: "percent", value: 5000 })).toBe(167);
    expect(discountAmount(12000, { type: "percent", value: 10000 })).toBe(12000);
    expect(discountAmount(999_999_999_999, { type: "percent", value: 3333 })).toBe(333_300_000_000);
  });

  it("rejects discounts that are not valid", () => {
    expect(discountAmount(12000, { type: "percent", value: 10001 })).toBeNull();
    expect(discountAmount(12000, { type: "percent", value: 0 })).toBeNull();
    expect(discountAmount(12000, { type: "amount", value: -100 })).toBeNull();
    expect(discountAmount(12000, { type: "amount", value: 10.5 })).toBeNull();
    expect(discountAmount(-1, { type: "amount", value: 1 })).toBeNull();
  });
});

describe("discount input and labels", () => {
  it("reads an amount or a percentage", () => {
    expect(parseDiscount("amount", "25.50", "NPR")).toEqual({ type: "amount", value: 2550 });
    expect(parseDiscount("percent", "7.5", "NPR")).toEqual({ type: "percent", value: 750 });
  });

  it("rejects empty, zero and malformed input", () => {
    expect(parseDiscount("amount", "", "NPR")).toBeNull();
    expect(parseDiscount("amount", "0", "NPR")).toBeNull();
    expect(parseDiscount("percent", "0", "NPR")).toBeNull();
    expect(parseDiscount("percent", "150", "NPR")).toBeNull();
    expect(parseDiscount("amount", "1.234", "NPR")).toBeNull();
  });

  it("validates discounts", () => {
    expect(isValidDiscount({ type: "percent", value: 10000 })).toBe(true);
    expect(isValidDiscount({ type: "percent", value: 10001 })).toBe(false);
    expect(isValidDiscount({ type: "amount", value: 1 })).toBe(true);
    expect(isValidDiscount({ type: "other" as "amount", value: 1 })).toBe(false);
  });

  it("formats a discount for editing and for display", () => {
    expect(toDiscountInput({ type: "amount", value: 2550 }, "NPR")).toBe("25.50");
    expect(toDiscountInput({ type: "percent", value: 750 }, "NPR")).toBe("7.5");
    expect(discountLabel({ type: "amount", value: 2550 }, "NPR")).toBe("Rs. 25.50");
    expect(discountLabel({ type: "percent", value: 750 }, "NPR")).toBe("7.5%");
  });
});
