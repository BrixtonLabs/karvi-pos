import { initializeDatabase } from "@/database/initialize";
import { MIGRATIONS, runMigrations } from "@/database/migrations";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 014: sale returns", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(
      db,
      MIGRATIONS.filter((migration) => migration.version < 14),
    );
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO products (id, business_id, name, selling_price, track_stock, stock_quantity, created_at, updated_at)
      VALUES ('p-1', 'biz-1', 'Coca-Cola 500ml', 6000, 1, 10000, '${T}', '${T}');
      INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, total, created_at)
      VALUES ('s-1', 'biz-1', 1, 1, 12000, 12000, '${T}');
      INSERT INTO sale_items (id, sale_id, product_id, product_name, unit_symbol, quantity, unit_price, cost_price, line_total, position)
      VALUES ('i-1', 's-1', 'p-1', 'Coca-Cola 500ml', NULL, 2000, 6000, 4500, 12000, 0);
      INSERT INTO sale_payments (id, sale_id, method, wallet, bank_id, amount, position) VALUES ('pay-1', 's-1', 'cash', NULL, NULL, 12000, 0);
      INSERT INTO stock_movements (id, business_id, product_id, reason, quantity_change, quantity_after, note, sale_id, created_at)
      VALUES ('m-1', 'biz-1', 'p-1', 'sale', -2000, 10000, 'Sale #1', 's-1', '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  const insertReturn = (overrides: Record<string, unknown> = {}) => {
    const row = { id: "r-1", return_number: 1, refund_amount: 6000, refund_method: "cash", wallet: null, bank_id: null, ...overrides };
    return db.run(
      `INSERT INTO sale_returns (id, business_id, sale_id, return_number, item_count, refund_amount, refund_method, wallet, bank_id, note, created_at)
       VALUES (?, 'biz-1', 's-1', ?, 1, ?, ?, ?, ?, NULL, '${T}')`,
      [row.id, row.return_number, row.refund_amount, row.refund_method, row.wallet, row.bank_id] as never[],
    );
  };

  it("upgrades to version 14 and keeps existing sales and stock history", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(14);
    expect(await db.getAll("SELECT id FROM sales")).toHaveLength(1);
    expect(await db.getFirst("SELECT sale_id, sale_return_id FROM stock_movements WHERE id = 'm-1'")).toEqual({ sale_id: "s-1", sale_return_id: null });
    expect(await db.getAll("PRAGMA foreign_key_check")).toEqual([]);
  });

  it("checks returns and their items", async () => {
    await expect(insertReturn({ refund_method: "online" })).rejects.toThrow(/CHECK/);
    await expect(insertReturn({ refund_method: "wallet" })).rejects.toThrow(/CHECK/);
    await expect(insertReturn({ refund_method: "bank_transfer" })).rejects.toThrow(/CHECK/);
    await expect(insertReturn({ refund_amount: -1 })).rejects.toThrow(/CHECK/);
    await expect(insertReturn({ refund_method: "wallet", wallet: "khalti" })).resolves.toMatchObject({ changes: 1 });
    await expect(insertReturn({ id: "r-2" })).rejects.toThrow(/UNIQUE/);

    const item = (quantity: number, saleItemId = "i-1") =>
      db.run("INSERT INTO sale_return_items (id, return_id, sale_item_id, product_id, quantity, amount, position) VALUES (lower(hex(randomblob(8))), 'r-1', ?, 'p-1', ?, 6000, 0)", [
        saleItemId,
        quantity,
      ]);
    await expect(item(0)).rejects.toThrow(/CHECK/);
    await expect(item(1000, "missing")).rejects.toThrow(/FOREIGN KEY/);
    await expect(item(1000)).resolves.toMatchObject({ changes: 1 });
    await expect(db.run("DELETE FROM sales WHERE id = 's-1'")).rejects.toThrow(/FOREIGN KEY/);
  });
});
