import { initializeDatabase } from "@/database/initialize";
import { runMigrations } from "@/database/migrations";
import { initialSchema } from "@/database/migrations/001_initial_schema";
import { categoryTemplates } from "@/database/migrations/002_category_templates";
import { owners } from "@/database/migrations/003_owners";
import { products } from "@/database/migrations/004_products";
import { productStock } from "@/database/migrations/005_product_stock";
import { stockMovements } from "@/database/migrations/006_stock_movements";
import { productLowStockLevel } from "@/database/migrations/007_product_low_stock_level";
import { sales } from "@/database/migrations/008_sales";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getSaleById, getSaleItems, getSalesSummary } from "@/database/repositories/sale.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 009: sale discounts", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await db.exec("PRAGMA foreign_keys = ON;");
    await runMigrations(db, [initialSchema, categoryTemplates, owners, products, productStock, stockMovements, productLowStockLevel, sales]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO products (id, business_id, name, selling_price, track_stock, stock_quantity, created_at, updated_at)
      VALUES ('p-1', 'biz-1', 'Coca-Cola 500ml', 6000, 1, 10000, '${T}', '${T}');
      INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, total, created_at)
      VALUES ('s-1', 'biz-1', 1, 1, 12000, 12000, '${T}');
      INSERT INTO sale_items (id, sale_id, product_id, product_name, unit_symbol, quantity, unit_price, cost_price, line_total, position)
      VALUES ('i-1', 's-1', 'p-1', 'Coca-Cola 500ml', 'bottle', 2000, 6000, 4500, 12000, 0);
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to at least version 9 and keeps existing sales without a discount", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(9);

    expect(await getSaleById(db, "biz-1", "s-1")).toMatchObject({ subtotal: 12000, discount: null, discountAmount: 0, total: 12000 });
    const items = await getSaleItems(db, "s-1");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ quantity: 2000, unitPrice: 6000, discount: null, discountAmount: 0, lineTotal: 12000 });
    expect(await getSalesSummary(db, "biz-1", "2026-01-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z")).toMatchObject({
      count: 1,
      total: 12000,
      discount: 0,
      tax: 0,
    });
  });

  it("only accepts known discount types and amounts that are not negative", async () => {
    const setType = (type: string) => db.run("UPDATE sales SET discount_type = ? WHERE id = 's-1'", [type]);

    await expect(setType("bogus")).rejects.toThrow(/CHECK/);
    await expect(db.run("UPDATE sales SET discount_amount = -1 WHERE id = 's-1'")).rejects.toThrow(/CHECK/);
    await expect(db.run("UPDATE sale_items SET discount_type = 'half' WHERE id = 'i-1'")).rejects.toThrow(/CHECK/);
    await expect(db.run("UPDATE sale_items SET discount_value = -5 WHERE id = 'i-1'")).rejects.toThrow(/CHECK/);
    await expect(setType("percent")).resolves.toMatchObject({ changes: 1 });
  });

  it("is not applied twice", async () => {
    await expect(initializeDatabase(db)).resolves.toBeDefined();
    const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('sales') WHERE name LIKE 'discount_%'");
    expect(columns).toHaveLength(3);
  });
});
