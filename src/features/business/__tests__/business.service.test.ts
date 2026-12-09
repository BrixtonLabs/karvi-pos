import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { createBusiness, getBusinessById, getBusinessesByOwner } from "@/database/repositories/business.repository";
import { getOwnerById } from "@/database/repositories/owner.repository";
import type { Business } from "@/domain/business";
import type { Owner } from "@/domain/owner";
import { ONBOARDING_DEFAULT_VALUES, type OnboardingFormInput } from "@/features/onboarding/schemas/onboarding.schema";
import { completeOnboarding } from "@/features/onboarding/services/onboarding.service";

import {
  BusinessNotFoundError,
  loadSession,
  saveBusinessProfile,
  saveOwnerProfile,
  switchActiveBusiness,
} from "../business.service";
import { toBusinessProfileInput, type BusinessProfileInput } from "../schemas/business-profile.schema";

describe("business service", () => {
  let db: ReturnType<typeof createTestDatabase>;
  let owner: Owner;
  let business: Business;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    ({ owner, business } = await completeOnboarding(db, {
      ...(ONBOARDING_DEFAULT_VALUES as OnboardingFormInput),
      name: "Sharma General Store",
      businessType: "grocery_general_store",
      ownerName: "Ram Sharma",
      phone: "9800000000",
    }));
  });

  afterEach(() => db.close());

  function profile(overrides: Partial<BusinessProfileInput> = {}): BusinessProfileInput {
    return { ...toBusinessProfileInput(business), ...overrides };
  }

  it("loads the active business together with its owner", async () => {
    expect(await loadSession(db)).toEqual({ business, owner });
  });

  it("saves business profile changes", async () => {
    const updated = await saveBusinessProfile(
      db,
      business.id,
      profile({ name: "  Sharma Mart ", address: "Thamel", taxEnabled: true, defaultTaxRate: "13", phone: "" }),
    );

    expect(updated).toMatchObject({
      name: "Sharma Mart",
      address: "Thamel",
      taxEnabled: true,
      defaultTaxRate: 13,
      phone: null,
      ownerId: owner.id,
    });
    expect(await getBusinessById(db, business.id)).toEqual(updated);
  });

  it("clears the tax rate when tax is turned off", async () => {
    await saveBusinessProfile(db, business.id, profile({ taxEnabled: true, defaultTaxRate: "13" }));
    const updated = await saveBusinessProfile(db, business.id, profile({ taxEnabled: false, defaultTaxRate: "13" }));
    expect(updated.defaultTaxRate).toBeNull();
  });

  it("rejects invalid business details without saving", async () => {
    await expect(saveBusinessProfile(db, business.id, profile({ name: "A" }))).rejects.toThrow();
    await expect(saveBusinessProfile(db, business.id, profile({ email: "nope" }))).rejects.toThrow();
    expect((await getBusinessById(db, business.id))?.name).toBe("Sharma General Store");
  });

  it("refuses to save a business that does not exist", async () => {
    await expect(saveBusinessProfile(db, "missing", profile())).rejects.toBeInstanceOf(BusinessNotFoundError);
  });

  it("updates the owner shared by the business", async () => {
    const updated = await saveOwnerProfile(db, business.id, { name: "Ram B. Sharma", phone: "", email: "ram@example.com" });

    expect(updated).toMatchObject({ id: owner.id, name: "Ram B. Sharma", phone: null, email: "ram@example.com" });
    expect((await getBusinessById(db, business.id))?.phone).toBe("9800000000");
  });

  it("creates and links an owner when the business has none", async () => {
    const orphan = await createBusiness(db, { name: "Orphan Shop", businessType: "other" });

    const created = await saveOwnerProfile(db, orphan.id, { name: "Sita", phone: "", email: "" });

    expect((await getBusinessById(db, orphan.id))?.ownerId).toBe(created.id);
    expect(await getOwnerById(db, created.id)).toEqual(created);
  });

  it("switches the active business and keeps the same owner across outlets", async () => {
    const outlet = await createBusiness(db, { name: "Sharma Mart Branch", businessType: "grocery_general_store", ownerId: owner.id });

    const session = await switchActiveBusiness(db, outlet.id);

    expect(session).toEqual({ business: outlet, owner });
    expect(await getMetadata(db, METADATA_KEYS.activeBusinessId)).toBe(outlet.id);
    expect((await getBusinessesByOwner(db, owner.id)).map((b) => b.id)).toEqual([business.id, outlet.id]);
  });

  it("refuses to switch to a business that does not exist", async () => {
    await expect(switchActiveBusiness(db, "missing")).rejects.toBeInstanceOf(BusinessNotFoundError);
    expect(await getMetadata(db, METADATA_KEYS.activeBusinessId)).toBe(business.id);
  });
});
