import type { Migration } from "./types";

export const salePaymentSplits: Migration = {
  version: 13,
  name: "sale_payment_splits",
  rebuildsTables: true,
  async up(tx) {
    await tx.exec(`
      CREATE TABLE sale_payments (
        id TEXT PRIMARY KEY NOT NULL,
        sale_id TEXT NOT NULL REFERENCES sales (id) ON DELETE RESTRICT,
        method TEXT NOT NULL CHECK (method IN ('cash', 'wallet', 'bank_transfer')),
        wallet TEXT,
        bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL CHECK (amount >= 0),
        position INTEGER NOT NULL,
        CHECK ((method = 'wallet') = (wallet IS NOT NULL) AND (wallet IS NULL OR wallet IN ('esewa', 'khalti'))),
        CHECK ((method = 'bank_transfer') = (bank_id IS NOT NULL))
      );

      CREATE INDEX sale_payments_sale_idx ON sale_payments (sale_id, position);
      CREATE INDEX sale_payments_bank_idx ON sale_payments (bank_id);

      INSERT INTO sale_payments (id, sale_id, method, wallet, bank_id, amount, position)
      SELECT lower(hex(randomblob(16))), id, payment_method, wallet, bank_id, total, 0 FROM sales;

      CREATE TABLE sales_rebuilt (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        sale_number INTEGER NOT NULL CHECK (sale_number > 0),
        item_count INTEGER NOT NULL CHECK (item_count > 0),
        subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
        total INTEGER NOT NULL CHECK (total >= 0),
        created_at TEXT NOT NULL,
        discount_type TEXT CHECK (discount_type IS NULL OR discount_type IN ('amount', 'percent')),
        discount_value INTEGER NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
        discount_amount INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
        tax_rate INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 10000),
        tax_amount INTEGER NOT NULL DEFAULT 0 CHECK (tax_amount >= 0)
      );

      INSERT INTO sales_rebuilt (id, business_id, sale_number, item_count, subtotal, total, created_at, discount_type, discount_value,
                                 discount_amount, tax_rate, tax_amount)
      SELECT id, business_id, sale_number, item_count, subtotal, total, created_at, discount_type, discount_value,
             discount_amount, tax_rate, tax_amount
        FROM sales;

      DROP TABLE sales;
      ALTER TABLE sales_rebuilt RENAME TO sales;
      CREATE UNIQUE INDEX sales_business_number_idx ON sales (business_id, sale_number);
      CREATE INDEX sales_business_created_idx ON sales (business_id, created_at);
    `);
  },
};
