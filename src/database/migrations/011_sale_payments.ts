import type { Migration } from "./types";

export const salePayments: Migration = {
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
