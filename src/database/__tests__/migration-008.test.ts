import { initializeDatabase } from "@/database/initialize";
import { runMigrations } from "@/database/migrations";
import { initialSchema } from "@/database/migrations/001_initial_schema";
import { categoryTemplates } from "@/database/migrations/002_category_templates";
import { owners } from "@/database/migrations/003_owners";
import { products } from "@/database/migrations/004_products";
import { productStock } from "@/database/migrations/005_product_stock";
import { stockMovements } from "@/database/migrations/006_stock_movements";
import { productLowStockLevel } from "@/database/migrations/007_product_low_stock_level";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getProductById } from "@/database/repositories/product.repository";
import { getStockMovementsByProduct } from "@/database/repositories/stock-movement.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 008: sales", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await db.exec("PRAGMA foreign_keys = ON;");
    await runMigrations(db, [initialSchema, categoryTemplates, owners, products, productStock, stockMovements, productLowStockLevel]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO products (id, business_id, name, selling_price, track_stock, stock_quantity, low_stock_level, created_at, updated_at)
      VALUES ('p-1', 'biz-1', 'Coca-Cola 500ml', 6000, 1, 12000, 5000, '${T}', '${T}');
      INSERT INTO stock_movements (id, business_id, product_id, reason, quantity_change, quantity_after, note, created_at)
      VALUES ('m-1', 'biz-1', 'p-1', 'opening', 12000, 12000, NULL, '${T}'),
             ('m-2', 'biz-1', 'p-1', 'damaged', -1000, 11000, 'Broken bottle', '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to at least version 8 and keeps products and stock history", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(8);
    expect(await getProductById(db, "p-1")).toMatchObject({ stockQuantity: 12000, lowStockLevel: 5000 });

    const history = await getStockMovementsByProduct(db, "biz-1", "p-1");
    expect(history).toHaveLength(2);
    expect(history.every((movement) => movement.saleId === null)).toBe(true);
    expect(history.map((movement) => movement.note).sort()).toEqual(["Broken bottle", null].sort());
  });

  it("starts with no sales", async () => {
    expect((await db.getFirst<{ n: number }>("SELECT COUNT(*) AS n FROM sales"))?.n).toBe(0);
    expect((await db.getFirst<{ n: number }>("SELECT COUNT(*) AS n FROM sale_items"))?.n).toBe(0);
  });

  it("keeps sale numbers unique within a business", async () => {
    const insert = (id: string, number: number) =>
      db.run("INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, total, created_at) VALUES (?, 'biz-1', ?, 1, 100, 100, ?)", [
        id,
        number,
        T,
      ]);

    await insert("s-1", 1);
    await expect(insert("s-2", 1)).rejects.toThrow(/UNIQUE/);
    await expect(insert("s-3", 2)).resolves.toMatchObject({ changes: 1 });
  });

  it("rejects sale lines without a sale, a product or a quantity", async () => {
    await db.run("INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, total, created_at) VALUES ('s-1', 'biz-1', 1, 1, 100, 100, ?)", [T]);
    const insert = (saleId: string, productId: string, quantity: number) =>
      db.run(
        "INSERT INTO sale_items (id, sale_id, product_id, product_name, quantity, unit_price, line_total, position) VALUES ('i-1', ?, ?, 'Coke', ?, 100, 100, 0)",
        [saleId, productId, quantity],
      );

    await expect(insert("missing", "p-1", 1000)).rejects.toThrow(/FOREIGN KEY/);
    await expect(insert("s-1", "missing", 1000)).rejects.toThrow(/FOREIGN KEY/);
    await expect(insert("s-1", "p-1", 0)).rejects.toThrow(/CHECK/);
    await expect(insert("s-1", "p-1", 1000)).resolves.toMatchObject({ changes: 1 });
  });

  it("is not applied twice", async () => {
    await expect(initializeDatabase(db)).resolves.toBeDefined();
    const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('stock_movements') WHERE name = 'sale_id'");
    expect(columns).toHaveLength(1);
  });
});
