import { initializeDatabase } from "@/database/initialize";
import { runMigrations } from "@/database/migrations";
import { initialSchema } from "@/database/migrations/001_initial_schema";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getBusinessById } from "@/database/repositories/business.repository";
import { getCategoriesByBusiness, seedBusinessCategories } from "@/database/repositories/category.repository";
import { LATEST_SEED_VERSION, runSeeds } from "@/database/seeds";
import { CATEGORY_TEMPLATE_SEEDS } from "@/database/seeds/category-templates.seed";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

async function createV1Database() {
  const db = createTestDatabase();
  await db.exec("PRAGMA foreign_keys = ON;");
  await runMigrations(db, [initialSchema]);
  await runSeeds(db, [{ version: 1, name: "default_units", run: async () => {} }]);

  await db.exec(`
    INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
    VALUES ('biz-grocery', 'Sharma Store', 'grocery', 1, '${T}', '${T}'),
           ('biz-cafe', 'Himalayan Cafe', 'restaurant', 1, '${T}', '${T}');

    INSERT INTO categories (id, business_id, template_key, name, icon, is_default, is_active, created_at, updated_at) VALUES
      ('cat-1', 'biz-grocery', 'grocery.beverages', 'Cold Drinks', 'cup-soda', 1, 1, '${T}', '${T}'),
      ('cat-2', 'biz-grocery', 'grocery.snacks', 'Snacks', 'cookie', 1, 0, '${T}', '${T}'),
      ('cat-3', 'biz-grocery', NULL, 'Gift Cards', NULL, 0, 1, '${T}', '${T}'),
      ('cat-4', 'biz-grocery', 'grocery.not_a_template', 'Mystery', NULL, 1, 1, '${T}', '${T}'),
      ('cat-5', 'biz-cafe', 'restaurant.food', 'Food', 'utensils', 1, 1, '${T}', '${T}');

    INSERT INTO app_metadata (key, value) VALUES ('active_business_id', 'biz-grocery'), ('onboarding_completed', '1');
  `);
  return db;
}

describe("migration 002: category templates", () => {
  let db: Awaited<ReturnType<typeof createV1Database>>;

  beforeEach(async () => {
    db = await createV1Database();
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to the latest schema and seed versions", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(2);
    expect(await getMetadata(db, METADATA_KEYS.seedVersion)).toBe(String(LATEST_SEED_VERSION));
    const count = await db.getFirst<{ n: number }>("SELECT COUNT(*) AS n FROM category_templates");
    expect(count?.n).toBe(CATEGORY_TEMPLATE_SEEDS.length);
  });

  it("renames stored business types", async () => {
    expect((await getBusinessById(db, "biz-grocery"))?.businessType).toBe("grocery_general_store");
    expect((await getBusinessById(db, "biz-cafe"))?.businessType).toBe("restaurant_cafe");
  });

  it("preserves every category id, name and archive state without duplicating", async () => {
    const all = await getCategoriesByBusiness(db, "biz-grocery", { includeArchived: true });

    expect(all.map((c) => c.id).sort()).toEqual(["cat-1", "cat-2", "cat-3", "cat-4"]);
    expect(all.find((c) => c.id === "cat-1")?.name).toBe("Cold Drinks");
    expect(all.find((c) => c.id === "cat-2")?.isActive).toBe(false);
    expect(all.find((c) => c.id === "cat-1")?.createdAt).toBe(T);
  });

  it("links defaults to their templates only where the mapping is certain", async () => {
    const byId = Object.fromEntries(
      (await getCategoriesByBusiness(db, "biz-grocery", { includeArchived: true })).map((c) => [c.id, c]),
    );

    expect(byId["cat-1"]).toMatchObject({ templateId: "tpl_grocery_general_store_beverages", isDefault: true });
    expect(byId["cat-2"].templateId).toBe("tpl_grocery_general_store_snacks");
    expect(byId["cat-3"]).toMatchObject({ templateId: null, isDefault: false });
    expect(byId["cat-4"].templateId).toBeNull();
    expect((await getCategoriesByBusiness(db, "biz-cafe"))[0].templateId).toBe("tpl_restaurant_cafe_food");
  });

  it("does not duplicate migrated defaults when the business is seeded again", async () => {
    const inserted = await seedBusinessCategories(db, "biz-grocery", "grocery_general_store");

    expect(inserted).toBe(7);
    const names = (await getCategoriesByBusiness(db, "biz-grocery", { includeArchived: true })).map((c) => c.name);
    expect(names.filter((n) => n === "Beverages")).toHaveLength(0);
    expect(names).toContain("Cold Drinks");
  });

  it("enforces the template foreign key and drops the old column", async () => {
    const columns = await db.getAll<{ name: string }>("PRAGMA table_info(categories)");
    expect(columns.map((c) => c.name)).toContain("template_id");
    expect(columns.map((c) => c.name)).not.toContain("template_key");

    await expect(
      db.run(
        `INSERT INTO categories (id, business_id, template_id, name, created_at, updated_at)
         VALUES ('x', 'biz-grocery', 'tpl_missing', 'X', '${T}', '${T}')`,
      ),
    ).rejects.toThrow(/FOREIGN KEY/i);
    const violations = await db.getAll("PRAGMA foreign_key_check");
    expect(violations).toHaveLength(0);
  });

  it("is a no-op on the next launch", async () => {
    await initializeDatabase(db);
    expect(await getCategoriesByBusiness(db, "biz-grocery", { includeArchived: true })).toHaveLength(4);
  });
});
