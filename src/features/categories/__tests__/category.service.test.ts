import { createTestDatabase } from "@/database/__tests__/helpers/test-database";
import { initializeDatabase } from "@/database/initialize";
import { createBusiness } from "@/database/repositories/business.repository";
import { getCategoryTemplateById } from "@/database/repositories/category-template.repository";
import { getCategoryById, seedBusinessCategories } from "@/database/repositories/category.repository";
import { CATEGORY_TEMPLATE_SEEDS } from "@/database/seeds/category-templates.seed";
import type { BusinessType } from "@/domain/business-type";
import { CATEGORY_COLOR_OPTIONS } from "@/domain/category";

import { CATEGORY_ICON_NAMES } from "../category-icon-names";
import { NEW_CATEGORY_DEFAULTS, type CategoryFormInput } from "../schemas/category.schema";
import {
  CategoryNameTakenError,
  CategoryNotFoundError,
  createCustomCategory,
  editCategory,
  listBusinessCategories,
  setCategoryArchived,
} from "../services/category.service";

const form = (overrides: Partial<CategoryFormInput> = {}): CategoryFormInput => ({ ...NEW_CATEGORY_DEFAULTS, name: "Gift Cards", ...overrides });

describe("category service", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  async function setupBusiness(type: BusinessType, name: string) {
    const business = await createBusiness(db, { name, businessType: type });
    await seedBusinessCategories(db, business.id, type);
    return business;
  }

  it("lists only the business's own categories, never other types' templates", async () => {
    const grocery = await setupBusiness("grocery_general_store", "A");
    await setupBusiness("clothing_fashion", "B");

    const list = await listBusinessCategories(db, grocery.id);

    expect(list).toHaveLength(9);
    expect(list.every((c) => c.businessId === grocery.id)).toBe(true);
    expect(list.map((c) => c.name)).not.toContain("Footwear");
  });

  it("creates custom categories with no template and not marked default", async () => {
    const business = await setupBusiness("grocery_general_store", "A");

    const created = await createCustomCategory(db, business.id, form({ description: " Prepaid cards ", icon: "gift", color: "#DB2777" }));

    expect(created).toMatchObject({
      businessId: business.id,
      templateId: null,
      isDefault: false,
      isActive: true,
      name: "Gift Cards",
      description: "Prepaid cards",
      icon: "gift",
      color: "#DB2777",
    });
    expect((await listBusinessCategories(db, business.id)).at(-1)?.id).toBe(created.id);
  });

  it("rejects duplicate names case-insensitively within the business", async () => {
    const a = await setupBusiness("grocery_general_store", "A");
    const b = await setupBusiness("other", "B");

    await expect(createCustomCategory(db, a.id, form({ name: "  beverages " }))).rejects.toBeInstanceOf(CategoryNameTakenError);
    await expect(createCustomCategory(db, b.id, form({ name: "Beverages" }))).resolves.toMatchObject({ name: "Beverages" });
  });

  it("points to restore when the duplicate is archived", async () => {
    const business = await setupBusiness("other", "A");
    const custom = await createCustomCategory(db, business.id, form({ name: "Seasonal" }));
    await setCategoryArchived(db, business.id, custom.id, true);

    await expect(createCustomCategory(db, business.id, form({ name: "seasonal" }))).rejects.toThrow(/archived/);
  });

  it("edits a default category without touching its template or other businesses", async () => {
    const a = await setupBusiness("grocery_general_store", "A");
    const b = await setupBusiness("grocery_general_store", "B");
    const [beverages] = await listBusinessCategories(db, a.id);

    const edited = await editCategory(db, a.id, beverages.id, form({ name: "Cold Drinks", icon: "wine", color: "#DC2626" }));

    expect(edited).toMatchObject({ name: "Cold Drinks", templateId: "tpl_grocery_general_store_beverages", isDefault: true, icon: "wine" });
    expect(await getCategoryTemplateById(db, "tpl_grocery_general_store_beverages")).toMatchObject({ name: "Beverages", icon: "cup-soda" });
    expect((await listBusinessCategories(db, b.id))[0].name).toBe("Beverages");
  });

  it("allows keeping the same name (or changing its case) when editing", async () => {
    const business = await setupBusiness("other", "A");
    const [general] = await listBusinessCategories(db, business.id);

    await expect(editCategory(db, business.id, general.id, form({ name: "GENERAL" }))).resolves.toMatchObject({ name: "GENERAL" });
    await expect(editCategory(db, business.id, general.id, form({ name: "Services" }))).rejects.toBeInstanceOf(CategoryNameTakenError);
  });

  it("refuses to edit or archive another business's category", async () => {
    const a = await setupBusiness("grocery_general_store", "A");
    const b = await setupBusiness("clothing_fashion", "B");
    const [bCategory] = await listBusinessCategories(db, b.id);

    await expect(editCategory(db, a.id, bCategory.id, form({ name: "Hijacked" }))).rejects.toBeInstanceOf(CategoryNotFoundError);
    await expect(setCategoryArchived(db, a.id, bCategory.id, true)).rejects.toBeInstanceOf(CategoryNotFoundError);

    expect(await getCategoryById(db, bCategory.id)).toMatchObject({ name: bCategory.name, isActive: true });
  });

  it("archives and restores defaults and custom categories", async () => {
    const business = await setupBusiness("other", "A");
    const [general] = await listBusinessCategories(db, business.id);
    const custom = await createCustomCategory(db, business.id, form());

    for (const category of [general, custom]) {
      expect(await setCategoryArchived(db, business.id, category.id, true)).toMatchObject({ isActive: false });
      expect(await setCategoryArchived(db, business.id, category.id, false)).toMatchObject({
        isActive: true,
        isDefault: category.isDefault,
        templateId: category.templateId,
      });
    }
  });

  it.each([
    ["an empty name", { name: "   " }],
    ["a name over 50 characters", { name: "x".repeat(51) }],
    ["an unknown icon", { icon: "rocket" as CategoryFormInput["icon"] }],
    ["an invalid color", { color: "orange" }],
  ])("rejects %s without writing", async (_label, overrides) => {
    const business = await setupBusiness("other", "A");
    await expect(createCustomCategory(db, business.id, form(overrides))).rejects.toThrow();
    expect(await listBusinessCategories(db, business.id)).toHaveLength(3);
  });
});

describe("template presentation data", () => {
  it("uses only icons and colors the category UI can show", () => {
    for (const template of CATEGORY_TEMPLATE_SEEDS) {
      expect(CATEGORY_ICON_NAMES).toContain(template.icon);
      expect(CATEGORY_COLOR_OPTIONS).toContain(template.color);
    }
  });
});
