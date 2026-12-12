import { initializeDatabase } from "@/database/initialize";
import { MIGRATIONS, runMigrations } from "@/database/migrations";
import { getMetadata, METADATA_KEYS } from "@/database/repositories/app-metadata.repository";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 015: customers", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(
      db,
      MIGRATIONS.filter((migration) => migration.version < 15),
    );
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
      INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, total, created_at)
      VALUES ('s-1', 'biz-1', 1, 1, 12000, 12000, '${T}');
    `);
    await initializeDatabase(db);
  });

  afterEach(() => db.close());

  const insert = (id: string, phone: string, name = "Ram") =>
    db.run(`INSERT INTO customers (id, business_id, name, phone, created_at, updated_at) VALUES (?, 'biz-1', ?, ?, '${T}', '${T}')`, [id, name, phone]);

  it("upgrades to version 15 and leaves existing sales without a customer", async () => {
    expect(Number(await getMetadata(db, METADATA_KEYS.databaseVersion))).toBeGreaterThanOrEqual(15);
    expect(await db.getFirst("SELECT customer_id FROM sales WHERE id = 's-1'")).toEqual({ customer_id: null });
    expect(await db.getAll("PRAGMA foreign_key_check")).toEqual([]);
  });

  it("checks customers and keeps phone numbers unique per business", async () => {
    await expect(insert("c-0", "9841000001", " ")).rejects.toThrow(/CHECK/);
    await expect(insert("c-0", "12345")).rejects.toThrow(/CHECK/);
    await insert("c-1", "9841000001");
    await expect(insert("c-2", "9841000001")).rejects.toThrow(/UNIQUE/);

    await expect(db.run("UPDATE sales SET customer_id = 'missing' WHERE id = 's-1'")).rejects.toThrow(/FOREIGN KEY/);
    await db.run("UPDATE sales SET customer_id = 'c-1' WHERE id = 's-1'");
    await expect(db.run("DELETE FROM customers WHERE id = 'c-1'")).rejects.toThrow(/FOREIGN KEY/);
  });
});
