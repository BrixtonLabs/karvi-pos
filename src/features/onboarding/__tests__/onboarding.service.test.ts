import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { getMetadata, METADATA_KEYS, setMetadata } from "@/database/repositories/app-metadata.repository";
import { createBusiness, getAllBusinesses, updateBusiness } from "@/database/repositories/business.repository";
import { getCategoriesByBusiness } from "@/database/repositories/category.repository";
import { getOwnerById } from "@/database/repositories/owner.repository";
import type { Database } from "@/database/types/database.types";
import { loadActiveBusiness } from "@/features/business/business.service";

import { ONBOARDING_DEFAULT_VALUES, type OnboardingFormInput } from "../schemas/onboarding.schema";
import { completeOnboarding } from "../services/onboarding.service";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function formValues(overrides: Partial<OnboardingFormInput> = {}): OnboardingFormInput {
  return {
    ...(ONBOARDING_DEFAULT_VALUES as OnboardingFormInput),
    name: "Sharma General Store",
    businessType: "grocery_general_store",
    ...overrides,
  };
}

function failingOn(db: Database, pattern: RegExp): Database {
  return {
    ...db,
    transaction: (task) =>
      db.transaction((tx) =>
        task({
          ...tx,
          run: (sql, params) => (pattern.test(sql) ? Promise.reject(new Error("disk I/O error")) : tx.run(sql, params)),
        }),
      ),
  };
}

describe("completeOnboarding", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("needs onboarding on a fresh install", async () => {
    expect(await loadActiveBusiness(db)).toBeNull();
    expect(await getMetadata(db, METADATA_KEYS.onboardingCompleted)).toBeNull();
  });

  it("creates the owner, the business, its categories and the active-business pointer", async () => {
    const { owner, business } = await completeOnboarding(
      db,
      formValues({
        ownerName: "  Ram Sharma ",
        phone: "+977 9800000000",
        email: "ram@example.com",
        address: "",
        taxEnabled: true,
        defaultTaxRate: "13",
        lowStockAlertEnabled: false,
      }),
    );

    expect(owner.id).toMatch(UUID);
    expect(owner).toMatchObject({ name: "Ram Sharma", phone: "+977 9800000000", email: "ram@example.com" });
    expect(await getOwnerById(db, owner.id)).toEqual(owner);

    expect(business.id).toMatch(UUID);
    expect(business).toMatchObject({
      name: "Sharma General Store",
      businessType: "grocery_general_store",
      ownerId: owner.id,
      phone: "+977 9800000000",
      email: "ram@example.com",
      address: null,
      country: "NP",
      currency: "NPR",
      timezone: "Asia/Kathmandu",
      taxEnabled: true,
      defaultTaxRate: 13,
      stockTrackingEnabled: true,
      lowStockAlertEnabled: false,
      onboardingCompleted: true,
    });
    expect(new Date(business.createdAt).toISOString()).toBe(business.createdAt);

    expect(await getMetadata(db, METADATA_KEYS.activeBusinessId)).toBe(business.id);
    expect(await getMetadata(db, METADATA_KEYS.onboardingCompleted)).toBe("1");

    const categories = await getCategoriesByBusiness(db, business.id);
    expect(categories).toHaveLength(9);
    expect(categories.every((c) => c.templateId?.startsWith("tpl_grocery_general_store_") && c.isDefault && c.isActive)).toBe(true);
    const total = await db.getFirst<{ n: number }>("SELECT COUNT(*) AS n FROM categories");
    expect(total?.n).toBe(9);
  });

  it("skips onboarding on the next launch", async () => {
    const { business } = await completeOnboarding(db, formValues());

    await initializeDatabase(db);
    const loaded = await loadActiveBusiness(db);

    expect(loaded?.id).toBe(business.id);
    expect(await getCategoriesByBusiness(db, business.id)).toHaveLength(9);
  });

  it("does not store a tax rate when tax is disabled", async () => {
    const { business } = await completeOnboarding(db, formValues({ taxEnabled: false, defaultTaxRate: "13" }));
    expect(business.defaultTaxRate).toBeNull();
  });

  it.each([
    ["a one-character name", { name: "A" }],
    ["a missing business type", { businessType: undefined }],
    ["an invalid email", { email: "not-an-email" }],
    ["an out-of-range tax rate", { taxEnabled: true, defaultTaxRate: "150" }],
  ])("rejects %s without writing anything", async (_label, overrides) => {
    await expect(completeOnboarding(db, formValues(overrides as Partial<OnboardingFormInput>))).rejects.toThrow();

    expect(await getAllBusinesses(db)).toHaveLength(0);
    expect(await getMetadata(db, METADATA_KEYS.onboardingCompleted)).toBeNull();
  });

  it("rolls everything back when a write fails mid-transaction", async () => {
    const broken = failingOn(db, /INTO categories/);

    await expect(completeOnboarding(broken, formValues())).rejects.toThrow("disk I/O error");

    expect(await getAllBusinesses(db)).toHaveLength(0);
    expect((await db.getFirst<{ n: number }>("SELECT COUNT(*) AS n FROM owners"))?.n).toBe(0);
    expect(await getMetadata(db, METADATA_KEYS.onboardingCompleted)).toBeNull();
    expect(await getMetadata(db, METADATA_KEYS.activeBusinessId)).toBeNull();
    expect(await loadActiveBusiness(db)).toBeNull();
  });

  it("allows a retry after a failed attempt", async () => {
    await expect(completeOnboarding(failingOn(db, /app_metadata/), formValues())).rejects.toThrow();

    const { business } = await completeOnboarding(db, formValues());

    expect(await getAllBusinesses(db)).toHaveLength(1);
    expect((await loadActiveBusiness(db))?.id).toBe(business.id);
  });
});

describe("loadActiveBusiness", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("repairs a stale active-business pointer by falling back to the oldest business", async () => {
    const business = await createBusiness(db, { name: "Fallback", businessType: "other", onboardingCompleted: true });
    await setMetadata(db, METADATA_KEYS.onboardingCompleted, "1");
    await setMetadata(db, METADATA_KEYS.activeBusinessId, "deleted-id");

    expect((await loadActiveBusiness(db))?.id).toBe(business.id);
    expect(await getMetadata(db, METADATA_KEYS.activeBusinessId)).toBe(business.id);
  });

  it("reflects profile updates", async () => {
    const { business } = await completeOnboarding(db, formValues());
    await updateBusiness(db, business.id, { name: "Sharma Mart", taxEnabled: true, defaultTaxRate: 13 });

    expect(await loadActiveBusiness(db)).toMatchObject({ name: "Sharma Mart", taxEnabled: true, defaultTaxRate: 13 });
  });
});
