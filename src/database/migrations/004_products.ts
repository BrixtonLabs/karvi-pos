import type { Migration } from "./types";

export const products: Migration = {
  version: 4,
  name: "products",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE products (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        category_id TEXT REFERENCES categories (id) ON DELETE SET NULL,
        unit_id TEXT REFERENCES units (id) ON DELETE RESTRICT,
        name TEXT NOT NULL,
        sku TEXT CHECK (sku IS NULL OR length(trim(sku)) > 0),
        barcode TEXT CHECK (barcode IS NULL OR length(trim(barcode)) > 0),
        description TEXT,
        cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
        selling_price INTEGER NOT NULL CHECK (selling_price >= 0),
        image_uri TEXT,
        track_stock INTEGER NOT NULL DEFAULT 1 CHECK (track_stock IN (0, 1)),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX products_business_id_idx ON products (business_id);
      CREATE INDEX products_category_id_idx ON products (category_id);
      CREATE INDEX products_unit_id_idx ON products (unit_id);
      CREATE INDEX products_business_active_idx ON products (business_id, is_active);
      CREATE INDEX products_business_name_idx ON products (business_id, name COLLATE NOCASE);
      CREATE UNIQUE INDEX products_business_sku_idx ON products (business_id, sku COLLATE NOCASE);
      CREATE UNIQUE INDEX products_business_barcode_idx ON products (business_id, barcode COLLATE NOCASE);
    `);
  },
};
