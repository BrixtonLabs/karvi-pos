import { initializeDatabase } from "@/database/initialize";
import { LATEST_DATABASE_VERSION, runMigrations } from "@/database/migrations";
import { initialSchema } from "@/database/migrations/001_initial_schema";
import { categoryTemplates } from "@/database/migrations/002_category_templates";
import { owners } from "@/database/migrations/003_owners";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getBusinessById } from "@/database/repositories/business.repository";
import { getCategoriesByBusiness } from "@/database/repositories/category.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 004: products", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await db.exec("PRAGMA foreign_keys = ON;");
    await runMigrations(db, [initialSchema, categoryTemplates, owners]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO categories (id, business_id, name, is_default, is_active, created_at, updated_at)
      VALUES ('cat-1', 'biz-1', 'Gift Cards', 0, 1, '${T}', '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to at least version 4 and keeps existing data", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(4);
    expect((await getBusinessById(db, "biz-1"))?.name).toBe("Sharma Store");
    expect((await getCategoriesByBusiness(db, "biz-1")).map((c) => c.name)).toEqual(["Gift Cards"]);
    const count = await db.getFirst<{ n: number }>("SELECT COUNT(*) AS n FROM products");
    expect(count?.n).toBe(0);
  });

  it("is not applied twice", async () => {
    await expect(initializeDatabase(db)).resolves.toMatchObject({ databaseVersion: LATEST_DATABASE_VERSION });
  });

  it("rejects negative prices", async () => {
    await expect(
      db.run(
        `INSERT INTO products (id, business_id, name, selling_price, created_at, updated_at) VALUES ('p1', 'biz-1', 'Bad', -1, ?, ?)`,
        [T, T],
      ),
    ).rejects.toThrow(/CHECK/);
  });
});
