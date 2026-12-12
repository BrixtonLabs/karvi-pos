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
import type { Migration } from "@/database/migrations/types";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { listBalanceAdjustments } from "@/features/payments/services/balance.service";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

const BEFORE_PAYMENTS = [initialSchema, categoryTemplates, owners, products, productStock, stockMovements, productLowStockLevel, sales, saleDiscounts, saleTax];

const firstSalePayments: Migration = {
  version: 11,
  name: "sale_payments",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE banks (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        name TEXT NOT NULL CHECK (length(trim(name)) > 0),
        account_number TEXT,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX banks_business_name_idx ON banks (business_id, name COLLATE NOCASE);
      ALTER TABLE sales ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'online', 'bank_transfer'));
      ALTER TABLE sales ADD COLUMN bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT CHECK ((payment_method = 'bank_transfer') = (bank_id IS NOT NULL));
      CREATE INDEX sales_business_payment_idx ON sales (business_id, payment_method, bank_id);
      CREATE TABLE balance_adjustments (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        method TEXT NOT NULL CHECK (method IN ('cash', 'online', 'bank_transfer')),
        bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL CHECK (amount <> 0),
        note TEXT,
        created_at TEXT NOT NULL,
        CHECK ((method = 'bank_transfer') = (bank_id IS NOT NULL))
      );
      CREATE INDEX balance_adjustments_business_idx ON balance_adjustments (business_id, created_at);
    `);
  },
};

describe("migration 012: payment wallets", () => {
  let db: ReturnType<typeof createTestDatabase>;

  afterEach(() => db.close());

  describe("on a database that ran the first version of migration 11", () => {
    beforeEach(async () => {
      db = createTestDatabase();
      await db.exec("PRAGMA foreign_keys = ON;");
      await runMigrations(db, [...BEFORE_PAYMENTS, firstSalePayments]);
      await db.exec(`
        INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
        VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
        INSERT INTO products (id, business_id, name, selling_price, track_stock, stock_quantity, created_at, updated_at)
        VALUES ('p-1', 'biz-1', 'Coca-Cola 500ml', 6000, 1, 12000, '${T}', '${T}');
        INSERT INTO banks (id, business_id, name, account_number, is_active, created_at, updated_at)
        VALUES ('bank-1', 'biz-1', 'Nabil Bank', NULL, 1, '${T}', '${T}');
        INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, discount_type, discount_value, discount_amount, tax_rate, tax_amount, total, payment_method, bank_id, created_at)
        VALUES ('s-1', 'biz-1', 1, 1, 12000, 'amount', 2000, 2000, 1300, 1300, 11300, 'cash', NULL, '${T}'),
               ('s-2', 'biz-1', 2, 1, 6000, NULL, 0, 0, 0, 0, 6000, 'online', NULL, '${T}'),
               ('s-3', 'biz-1', 3, 1, 6000, NULL, 0, 0, 0, 0, 6000, 'bank_transfer', 'bank-1', '${T}');
        INSERT INTO sale_items (id, sale_id, product_id, product_name, unit_symbol, quantity, unit_price, cost_price, line_total, position)
        VALUES ('i-1', 's-1', 'p-1', 'Coca-Cola 500ml', NULL, 2000, 6000, 4500, 12000, 0);
        INSERT INTO stock_movements (id, business_id, product_id, reason, quantity_change, quantity_after, note, sale_id, created_at)
        VALUES ('m-1', 'biz-1', 'p-1', 'sale', -2000, 10000, 'Sale #1', 's-1', '${T}');
        INSERT INTO balance_adjustments (id, business_id, method, bank_id, amount, note, created_at)
        VALUES ('a-1', 'biz-1', 'cash', NULL, -500, 'Taken out', '${T}'),
               ('a-2', 'biz-1', 'online', NULL, 700, NULL, '${T}');
      `);
      await runMigrations(db, [...BEFORE_PAYMENTS, salePayments, paymentWallets]);
    });

    const saleRow = (id: string) =>
      db.getFirst<Record<string, unknown>>(
        "SELECT total, discount_type, discount_value, tax_rate, payment_method, wallet, bank_id FROM sales WHERE id = ?",
        [id],
      );

    it("upgrades to version 12 and keeps every sale, line and stock movement", async () => {
      expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBe(12);
      expect(await saleRow("s-1")).toEqual({
        total: 11300,
        discount_type: "amount",
        discount_value: 2000,
        tax_rate: 1300,
        payment_method: "cash",
        wallet: null,
        bank_id: null,
      });
      expect(await db.getAll("SELECT id FROM sale_items WHERE sale_id = 's-1'")).toHaveLength(1);
      expect(await saleRow("s-3")).toMatchObject({ payment_method: "bank_transfer", bank_id: "bank-1" });
      expect(await db.getAll("PRAGMA foreign_key_check")).toEqual([]);
    });

    it("turns online sales and adjustments into eSewa", async () => {
      expect(await saleRow("s-2")).toMatchObject({ payment_method: "wallet", wallet: "esewa" });
      expect(await listBalanceAdjustments(db, "biz-1")).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: "a-1", kind: "adjustment", method: "cash", amount: -500, note: "Taken out" }),
          expect.objectContaining({ id: "a-2", kind: "adjustment", method: "wallet", wallet: "esewa", amount: 700 }),
        ]),
      );
    });

    it("accepts wallets and opening balances, and still enforces foreign keys", async () => {
      await expect(db.run("UPDATE sales SET payment_method = 'wallet', wallet = 'khalti' WHERE id = 's-1'")).resolves.toMatchObject({ changes: 1 });
      await expect(db.run("UPDATE sales SET payment_method = 'online' WHERE id = 's-1'")).rejects.toThrow(/CHECK/);
      await expect(
        db.run("INSERT INTO balance_adjustments (id, business_id, kind, method, amount, created_at) VALUES ('a-3', 'biz-1', 'opening', 'cash', 100, ?)", [T]),
      ).resolves.toMatchObject({ changes: 1 });
      await expect(
        db.run("INSERT INTO balance_adjustments (id, business_id, kind, method, amount, created_at) VALUES ('a-4', 'biz-1', 'opening', 'cash', 200, ?)", [T]),
      ).rejects.toThrow(/UNIQUE/);
      await expect(db.run("DELETE FROM sales WHERE id = 's-1'")).rejects.toThrow(/FOREIGN KEY/);
      await expect(
        db.run("INSERT INTO banks (id, business_id, name, account_number, created_at, updated_at) VALUES ('bank-2', 'biz-1', 'Nabil Bank', '222', ?, ?)", [T, T]),
      ).resolves.toMatchObject({ changes: 1 });
    });
  });

  describe("on a new database", () => {
    beforeEach(async () => {
      db = createTestDatabase();
      await runMigrations(db, [...BEFORE_PAYMENTS, salePayments]);
      await runMigrations(db, [...BEFORE_PAYMENTS, salePayments, paymentWallets]);
    });

    it("changes nothing", async () => {
      expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBe(12);
      const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('sales') WHERE name IN ('payment_method', 'wallet', 'bank_id')");
      expect(columns).toHaveLength(3);
      expect(await db.getAll("PRAGMA foreign_key_check")).toEqual([]);
    });
  });
});
