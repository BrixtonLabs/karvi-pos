import { getMetadataNumber, METADATA_KEYS, setMetadata } from "../repositories/app-metadata.repository";
import type { Database } from "../types/database.types";

import { initialSchema } from "./001_initial_schema";
import { categoryTemplates } from "./002_category_templates";
import { owners } from "./003_owners";
import { products } from "./004_products";
import { productStock } from "./005_product_stock";
import { stockMovements } from "./006_stock_movements";
import { productLowStockLevel } from "./007_product_low_stock_level";
import { sales } from "./008_sales";
import { saleDiscounts } from "./009_sale_discounts";
import { saleTax } from "./010_sale_tax";
import { salePayments } from "./011_sale_payments";
import type { Migration } from "./types";

export const MIGRATIONS: readonly Migration[] = [initialSchema, categoryTemplates, owners, products, productStock, stockMovements, productLowStockLevel, sales, saleDiscounts, saleTax, salePayments];

export const LATEST_DATABASE_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function runMigrations(db: Database, migrations: readonly Migration[] = MIGRATIONS): Promise<number> {
  await db.exec("CREATE TABLE IF NOT EXISTS app_metadata (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);");

  let current = (await getMetadataNumber(db, METADATA_KEYS.databaseVersion)) ?? 0;

  for (const migration of migrations) {
    if (migration.version <= current) continue;
    await db.transaction(async (tx) => {
      await migration.up(tx);
      await setMetadata(tx, METADATA_KEYS.databaseVersion, String(migration.version));
    });
    current = migration.version;
  }

  return current;
}
