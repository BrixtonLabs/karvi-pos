import { formatMoney, MAX_MINOR_AMOUNT, parseMoney, toMoneyInput } from "../money";

describe("parseMoney", () => {
  it.each([
    ["100.50", 10050],
    ["100.5", 10050],
    ["100", 10000],
    ["0", 0],
    ["0.01", 1],
    [".75", 75],
    ["12.", 1200],
    ["  45.10 ", 4510],
    ["0.1", 10],
    ["0.29", 29],
    ["1.15", 115],
  ])("converts %p to %p minor units without floating-point drift", (input, expected) => {
    expect(parseMoney(input, "NPR")).toBe(expected);
  });

  it.each(["", " ", ".", "abc", "-5", "1.234", "1,000", "1e3", "10.5.2", "Rs 10"])("rejects %p", (input) => {
    expect(parseMoney(input, "NPR")).toBeNull();
  });

  it("rejects amounts above the supported maximum", () => {
    expect(parseMoney("99999999999999", "NPR")).toBeNull();
    expect(parseMoney(toMoneyInput(MAX_MINOR_AMOUNT, "NPR"), "NPR")).toBe(MAX_MINOR_AMOUNT);
  });
});

describe("formatMoney and toMoneyInput", () => {
  it("formats minor units with the business currency", () => {
    expect(formatMoney(10050, "NPR")).toBe("Rs. 100.50");
    expect(formatMoney(12500000, "NPR")).toBe("Rs. 1,25,000");
    expect(formatMoney(0, "NPR")).toBe("Rs. 0");
    expect(formatMoney(199, "USD")).toBe("$ 1.99");
    expect(formatMoney(500, "EUR")).toBe("EUR 5");
  });

  it("round-trips stored values back into form input", () => {
    for (const minor of [0, 1, 10, 10050, 999999]) {
      expect(parseMoney(toMoneyInput(minor, "NPR"), "NPR")).toBe(minor);
    }
    expect(toMoneyInput(10050, "NPR")).toBe("100.50");
    expect(toMoneyInput(10000, "NPR")).toBe("100");
  });
});
