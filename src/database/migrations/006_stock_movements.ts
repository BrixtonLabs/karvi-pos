import type { Migration } from "./types";

export const stockMovements: Migration = {
  version: 6,
  name: "stock_movements",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE stock_movements (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
        reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
        quantity_change INTEGER NOT NULL CHECK (quantity_change <> 0),
        quantity_after INTEGER NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX stock_movements_product_idx ON stock_movements (product_id, created_at);
      CREATE INDEX stock_movements_business_idx ON stock_movements (business_id, created_at);

      INSERT INTO stock_movements (id, business_id, product_id, reason, quantity_change, quantity_after, note, created_at)
      SELECT lower(hex(randomblob(16))), business_id, id, 'opening', stock_quantity, stock_quantity, NULL, created_at
        FROM products
       WHERE stock_quantity <> 0;
    `);
  },
};
