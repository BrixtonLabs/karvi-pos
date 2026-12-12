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
import { saleDiscounts } from "@/database/migrations/009_sale_discounts";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getSaleById, getSalesSummary } from "@/database/repositories/sale.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 010: sale tax", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await db.exec("PRAGMA foreign_keys = ON;");
    await runMigrations(db, [
      initialSchema,
      categoryTemplates,
      owners,
      products,
      productStock,
      stockMovements,
      productLowStockLevel,
      sales,
      saleDiscounts,
    ]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, tax_enabled, default_tax_rate, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, 1, 13, '${T}', '${T}');
      INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, discount_type, discount_value, discount_amount, total, created_at)
      VALUES ('s-1', 'biz-1', 1, 1, 12000, 'amount', 2000, 2000, 10000, '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to at least version 10 and leaves existing sales without tax", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(10);

    expect(await getSaleById(db, "biz-1", "s-1")).toMatchObject({
      subtotal: 12000,
      discount: { type: "amount", value: 2000 },
      discountAmount: 2000,
      taxRate: 0,
      taxAmount: 0,
      total: 10000,
    });
    expect(await getSalesSummary(db, "biz-1", "2026-01-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z")).toMatchObject({
      count: 1,
      total: 10000,
      discount: 2000,
      tax: 0,
    });
  });

  it("keeps the tax rate between 0 and 100 percent and the amount from going negative", async () => {
    await expect(db.run("UPDATE sales SET tax_rate = 10001 WHERE id = 's-1'")).rejects.toThrow(/CHECK/);
    await expect(db.run("UPDATE sales SET tax_rate = -1 WHERE id = 's-1'")).rejects.toThrow(/CHECK/);
    await expect(db.run("UPDATE sales SET tax_amount = -1 WHERE id = 's-1'")).rejects.toThrow(/CHECK/);
    await expect(db.run("UPDATE sales SET tax_rate = 1300, tax_amount = 1300 WHERE id = 's-1'")).resolves.toMatchObject({ changes: 1 });
  });

  it("is not applied twice", async () => {
    await expect(initializeDatabase(db)).resolves.toBeDefined();
    const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('sales') WHERE name LIKE 'tax_%'");
    expect(columns).toHaveLength(2);
  });
});
