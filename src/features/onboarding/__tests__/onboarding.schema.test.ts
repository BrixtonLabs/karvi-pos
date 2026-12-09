import {
  businessInfoSchema,
  businessPreferencesSchema,
  ONBOARDING_DEFAULT_VALUES,
  onboardingSchema,
  parseTaxRate,
  type OnboardingFormInput,
} from "../schemas/onboarding.schema";

const valid: OnboardingFormInput = {
  ...(ONBOARDING_DEFAULT_VALUES as OnboardingFormInput),
  name: "Sharma General Store",
  businessType: "grocery_general_store",
};

function errorPaths(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  return result.error?.issues.map((issue) => issue.path.join(".")) ?? [];
}

describe("onboarding schema", () => {
  it("accepts the defaults plus the required fields", () => {
    expect(onboardingSchema.safeParse(valid).success).toBe(true);
  });

  it("does not accept the untouched defaults on step one (name and type are required)", () => {
    const result = businessInfoSchema.safeParse(ONBOARDING_DEFAULT_VALUES);
    expect(errorPaths(result)).toEqual(expect.arrayContaining(["name", "businessType"]));
  });

  it.each([
    ["A", false],
    ["  A  ", false],
    ["AB", true],
    ["x".repeat(100), true],
    ["x".repeat(101), false],
  ])("validates the business name %#", (name, ok) => {
    expect(businessInfoSchema.safeParse({ ...valid, name }).success).toBe(ok);
  });

  it("trims text fields", () => {
    const parsed = onboardingSchema.parse({ ...valid, name: "  Shop  ", ownerName: "  Ram " });
    expect(parsed.name).toBe("Shop");
    expect(parsed.ownerName).toBe("Ram");
  });

  it.each([
    ["", true],
    ["9800000000", true],
    ["+977 980-000-0000", true],
    ["12345", false],
    ["call me", false],
  ])("validates the optional phone %p", (phone, ok) => {
    expect(businessInfoSchema.safeParse({ ...valid, phone }).success).toBe(ok);
  });

  it.each([
    ["", true],
    ["owner@shop.com", true],
    ["owner@shop", false],
    ["owner shop.com", false],
  ])("validates the optional email %p", (email, ok) => {
    expect(businessInfoSchema.safeParse({ ...valid, email }).success).toBe(ok);
  });

  it.each([
    [false, "999", true],
    [true, "", true],
    [true, "0", true],
    [true, "13", true],
    [true, "12.5", true],
    [true, "100", true],
    [true, "100.01", false],
    [true, "-1", false],
    [true, "abc", false],
  ])("tax enabled=%p with rate %p is valid=%p", (taxEnabled, defaultTaxRate, ok) => {
    const result = businessPreferencesSchema.safeParse({ ...valid, taxEnabled, defaultTaxRate });
    expect(result.success).toBe(ok);
    if (!ok) expect(errorPaths(result)).toEqual(["defaultTaxRate"]);
  });

  it("converts the tax rate only when tax is enabled", () => {
    expect(parseTaxRate({ taxEnabled: true, defaultTaxRate: "13" })).toBe(13);
    expect(parseTaxRate({ taxEnabled: true, defaultTaxRate: "" })).toBeNull();
    expect(parseTaxRate({ taxEnabled: false, defaultTaxRate: "13" })).toBeNull();
  });
});
