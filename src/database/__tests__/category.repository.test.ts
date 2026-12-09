import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import {
  getAllCategoryTemplates,
  getCategoryTemplateById,
  getCategoryTemplatesByBusinessType,
} from "@/database/repositories/category-template.repository";
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  findCategoryByName,
  getCategoriesByBusiness,
  restoreCategory,
  seedBusinessCategories,
  updateCategory,
} from "@/database/repositories/category.repository";
import { CATEGORY_TEMPLATE_SEEDS } from "@/database/seeds/category-templates.seed";
import { BUSINESS_TYPES, type BusinessType } from "@/domain/business-type";

import { createTestDatabase } from "./helpers/test-database";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const seedsFor = (type: BusinessType) => CATEGORY_TEMPLATE_SEEDS.filter((t) => t.businessType === type);

describe("global category templates", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("seeds templates for every business type with unique, deterministic ids", async () => {
    const all = await getAllCategoryTemplates(db);

    expect(all).toHaveLength(CATEGORY_TEMPLATE_SEEDS.length);
    expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
    for (const type of BUSINESS_TYPES) {
      const templates = await getCategoryTemplatesByBusinessType(db, type);
      expect(templates.length).toBeGreaterThan(0);
      expect(templates.every((t) => t.id.startsWith(`tpl_${type}_`) && t.businessType === type)).toBe(true);
      expect(templates.map((t) => t.sortOrder)).toEqual(templates.map((_, i) => i + 1));
    }
    expect(await getCategoryTemplateById(db, "tpl_grocery_general_store_beverages")).toMatchObject({
      name: "Beverages",
      businessType: "grocery_general_store",
      icon: "cup-soda",
    });
  });

  it("matches the specified grocery template names in order", async () => {
    expect((await getCategoryTemplatesByBusinessType(db, "grocery_general_store")).map((t) => t.name)).toEqual([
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

  it("is idempotent across repeated initialization", async () => {
    await initializeDatabase(db);
    await initializeDatabase(db);
    expect(await getAllCategoryTemplates(db)).toHaveLength(CATEGORY_TEMPLATE_SEEDS.length);
  });
});

describe("business categories", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  const makeBusiness = (businessType: BusinessType, name = "Test Store") => createBusiness(db, { name, businessType });

  it.each(BUSINESS_TYPES)("copies only the %s templates into a business", async (type) => {
    const business = await makeBusiness(type);

    const inserted = await seedBusinessCategories(db, business.id, type);
    const categories = await getCategoriesByBusiness(db, business.id);

    expect(inserted).toBe(seedsFor(type).length);
    expect(categories.map((c) => c.name)).toEqual(seedsFor(type).map((t) => t.name));
    expect(categories.map((c) => c.templateId)).toEqual(seedsFor(type).map((t) => t.id));
    for (const category of categories) {
      expect(category.id).toMatch(UUID);
      expect(category.id).not.toBe(category.templateId);
      expect(category).toMatchObject({ businessId: business.id, isDefault: true, isActive: true });
    }
  });

  it("gives each business categories for its own type only, independently", async () => {
    const grocery = await makeBusiness("grocery_general_store", "Business A");
    const clothing = await makeBusiness("clothing_fashion", "Business B");
    await seedBusinessCategories(db, grocery.id, "grocery_general_store");
    await seedBusinessCategories(db, clothing.id, "clothing_fashion");

    const a = await getCategoriesByBusiness(db, grocery.id);
    const b = await getCategoriesByBusiness(db, clothing.id);
    expect(a.map((c) => c.name)).toEqual(expect.arrayContaining(["Beverages", "Snacks", "Dairy"]));
    expect(a.map((c) => c.name)).not.toContain("Footwear");
    expect(b.map((c) => c.name)).toEqual(expect.arrayContaining(["Men's Clothing", "Women's Clothing", "Footwear"]));
    expect(b.map((c) => c.name)).not.toContain("Dairy");

    await updateCategory(db, a[0].id, { name: "Cold Drinks" });
    expect((await getCategoriesByBusiness(db, clothing.id)).map((c) => c.name)).toEqual(seedsFor("clothing_fashion").map((t) => t.name));
  });

  it("renaming a default keeps its template link and leaves the global template untouched", async () => {
    const first = await makeBusiness("grocery_general_store", "First");
    await seedBusinessCategories(db, first.id, "grocery_general_store");
    const [beverages] = await getCategoriesByBusiness(db, first.id);

    const renamed = await updateCategory(db, beverages.id, { name: "Cold Drinks", color: "#DC2626" });

    expect(renamed).toMatchObject({ name: "Cold Drinks", templateId: "tpl_grocery_general_store_beverages", isDefault: true });
    expect((await getCategoryTemplateById(db, renamed.templateId!))?.name).toBe("Beverages");

    const second = await makeBusiness("grocery_general_store", "Second");
    await seedBusinessCategories(db, second.id, "grocery_general_store");
    expect((await getCategoriesByBusiness(db, second.id))[0].name).toBe("Beverages");
  });

  it("does not duplicate or overwrite customized categories when seeded again", async () => {
    const business = await makeBusiness("pharmacy");
    await seedBusinessCategories(db, business.id, "pharmacy");
    const [first, second] = await getCategoriesByBusiness(db, business.id);
    await updateCategory(db, first.id, { name: "Prescription Drugs" });
    await archiveCategory(db, second.id);

    expect(await seedBusinessCategories(db, business.id, "pharmacy")).toBe(0);

    const all = await getCategoriesByBusiness(db, business.id, { includeArchived: true });
    expect(all).toHaveLength(seedsFor("pharmacy").length);
    expect(all.find((c) => c.id === first.id)?.name).toBe("Prescription Drugs");
    expect(all.find((c) => c.id === second.id)?.isActive).toBe(false);
  });

  it("a later template change only affects businesses created afterwards", async () => {
    const before = await makeBusiness("other", "Before");
    await seedBusinessCategories(db, before.id, "other");

    await db.run("UPDATE category_templates SET name = 'General Goods' WHERE id = 'tpl_other_general'");
    await initializeDatabase(db);

    const after = await makeBusiness("other", "After");
    await seedBusinessCategories(db, after.id, "other");

    expect((await getCategoriesByBusiness(db, before.id))[0].name).toBe("General");
    expect((await getCategoriesByBusiness(db, after.id))[0].name).toBe("General Goods");
  });

  it("creates custom categories without a template, listed after the defaults", async () => {
    const business = await makeBusiness("other");
    await seedBusinessCategories(db, business.id, "other");

    const custom = await createCategory(db, { businessId: business.id, name: "  Gift Cards  ", icon: "gift", color: "#DB2777" });

    expect(custom).toMatchObject({ name: "Gift Cards", templateId: null, isDefault: false, isActive: true, icon: "gift" });
    const names = (await getCategoriesByBusiness(db, business.id)).map((c) => c.name);
    expect(names).toEqual(["General", "Services", "Other", "Gift Cards"]);
  });

  it("archives, restores and deletes", async () => {
    const business = await makeBusiness("other");
    const custom = await createCategory(db, { businessId: business.id, name: "Seasonal" });

    await archiveCategory(db, custom.id);
    expect(await getCategoriesByBusiness(db, business.id)).toHaveLength(0);
    expect(await getCategoriesByBusiness(db, business.id, { includeArchived: true })).toHaveLength(1);

    expect((await restoreCategory(db, custom.id)).isActive).toBe(true);
    expect(await getCategoriesByBusiness(db, business.id)).toHaveLength(1);

    await deleteCategory(db, custom.id);
    expect(await getCategoriesByBusiness(db, business.id, { includeArchived: true })).toHaveLength(0);
  });

  it("finds names case-insensitively within one business only", async () => {
    const a = await makeBusiness("other", "A");
    const b = await makeBusiness("other", "B");
    const snacks = await createCategory(db, { businessId: a.id, name: "Snacks" });

    expect((await findCategoryByName(db, a.id, "  sNaCkS "))?.id).toBe(snacks.id);
    expect(await findCategoryByName(db, a.id, "snacks", snacks.id)).toBeNull();
    expect(await findCategoryByName(db, b.id, "snacks")).toBeNull();
  });

  it("rejects categories for a business that does not exist", async () => {
    await expect(createCategory(db, { businessId: "missing", name: "Orphan" })).rejects.toThrow(/FOREIGN KEY/i);
  });
});
