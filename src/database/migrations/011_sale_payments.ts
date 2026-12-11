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

      CREATE UNIQUE INDEX banks_business_account_idx ON banks (business_id, name COLLATE NOCASE, COALESCE(account_number, ''));

      ALTER TABLE sales ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'wallet', 'bank_transfer'));
      ALTER TABLE sales ADD COLUMN wallet TEXT CHECK ((payment_method = 'wallet') = (wallet IS NOT NULL) AND (wallet IS NULL OR wallet IN ('esewa', 'khalti')));
      ALTER TABLE sales ADD COLUMN bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT CHECK ((payment_method = 'bank_transfer') = (bank_id IS NOT NULL));
      CREATE INDEX sales_business_payment_idx ON sales (business_id, payment_method, wallet, bank_id);

      CREATE TABLE balance_adjustments (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        kind TEXT NOT NULL DEFAULT 'adjustment' CHECK (kind IN ('adjustment', 'opening')),
        method TEXT NOT NULL CHECK (method IN ('cash', 'wallet', 'bank_transfer')),
        wallet TEXT,
        bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL,
        CHECK ((method = 'wallet') = (wallet IS NOT NULL) AND (wallet IS NULL OR wallet IN ('esewa', 'khalti'))),
        CHECK ((method = 'bank_transfer') = (bank_id IS NOT NULL)),
        CHECK ((kind = 'adjustment' AND amount <> 0) OR (kind = 'opening' AND amount > 0))
      );

      CREATE INDEX balance_adjustments_business_idx ON balance_adjustments (business_id, created_at);
      CREATE UNIQUE INDEX balance_adjustments_opening_idx ON balance_adjustments (business_id, method, COALESCE(wallet, ''), COALESCE(bank_id, ''))
        WHERE kind = 'opening';
    `);
  },
};
