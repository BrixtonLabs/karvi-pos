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
import { saleTax } from "@/database/migrations/010_sale_tax";
import { salePayments } from "@/database/migrations/011_sale_payments";
import { paymentWallets } from "@/database/migrations/012_payment_wallets";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getSaleById, getSaleItems } from "@/database/repositories/sale.repository";
import { getBalances } from "@/features/payments/services/balance.service";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 013: sale payment splits", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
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
      saleTax,
      salePayments,
      paymentWallets,
    ]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO products (id, business_id, name, selling_price, track_stock, stock_quantity, created_at, updated_at)
      VALUES ('p-1', 'biz-1', 'Coca-Cola 500ml', 6000, 1, 12000, '${T}', '${T}');
      INSERT INTO banks (id, business_id, name, account_number, is_active, created_at, updated_at)
      VALUES ('bank-1', 'biz-1', 'Citizens Bank International', NULL, 1, '${T}', '${T}');
      INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, discount_type, discount_value, discount_amount, tax_rate, tax_amount, total, payment_method, wallet, bank_id, created_at)
      VALUES ('s-1', 'biz-1', 1, 1, 12000, 'percent', 1000, 1200, 1300, 1404, 12204, 'cash', NULL, NULL, '${T}'),
             ('s-2', 'biz-1', 2, 1, 6000, NULL, 0, 0, 0, 0, 6000, 'wallet', 'khalti', NULL, '${T}'),
             ('s-3', 'biz-1', 3, 1, 6000, NULL, 0, 0, 0, 0, 6000, 'bank_transfer', NULL, 'bank-1', '${T}');
      INSERT INTO sale_items (id, sale_id, product_id, product_name, unit_symbol, quantity, unit_price, cost_price, line_total, position)
      VALUES ('i-1', 's-1', 'p-1', 'Coca-Cola 500ml', NULL, 2000, 6000, 4500, 12000, 0);
      INSERT INTO stock_movements (id, business_id, product_id, reason, quantity_change, quantity_after, note, sale_id, created_at)
      VALUES ('m-1', 'biz-1', 'p-1', 'sale', -2000, 10000, 'Sale #1', 's-1', '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("upgrades to version 13 and gives each existing sale one payment for its whole total", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(13);

    expect(await getSaleById(db, "biz-1", "s-1")).toMatchObject({
      total: 12204,
      discount: { type: "percent", value: 1000 },
      taxRate: 1300,
      taxAmount: 1404,
      payments: [expect.objectContaining({ method: "cash", wallet: null, bankId: null, amount: 12204, position: 0 })],
    });
    expect((await getSaleById(db, "biz-1", "s-2"))?.payments).toEqual([expect.objectContaining({ method: "wallet", wallet: "khalti", amount: 6000 })]);
    expect((await getSaleById(db, "biz-1", "s-3"))?.payments).toEqual([
      expect.objectContaining({ method: "bank_transfer", bankId: "bank-1", bankName: "Citizens Bank International", amount: 6000 }),
    ]);
    expect(await getBalances(db, "biz-1")).toMatchObject({ cash: 12204, wallets: { esewa: 0, khalti: 6000 }, banks: [{ balance: 6000 }] });
  });

  it("removes the payment columns from sales and keeps lines and stock history linked", async () => {
    const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('sales') WHERE name IN ('payment_method', 'wallet', 'bank_id')");
    expect(columns).toEqual([]);
    expect(await getSaleItems(db, "s-1")).toHaveLength(1);
    expect(await db.getAll("PRAGMA foreign_key_check")).toEqual([]);
    await expect(db.run("DELETE FROM sales WHERE id = 's-2'")).rejects.toThrow(/FOREIGN KEY/);
  });

  it("checks sale payments", async () => {
    const insert = (method: string, wallet: string | null, bankId: string | null, amount: number) =>
      db.run("INSERT INTO sale_payments (id, sale_id, method, wallet, bank_id, amount, position) VALUES (lower(hex(randomblob(16))), 's-1', ?, ?, ?, ?, 1)", [
        method,
        wallet,
        bankId,
        amount,
      ]);

    await expect(insert("online", null, null, 100)).rejects.toThrow(/CHECK/);
    await expect(insert("wallet", null, null, 100)).rejects.toThrow(/CHECK/);
    await expect(insert("cash", "esewa", null, 100)).rejects.toThrow(/CHECK/);
    await expect(insert("bank_transfer", null, null, 100)).rejects.toThrow(/CHECK/);
    await expect(insert("bank_transfer", null, "missing", 100)).rejects.toThrow(/FOREIGN KEY/);
    await expect(insert("cash", null, null, -1)).rejects.toThrow(/CHECK/);
    await expect(insert("wallet", "esewa", null, 100)).resolves.toMatchObject({ changes: 1 });
  });

  it("is not applied twice", async () => {
    await expect(initializeDatabase(db)).resolves.toBeDefined();
    expect(await db.getAll("SELECT id FROM sale_payments")).toHaveLength(3);
  });
});
