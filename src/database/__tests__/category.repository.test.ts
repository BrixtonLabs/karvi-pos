import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  getCategoriesByBusiness,
  seedBusinessCategories,
  updateCategory,
} from "@/database/repositories/category.repository";
import { CATEGORY_TEMPLATES } from "@/database/seeds/categories.seed";
import { BUSINESS_TYPES, type BusinessType } from "@/domain/business-type";

import { createTestDatabase } from "./helpers/test-database";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("category templates", () => {
  it("defines templates for every business type with unique, stable keys", () => {
    const keys = BUSINESS_TYPES.flatMap((type) => CATEGORY_TEMPLATES[type].map((t) => t.key));
    expect(new Set(keys).size).toBe(keys.length);
    for (const type of BUSINESS_TYPES) {
      expect(CATEGORY_TEMPLATES[type].length).toBeGreaterThan(0);
      expect(CATEGORY_TEMPLATES[type].every((t) => t.key.startsWith(`${type}.`))).toBe(true);
    }
  });

  it("matches the specified grocery categories", () => {
    expect(CATEGORY_TEMPLATES.grocery.map((t) => t.name)).toEqual([
      "Beverages",
      "Snacks",
      "Dairy",
      "Personal Care",
      "Household",
      "Food & Grains",
      "Frozen Foods",
      "Bakery",
      "Other",
    ]);
  });
});

describe("category repository", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  const makeBusiness = (businessType: BusinessType, name = "Test Store") => createBusiness(db, { name, businessType });

  it.each(BUSINESS_TYPES)("copies the %s templates into a business", async (type) => {
    const business = await makeBusiness(type);

    const inserted = await seedBusinessCategories(db, business.id, type);
    const categories = await getCategoriesByBusiness(db, business.id);

    expect(inserted).toBe(CATEGORY_TEMPLATES[type].length);
    expect(categories.map((c) => c.name)).toEqual(CATEGORY_TEMPLATES[type].map((t) => t.name));
    expect(categories.every((c) => c.isDefault && c.isActive && UUID.test(c.id))).toBe(true);
  });

  it("gives two businesses independent category records", async () => {
    const shopA = await makeBusiness("grocery", "Shop A");
    const shopB = await makeBusiness("grocery", "Shop B");
    await seedBusinessCategories(db, shopA.id, "grocery");
    await seedBusinessCategories(db, shopB.id, "grocery");

    const a = await getCategoriesByBusiness(db, shopA.id);
    const b = await getCategoriesByBusiness(db, shopB.id);
    expect(a).toHaveLength(9);
    expect(b).toHaveLength(9);
    expect(a.map((c) => c.id).some((id) => b.some((other) => other.id === id))).toBe(false);

    await updateCategory(db, a[0].id, { name: "Cold Drinks" });
    expect((await getCategoriesByBusiness(db, shopB.id))[0].name).toBe("Beverages");
  });

  it("does not duplicate or overwrite customized categories when seeded again", async () => {
    const business = await makeBusiness("pharmacy");
    await seedBusinessCategories(db, business.id, "pharmacy");
    const [first, second] = await getCategoriesByBusiness(db, business.id);
    await updateCategory(db, first.id, { name: "Prescription Drugs" });
    await archiveCategory(db, second.id);

    const insertedAgain = await seedBusinessCategories(db, business.id, "pharmacy");

    expect(insertedAgain).toBe(0);
    const all = await getCategoriesByBusiness(db, business.id, { includeArchived: true });
    expect(all).toHaveLength(CATEGORY_TEMPLATES.pharmacy.length);
    expect(all.find((c) => c.id === first.id)?.name).toBe("Prescription Drugs");
    expect(all.find((c) => c.id === second.id)?.isActive).toBe(false);
  });

  it("supports user categories alongside defaults, plus archive and delete", async () => {
    const business = await makeBusiness("other");
    await seedBusinessCategories(db, business.id, "other");

    const custom = await createCategory(db, { businessId: business.id, name: "  Gift Cards  " });
    expect(custom).toMatchObject({ name: "Gift Cards", isDefault: false, templateKey: null });

    await archiveCategory(db, custom.id);
    expect((await getCategoriesByBusiness(db, business.id)).map((c) => c.id)).not.toContain(custom.id);

    await deleteCategory(db, custom.id);
    expect(await getCategoriesByBusiness(db, business.id, { includeArchived: true })).toHaveLength(3);
  });

  it("rejects categories for a business that does not exist", async () => {
    await expect(createCategory(db, { businessId: "missing", name: "Orphan" })).rejects.toThrow(/FOREIGN KEY/i);
  });
});
