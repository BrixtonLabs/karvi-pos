import { formatQuantity, MAX_QUANTITY, parseQuantity, toQuantityInput } from "../quantity";

describe("parseQuantity", () => {
  it.each([
    ["12", 12000],
    ["0", 0],
    ["1.5", 1500],
    ["0.25", 250],
    [".5", 500],
    ["3.", 3000],
    ["  7.125 ", 7125],
    ["0.1", 100],
    ["0.001", 1],
    ["1.15", 1150],
  ])("converts %p to %p thousandths without floating-point drift", (input, expected) => {
    expect(parseQuantity(input)).toBe(expected);
  });

  it.each(["", " ", ".", "abc", "-5", "1.2345", "1,000", "1e3", "10.5.2", "5 kg"])("rejects %p", (input) => {
    expect(parseQuantity(input)).toBeNull();
  });

  it("rejects quantities above the supported maximum", () => {
    expect(parseQuantity("1000000000")).toBeNull();
    expect(parseQuantity(toQuantityInput(MAX_QUANTITY))).toBe(MAX_QUANTITY);
  });
});

describe("formatQuantity and toQuantityInput", () => {
  it.each([
    [0, "0", "0"],
    [12000, "12", "12"],
    [1500, "1.5", "1.5"],
    [250, "0.25", "0.25"],
    [1, "0.001", "0.001"],
    [1234567500, "12,34,567.5", "1234567.5"],
    [-2500, "-2.5", "-2.5"],
  ])("shows %p as %p and edits it as %p", (quantity, formatted, input) => {
    expect(formatQuantity(quantity)).toBe(formatted);
    expect(toQuantityInput(quantity)).toBe(input);
  });

  it("round-trips through the input format", () => {
    for (const quantity of [0, 1, 999, 1000, 12345, MAX_QUANTITY]) {
      expect(parseQuantity(toQuantityInput(quantity))).toBe(quantity);
    }
  });
});
