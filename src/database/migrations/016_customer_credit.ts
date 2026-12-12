import type { Migration } from "./types";

export const customerCredit: Migration = {
  version: 16,
  name: "customer_credit",
  rebuildsTables: true,
  async up(tx) {
    await tx.exec(`
      CREATE TABLE sale_payments_rebuilt (
        id TEXT PRIMARY KEY NOT NULL,
        sale_id TEXT NOT NULL REFERENCES sales (id) ON DELETE RESTRICT,
        method TEXT NOT NULL CHECK (method IN ('cash', 'wallet', 'bank_transfer', 'credit')),
        wallet TEXT,
        bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL CHECK (amount >= 0),
        position INTEGER NOT NULL,
        CHECK ((method = 'wallet') = (wallet IS NOT NULL) AND (wallet IS NULL OR wallet IN ('esewa', 'khalti'))),
        CHECK ((method = 'bank_transfer') = (bank_id IS NOT NULL))
      );

      INSERT INTO sale_payments_rebuilt (id, sale_id, method, wallet, bank_id, amount, position)
      SELECT id, sale_id, method, wallet, bank_id, amount, position FROM sale_payments;

      DROP TABLE sale_payments;
      ALTER TABLE sale_payments_rebuilt RENAME TO sale_payments;
      CREATE INDEX sale_payments_sale_idx ON sale_payments (sale_id, position);
      CREATE INDEX sale_payments_bank_idx ON sale_payments (bank_id);
      CREATE INDEX sale_payments_credit_idx ON sale_payments (sale_id) WHERE method = 'credit';

      ALTER TABLE sale_returns ADD COLUMN credit_amount INTEGER NOT NULL DEFAULT 0 CHECK (credit_amount >= 0);

      CREATE TABLE credit_payments (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        customer_id TEXT NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL CHECK (amount > 0),
        method TEXT NOT NULL CHECK (method IN ('cash', 'wallet', 'bank_transfer')),
        wallet TEXT,
        bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT,
        note TEXT,
        paid_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        CHECK ((method = 'wallet') = (wallet IS NOT NULL) AND (wallet IS NULL OR wallet IN ('esewa', 'khalti'))),
        CHECK ((method = 'bank_transfer') = (bank_id IS NOT NULL))
      );

      CREATE INDEX credit_payments_customer_idx ON credit_payments (customer_id, paid_at);
      CREATE INDEX credit_payments_business_idx ON credit_payments (business_id, paid_at);
      CREATE INDEX credit_payments_bank_idx ON credit_payments (bank_id);
    `);
  },
};
