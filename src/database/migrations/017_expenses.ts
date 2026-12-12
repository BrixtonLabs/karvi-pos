import type { Migration } from "./types";

export const expenses: Migration = {
  version: 17,
  name: "expenses",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE expense_categories (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT REFERENCES businesses (id) ON DELETE RESTRICT,
        name TEXT NOT NULL CHECK (length(trim(name)) > 0),
        icon TEXT,
        color TEXT,
        is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK ((is_default = 1) = (business_id IS NULL))
      );

      CREATE UNIQUE INDEX expense_categories_name_idx ON expense_categories (COALESCE(business_id, ''), name COLLATE NOCASE);

      CREATE TABLE expenses (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        category_id TEXT NOT NULL REFERENCES expense_categories (id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL CHECK (amount > 0),
        method TEXT NOT NULL CHECK (method IN ('cash', 'wallet', 'bank_transfer')),
        wallet TEXT,
        bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT,
        note TEXT,
        spent_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK ((method = 'wallet') = (wallet IS NOT NULL) AND (wallet IS NULL OR wallet IN ('esewa', 'khalti'))),
        CHECK ((method = 'bank_transfer') = (bank_id IS NOT NULL))
      );

      CREATE INDEX expenses_business_spent_idx ON expenses (business_id, spent_at);
      CREATE INDEX expenses_category_idx ON expenses (category_id, spent_at);
      CREATE INDEX expenses_bank_idx ON expenses (bank_id);
    `);
  },
};
