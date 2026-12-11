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
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";
import { getSaleById } from "@/database/repositories/sale.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 011: sale payments", () => {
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
      saleTax,
    ]);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, total, created_at)
      VALUES ('s-1', 'biz-1', 1, 1, 10000, 10000, '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  async function addBank(id: string, name: string, accountNumber: string | null) {
    await db.run(
      "INSERT INTO banks (id, business_id, name, account_number, is_active, created_at, updated_at) VALUES (?, 'biz-1', ?, ?, 1, ?, ?)",
      [id, name, accountNumber, T, T],
    );
  }

  it("upgrades to at least version 11 and records existing sales as cash", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(11);
    expect(await getSaleById(db, "biz-1", "s-1")).toMatchObject({ total: 10000, paymentMethod: "cash", wallet: null, bankId: null, bankName: null });
  });

  it("only accepts known payment methods, a wallet exactly for wallets and a bank exactly for bank transfers", async () => {
    await addBank("bank-1", "Nabil Bank", null);
    const update = (sql: string) => db.run(`UPDATE sales SET ${sql} WHERE id = 's-1'`);

    await expect(update("payment_method = 'online'")).rejects.toThrow(/CHECK/);
    await expect(update("payment_method = 'wallet'")).rejects.toThrow(/CHECK/);
    await expect(update("payment_method = 'wallet', wallet = 'paypal'")).rejects.toThrow(/CHECK/);
    await expect(update("wallet = 'esewa'")).rejects.toThrow(/CHECK/);
    await expect(update("payment_method = 'bank_transfer'")).rejects.toThrow(/CHECK/);
    await expect(update("bank_id = 'bank-1'")).rejects.toThrow(/CHECK/);
    await expect(update("payment_method = 'bank_transfer', bank_id = 'missing'")).rejects.toThrow(/FOREIGN KEY/);
    await expect(update("payment_method = 'wallet', wallet = 'khalti'")).resolves.toMatchObject({ changes: 1 });
    expect(await getSaleById(db, "biz-1", "s-1")).toMatchObject({ paymentMethod: "wallet", wallet: "khalti" });
    await expect(update("payment_method = 'bank_transfer', wallet = NULL, bank_id = 'bank-1'")).resolves.toMatchObject({ changes: 1 });
    expect(await getSaleById(db, "biz-1", "s-1")).toMatchObject({ paymentMethod: "bank_transfer", bankId: "bank-1", bankName: "Nabil Bank" });
  });

  it("keeps each bank account unique per business, ignoring case", async () => {
    await addBank("bank-1", "Nabil Bank", "111");
    await addBank("bank-2", "Nabil Bank", "222");
    await addBank("bank-3", "Nabil Bank", null);
    await expect(addBank("bank-4", "nabil bank", "111")).rejects.toThrow(/UNIQUE/);
    await expect(addBank("bank-5", "NABIL BANK", null)).rejects.toThrow(/UNIQUE/);
  });

  it("checks balance adjustments and allows one opening balance per account", async () => {
    await addBank("bank-1", "Nabil Bank", null);
    const insert = (kind: string, method: string, wallet: string | null, bankId: string | null, amount: number) =>
      db.run(
        "INSERT INTO balance_adjustments (id, business_id, kind, method, wallet, bank_id, amount, note, created_at) VALUES (lower(hex(randomblob(16))), 'biz-1', ?, ?, ?, ?, ?, NULL, ?)",
        [kind, method, wallet, bankId, amount, T],
      );

    await expect(insert("adjustment", "cash", null, null, 0)).rejects.toThrow(/CHECK/);
    await expect(insert("opening", "cash", null, null, -5)).rejects.toThrow(/CHECK/);
    await expect(insert("adjustment", "cash", "esewa", null, 5)).rejects.toThrow(/CHECK/);
    await expect(insert("adjustment", "wallet", null, null, 5)).rejects.toThrow(/CHECK/);
    await expect(insert("adjustment", "wallet", "paypal", null, 5)).rejects.toThrow(/CHECK/);
    await expect(insert("adjustment", "cash", null, "bank-1", 5)).rejects.toThrow(/CHECK/);
    await expect(insert("adjustment", "bank_transfer", null, null, 5)).rejects.toThrow(/CHECK/);
    await expect(insert("adjustment", "cash", null, null, -500)).resolves.toMatchObject({ changes: 1 });
    await expect(insert("opening", "wallet", "esewa", null, 500)).resolves.toMatchObject({ changes: 1 });
    await expect(insert("opening", "wallet", "khalti", null, 500)).resolves.toMatchObject({ changes: 1 });
    await expect(insert("opening", "wallet", "esewa", null, 700)).rejects.toThrow(/UNIQUE/);
    await expect(insert("opening", "bank_transfer", null, "bank-1", 500)).resolves.toMatchObject({ changes: 1 });
    await expect(insert("opening", "bank_transfer", null, "bank-1", 500)).rejects.toThrow(/UNIQUE/);
  });

  it("is not applied twice", async () => {
    await expect(initializeDatabase(db)).resolves.toBeDefined();
    const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('sales') WHERE name IN ('payment_method', 'wallet', 'bank_id')");
    expect(columns).toHaveLength(3);
  });
});
