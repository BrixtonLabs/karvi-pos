import type { Migration } from "./types";

export const customers: Migration = {
  version: 15,
  name: "customers",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE customers (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE RESTRICT,
        name TEXT NOT NULL CHECK (length(trim(name)) > 0),
        phone TEXT NOT NULL CHECK (length(phone) >= 7),
        address TEXT,
        note TEXT,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE UNIQUE INDEX customers_business_phone_idx ON customers (business_id, phone);
      CREATE INDEX customers_business_name_idx ON customers (business_id, is_active, name COLLATE NOCASE);

      ALTER TABLE sales ADD COLUMN customer_id TEXT REFERENCES customers (id) ON DELETE RESTRICT;
      CREATE INDEX sales_customer_idx ON sales (customer_id, created_at);
    `);
  },
};
