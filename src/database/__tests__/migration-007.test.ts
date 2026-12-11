import { initializeDatabase } from "@/database/initialize";
import { runMigrations } from "@/database/migrations";
import { initialSchema } from "@/database/migrations/001_initial_schema";
import { categoryTemplates } from "@/database/migrations/002_category_templates";
import { owners } from "@/database/migrations/003_owners";
import { products } from "@/database/migrations/004_products";
import { productStock } from "@/database/migrations/005_product_stock";
import { stockMovements } from "@/database/migrations/006_stock_movements";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getProductById, getProductCounts } from "@/database/repositories/product.repository";
import { sumStockMovements } from "@/database/repositories/stock-movement.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 007: product low stock level", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await db.exec("PRAGMA foreign_keys = ON;");
    await runMigrations(db, [initialSchema, categoryTemplates, owners, products, productStock, stockMovements]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO products (id, business_id, name, selling_price, track_stock, stock_quantity, created_at, updated_at)
      VALUES ('p-1', 'biz-1', 'Coca-Cola 500ml', 6000, 1, 12000, '${T}', '${T}'),
             ('p-2', 'biz-1', 'Rice', 9000, 1, 0, '${T}', '${T}');
      INSERT INTO stock_movements (id, business_id, product_id, reason, quantity_change, quantity_after, created_at)
      VALUES ('m-1', 'biz-1', 'p-1', 'opening', 12000, 12000, '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to at least version 7 and keeps products, stock and history", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(7);
    expect(await getProductById(db, "p-1")).toMatchObject({ name: "Coca-Cola 500ml", stockQuantity: 12000, trackStock: true });
    expect(await sumStockMovements(db, "biz-1", "p-1")).toBe(12000);
  });

  it("leaves existing products without a low stock level, so none count as low", async () => {
    expect((await getProductById(db, "p-1"))?.lowStockLevel).toBeNull();
    expect((await getProductById(db, "p-2"))?.lowStockLevel).toBeNull();
    expect(await getProductCounts(db, "biz-1")).toEqual({ active: 2, archived: 0, lowStock: 0 });
  });

  it("rejects a negative low stock level", async () => {
    await expect(db.run("UPDATE products SET low_stock_level = -1 WHERE id = 'p-1'")).rejects.toThrow(/CHECK/);
    await expect(db.run("UPDATE products SET low_stock_level = 0 WHERE id = 'p-1'")).resolves.toMatchObject({ changes: 1 });
  });

  it("is not applied twice", async () => {
    await initializeDatabase(db);
    const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('products') WHERE name = 'low_stock_level'");
    expect(columns).toHaveLength(1);
  });
});
