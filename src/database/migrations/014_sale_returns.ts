import type { Migration } from "./types";

export const saleReturns: Migration = {
  version: 14,
  name: "sale_returns",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE sale_returns (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        sale_id TEXT NOT NULL REFERENCES sales (id) ON DELETE RESTRICT,
        return_number INTEGER NOT NULL CHECK (return_number > 0),
        item_count INTEGER NOT NULL CHECK (item_count > 0),
        refund_amount INTEGER NOT NULL CHECK (refund_amount >= 0),
        refund_method TEXT NOT NULL CHECK (refund_method IN ('cash', 'wallet', 'bank_transfer')),
        wallet TEXT,
        bank_id TEXT REFERENCES banks (id) ON DELETE RESTRICT,
        note TEXT,
        created_at TEXT NOT NULL,
        CHECK ((refund_method = 'wallet') = (wallet IS NOT NULL) AND (wallet IS NULL OR wallet IN ('esewa', 'khalti'))),
        CHECK ((refund_method = 'bank_transfer') = (bank_id IS NOT NULL))
      );

      CREATE UNIQUE INDEX sale_returns_business_number_idx ON sale_returns (business_id, return_number);
      CREATE INDEX sale_returns_sale_idx ON sale_returns (sale_id, created_at);
      CREATE INDEX sale_returns_business_created_idx ON sale_returns (business_id, created_at);

      CREATE TABLE sale_return_items (
        id TEXT PRIMARY KEY NOT NULL,
        return_id TEXT NOT NULL REFERENCES sale_returns (id) ON DELETE RESTRICT,
        sale_item_id TEXT NOT NULL REFERENCES sale_items (id) ON DELETE RESTRICT,
        product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        amount INTEGER NOT NULL CHECK (amount >= 0),
        position INTEGER NOT NULL
      );

      CREATE INDEX sale_return_items_return_idx ON sale_return_items (return_id, position);
      CREATE INDEX sale_return_items_sale_item_idx ON sale_return_items (sale_item_id);

      ALTER TABLE stock_movements ADD COLUMN sale_return_id TEXT REFERENCES sale_returns (id) ON DELETE RESTRICT;
      CREATE INDEX stock_movements_sale_return_idx ON stock_movements (sale_return_id);
    `);
  },
};
