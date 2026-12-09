import type { Migration } from "./types";

export const initialSchema: Migration = {
  version: 1,
  name: "initial_schema",
  async up(tx) {
    await tx.exec(`
      CREATE TABLE IF NOT EXISTS app_metadata (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      CREATE TABLE businesses (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        business_type TEXT NOT NULL,
        owner_name TEXT,
        phone TEXT,
        email TEXT,
        country TEXT NOT NULL DEFAULT 'NP',
        currency TEXT NOT NULL DEFAULT 'NPR',
        timezone TEXT NOT NULL DEFAULT 'Asia/Kathmandu',
        address TEXT,
        tax_enabled INTEGER NOT NULL DEFAULT 0 CHECK (tax_enabled IN (0, 1)),
        default_tax_rate REAL CHECK (default_tax_rate IS NULL OR (default_tax_rate >= 0 AND default_tax_rate <= 100)),
        stock_tracking_enabled INTEGER NOT NULL DEFAULT 1 CHECK (stock_tracking_enabled IN (0, 1)),
        low_stock_alert_enabled INTEGER NOT NULL DEFAULT 1 CHECK (low_stock_alert_enabled IN (0, 1)),
        onboarding_completed INTEGER NOT NULL DEFAULT 0 CHECK (onboarding_completed IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE categories (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
        template_key TEXT,
        name TEXT NOT NULL,
        description TEXT,
        icon TEXT,
        color TEXT,
        is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX idx_categories_business_active ON categories (business_id, is_active);

      -- A template can be copied into a business at most once, so re-seeding never
      -- duplicates (or overwrites) a category the user has since renamed.
      CREATE UNIQUE INDEX idx_categories_business_template
        ON categories (business_id, template_key)
        WHERE template_key IS NOT NULL;

      CREATE TABLE units (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        symbol TEXT NOT NULL,
        unit_type TEXT NOT NULL CHECK (unit_type IN ('count', 'weight', 'volume', 'length', 'packaging')),
        is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX idx_units_type_active ON units (unit_type, is_active);
    `);
  },
};
