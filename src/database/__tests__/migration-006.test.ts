import { initializeDatabase } from "@/database/initialize";
import { runMigrations } from "@/database/migrations";
import { initialSchema } from "@/database/migrations/001_initial_schema";
import { categoryTemplates } from "@/database/migrations/002_category_templates";
import { owners } from "@/database/migrations/003_owners";
import { products } from "@/database/migrations/004_products";
import { productStock } from "@/database/migrations/005_product_stock";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getProductById } from "@/database/repositories/product.repository";
import { getStockMovementsByProduct, sumStockMovements } from "@/database/repositories/stock-movement.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 006: stock movements", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await db.exec("PRAGMA foreign_keys = ON;");
    await runMigrations(db, [initialSchema, categoryTemplates, owners, products, productStock]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}'),
             ('biz-2', 'Corner Cafe', 'restaurant_cafe', 1, '${T}', '${T}');
      INSERT INTO products (id, business_id, name, selling_price, track_stock, stock_quantity, created_at, updated_at)
      VALUES ('p-1', 'biz-1', 'Coca-Cola 500ml', 6000, 1, 12000, '${T}', '${T}'),
             ('p-2', 'biz-1', 'Rice', 9000, 1, 2500, '${T}', '${T}'),
             ('p-3', 'biz-1', 'Phone repair', 50000, 0, 0, '${T}', '${T}'),
             ('p-4', 'biz-2', 'Coffee beans', 80000, 1, 750, '${T}', '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to at least version 6 and keeps product stock", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(6);
    expect(await getProductById(db, "p-1")).toMatchObject({ name: "Coca-Cola 500ml", stockQuantity: 12000 });
    expect(await getProductById(db, "p-4")).toMatchObject({ businessId: "biz-2", stockQuantity: 750 });
  });

  it("gives existing stock an opening movement so history adds up", async () => {
    const history = await getStockMovementsByProduct(db, "biz-1", "p-1");

    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      businessId: "biz-1",
      productId: "p-1",
      reason: "opening",
      quantityChange: 12000,
      quantityAfter: 12000,
      note: null,
      createdAt: T,
    });
    expect(await sumStockMovements(db, "biz-1", "p-2")).toBe(2500);
    expect(await sumStockMovements(db, "biz-2", "p-4")).toBe(750);
  });

  it("adds no movement for products without stock and gives every movement its own id", async () => {
    expect(await getStockMovementsByProduct(db, "biz-1", "p-3")).toEqual([]);

    const ids = await db.getAll<{ id: string }>("SELECT id FROM stock_movements");
    expect(ids).toHaveLength(3);
    expect(new Set(ids.map((row) => row.id)).size).toBe(3);
  });

  it("rejects movements that change nothing or point at a missing product", async () => {
    const insert = (productId: string, change: number) =>
      db.run(
        `INSERT INTO stock_movements (id, business_id, product_id, reason, quantity_change, quantity_after, created_at)
         VALUES ('m-x', 'biz-1', ?, 'received', ?, 0, ?)`,
        [productId, change, T],
      );

    await expect(insert("p-1", 0)).rejects.toThrow(/CHECK/);
    await expect(insert("p-missing", 1000)).rejects.toThrow(/FOREIGN KEY/);
  });

  it("is not applied twice", async () => {
    await initializeDatabase(db);
    const count = await db.getFirst<{ n: number }>("SELECT COUNT(*) AS n FROM stock_movements");
    expect(count?.n).toBe(3);
  });
});
