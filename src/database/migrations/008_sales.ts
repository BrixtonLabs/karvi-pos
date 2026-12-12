import type { Migration } from "./types";

export const sales: Migration = {
  version: 8,
  name: "sales",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE sales (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        sale_number INTEGER NOT NULL CHECK (sale_number > 0),
        item_count INTEGER NOT NULL CHECK (item_count > 0),
        subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
        total INTEGER NOT NULL CHECK (total >= 0),
        created_at TEXT NOT NULL
      );

      CREATE UNIQUE INDEX sales_business_number_idx ON sales (business_id, sale_number);
      CREATE INDEX sales_business_created_idx ON sales (business_id, created_at);

      CREATE TABLE sale_items (
        id TEXT PRIMARY KEY NOT NULL,
        sale_id TEXT NOT NULL REFERENCES sales (id) ON DELETE RESTRICT,
        product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
        product_name TEXT NOT NULL,
        unit_symbol TEXT,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
        cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
        line_total INTEGER NOT NULL CHECK (line_total >= 0),
        position INTEGER NOT NULL
      );

      CREATE INDEX sale_items_sale_idx ON sale_items (sale_id, position);
      CREATE INDEX sale_items_product_idx ON sale_items (product_id);

      ALTER TABLE stock_movements ADD COLUMN sale_id TEXT REFERENCES sales (id) ON DELETE RESTRICT;
      CREATE INDEX stock_movements_sale_idx ON stock_movements (sale_id);
    `);
  },
};
