import { customerInitials, formatPhone, isValidPhone, normalizePhone } from "../customer";

describe("customer helpers", () => {
  it("cleans phone numbers to digits with an optional leading plus", () => {
    expect(normalizePhone(" 984-100 0001 ")).toBe("9841000001");
    expect(normalizePhone("+977 (984) 1000001")).toBe("+9779841000001");
    expect(normalizePhone("98+41")).toBe("9841");
  });

  it("accepts 7 to 15 digits", () => {
    expect(isValidPhone("015551234")).toBe(true);
    expect(isValidPhone("+9779841000001")).toBe(true);
    expect(isValidPhone("123456")).toBe(false);
    expect(isValidPhone("1234567890123456")).toBe(false);
  });

  it("formats Nepali mobile numbers and leaves others as they are", () => {
    expect(formatPhone("9841000001")).toBe("984-100-0001");
    expect(formatPhone("015551234")).toBe("015551234");
    expect(formatPhone("+9779841000001")).toBe("+9779841000001");
  });

  it("makes initials from the name", () => {
    expect(customerInitials("Ram Bahadur Thapa")).toBe("RT");
    expect(customerInitials("sita")).toBe("S");
    expect(customerInitials("  ")).toBe("?");
  });
});
