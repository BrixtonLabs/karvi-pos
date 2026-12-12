import { initializeDatabase } from "@/database/initialize";
import { MIGRATIONS, runMigrations } from "@/database/migrations";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 016: customer credit", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(
      db,
      MIGRATIONS.filter((migration) => migration.version < 16),
    );
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO customers (id, business_id, name, phone, created_at, updated_at) VALUES ('c-1', 'biz-1', 'Ram', '9841000001', '${T}', '${T}');
      INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, total, customer_id, created_at)
      VALUES ('s-1', 'biz-1', 1, 1, 12000, 12000, 'c-1', '${T}');
      INSERT INTO sale_payments (id, sale_id, method, wallet, bank_id, amount, position) VALUES ('p-1', 's-1', 'wallet', 'esewa', NULL, 12000, 0);
      INSERT INTO sale_returns (id, business_id, sale_id, return_number, item_count, refund_amount, refund_method, created_at)
      VALUES ('r-1', 'biz-1', 's-1', 1, 1, 2000, 'cash', '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  it("keeps existing payments and returns", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(16);
    expect(await db.getAll("SELECT id, sale_id, method, wallet, amount, position FROM sale_payments")).toEqual([
      { id: "p-1", sale_id: "s-1", method: "wallet", wallet: "esewa", amount: 12000, position: 0 },
    ]);
    expect(await db.getFirst("SELECT credit_amount FROM sale_returns WHERE id = 'r-1'")).toEqual({ credit_amount: 0 });
    expect(await db.getAll("PRAGMA foreign_key_check")).toEqual([]);
  });

  it("allows udharo payments and checks repayments", async () => {
    await db.run("INSERT INTO sale_payments (id, sale_id, method, wallet, bank_id, amount, position) VALUES ('p-2', 's-1', 'credit', NULL, NULL, 500, 1)");
    await expect(
      db.run("INSERT INTO sale_payments (id, sale_id, method, wallet, bank_id, amount, position) VALUES ('p-3', 's-1', 'cheque', NULL, NULL, 500, 2)"),
    ).rejects.toThrow(/CHECK/);

    const repay = (id: string, amount: number, method = "cash", customer = "c-1") =>
      db.run(
        `INSERT INTO credit_payments (id, business_id, customer_id, amount, method, paid_at, created_at) VALUES (?, 'biz-1', ?, ?, ?, '${T}', '${T}')`,
        [id, customer, amount, method],
      );
    await repay("cp-1", 500);
    await expect(repay("cp-2", 0)).rejects.toThrow(/CHECK/);
    await expect(repay("cp-3", 100, "credit")).rejects.toThrow(/CHECK/);
    await expect(repay("cp-4", 100, "wallet")).rejects.toThrow(/CHECK/);
    await expect(repay("cp-5", 100, "cash", "missing")).rejects.toThrow(/FOREIGN KEY/);
    await expect(db.run("UPDATE sale_returns SET credit_amount = -1 WHERE id = 'r-1'")).rejects.toThrow(/CHECK/);
  });
});
