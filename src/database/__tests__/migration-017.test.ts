import { initializeDatabase } from "@/database/initialize";

import { createTestDatabase } from "./helpers/test-database";

const T = "2026-12-01T00:00:00.000Z";

describe("migration 017: expenses", () => {
  let db: ReturnType<typeof createTestDatabase>;

  beforeEach(async () => {
    db = createTestDatabase();
    await initializeDatabase(db);
    await db.exec(`
      INSERT INTO businesses (id, name, business_type, onboarding_completed, created_at, updated_at)
      VALUES ('biz-1', 'Sharma Store', 'grocery_general_store', 1, '${T}', '${T}');
    `);
  });

  afterEach(() => db.close());

  const category = (id: string, businessId: string | null, name: string, isDefault: number) =>
    db.run(`INSERT INTO expense_categories (id, business_id, name, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, '${T}', '${T}')`, [
      id,
      businessId,
      name,
      isDefault,
    ]);

  const expense = (id: string, amount: number, categoryId = "expcat_rent", method = "cash") =>
    db.run(
      `INSERT INTO expenses (id, business_id, category_id, amount, method, spent_at, created_at, updated_at) VALUES (?, 'biz-1', ?, ?, ?, '${T}', '${T}', '${T}')`,
      [id, categoryId, amount, method],
    );

  it("seeds the built-in expense categories", async () => {
    expect(await db.getAll("SELECT id FROM expense_categories WHERE business_id IS NULL ORDER BY id")).toEqual([
      { id: "expcat_other" },
      { id: "expcat_rent" },
      { id: "expcat_salaries" },
      { id: "expcat_transport" },
      { id: "expcat_utilities" },
    ]);
  });

  it("checks categories and expenses", async () => {
    await expect(category("c-0", "biz-1", "Mine", 1)).rejects.toThrow(/CHECK/);
    await expect(category("c-0", null, "Shared", 0)).rejects.toThrow(/CHECK/);
    await category("c-1", "biz-1", "Tea", 0);
    await expect(category("c-2", "biz-1", "tea", 0)).rejects.toThrow(/UNIQUE/);

    await expense("e-1", 100);
    await expect(expense("e-2", 0)).rejects.toThrow(/CHECK/);
    await expect(expense("e-3", 100, "expcat_rent", "credit")).rejects.toThrow(/CHECK/);
    await expect(expense("e-4", 100, "missing")).rejects.toThrow(/FOREIGN KEY/);
    await expect(db.run("DELETE FROM expense_categories WHERE id = 'expcat_rent'")).rejects.toThrow(/FOREIGN KEY/);
  });
});
