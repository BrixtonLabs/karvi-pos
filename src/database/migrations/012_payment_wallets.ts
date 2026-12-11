import type { Migration } from "./types";

export const paymentWallets: Migration = {
  version: 12,
  name: "payment_wallets",
  rebuildsTables: true,
  async up(tx) {
    const wallet = await tx.getFirst<{ count: number }>("SELECT COUNT(*) AS count FROM pragma_table_info('sales') WHERE name = 'wallet'");
    if ((wallet?.count ?? 0) > 0) return;

    await tx.exec(`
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
        tax_amount INTEGER NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
        payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'wallet', 'bank_transfer')),
        wallet TEXT CHECK ((payment_method = 'wallet') = (wallet IS NOT NULL) AND (wallet IS NULL OR wallet IN ('esewa', 'khalti'))),
        bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT CHECK ((payment_method = 'bank_transfer') = (bank_id IS NOT NULL))
      );

      INSERT INTO sales_rebuilt (id, business_id, sale_number, item_count, subtotal, total, created_at, discount_type, discount_value,
                                 discount_amount, tax_rate, tax_amount, payment_method, wallet, bank_id)
      SELECT id, business_id, sale_number, item_count, subtotal, total, created_at, discount_type, discount_value,
             discount_amount, tax_rate, tax_amount,
             CASE payment_method WHEN 'online' THEN 'wallet' ELSE payment_method END,
             CASE payment_method WHEN 'online' THEN 'esewa' END,
             bank_id
        FROM sales;

      DROP TABLE sales;
      ALTER TABLE sales_rebuilt RENAME TO sales;
      CREATE UNIQUE INDEX sales_business_number_idx ON sales (business_id, sale_number);
      CREATE INDEX sales_business_created_idx ON sales (business_id, created_at);
      CREATE INDEX sales_business_payment_idx ON sales (business_id, payment_method, wallet, bank_id);

      CREATE TABLE balance_adjustments_rebuilt (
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

      INSERT INTO balance_adjustments_rebuilt (id, business_id, kind, method, wallet, bank_id, amount, note, created_at)
      SELECT id, business_id, 'adjustment',
             CASE method WHEN 'online' THEN 'wallet' ELSE method END,
             CASE method WHEN 'online' THEN 'esewa' END,
             bank_id, amount, note, created_at
        FROM balance_adjustments;

      DROP TABLE balance_adjustments;
      ALTER TABLE balance_adjustments_rebuilt RENAME TO balance_adjustments;
      CREATE INDEX balance_adjustments_business_idx ON balance_adjustments (business_id, created_at);
      CREATE UNIQUE INDEX balance_adjustments_opening_idx ON balance_adjustments (business_id, method, COALESCE(wallet, ''), COALESCE(bank_id, ''))
        WHERE kind = 'opening';

      DROP INDEX IF EXISTS banks_business_name_idx;
      CREATE UNIQUE INDEX IF NOT EXISTS banks_business_account_idx ON banks (business_id, name COLLATE NOCASE, COALESCE(account_number, ''));
    `);
  },
};
