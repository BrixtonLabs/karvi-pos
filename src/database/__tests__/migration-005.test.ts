import { initializeDatabase } from "@/database/initialize";
import { runMigrations } from "@/database/migrations";
import { initialSchema } from "@/database/migrations/001_initial_schema";
import { categoryTemplates } from "@/database/migrations/002_category_templates";
import { owners } from "@/database/migrations/003_owners";
import { products } from "@/database/migrations/004_products";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getProductById, getProductsByBusiness } from "@/database/repositories/product.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 005: product stock", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await db.exec("PRAGMA foreign_keys = ON;");
    await runMigrations(db, [initialSchema, categoryTemplates, owners, products]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO products (id, business_id, name, sku, cost_price, selling_price, track_stock, is_active, created_at, updated_at)
      VALUES ('p-1', 'biz-1', 'Coca-Cola 500ml', 'COKE-500', 4500, 6000, 1, 1, '${T}', '${T}'),
             ('p-2', 'biz-1', 'Phone repair', NULL, 0, 50000, 0, 0, '${T}', '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to at least version 5", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(5);
  });

  it("keeps existing products and starts them at zero stock", async () => {
    const existing = await getProductsByBusiness(db, "biz-1");

    expect(existing.map((p) => p.id).sort()).toEqual(["p-1", "p-2"]);
    expect(await getProductById(db, "p-1")).toMatchObject({
      name: "Coca-Cola 500ml",
      sku: "COKE-500",
      costPrice: 4500,
      sellingPrice: 6000,
      trackStock: true,
      isActive: true,
      stockQuantity: 0,
      createdAt: T,
    });
    expect(await getProductById(db, "p-2")).toMatchObject({ trackStock: false, isActive: false, stockQuantity: 0 });
  });

  it("is not applied twice", async () => {
    await expect(initializeDatabase(db)).resolves.toBeDefined();
    const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('products') WHERE name = 'stock_quantity'");
    expect(columns).toHaveLength(1);
  });
});
