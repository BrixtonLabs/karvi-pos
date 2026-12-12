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
import { paymentWallets } from "./012_payment_wallets";
import { salePaymentSplits } from "./013_sale_payment_splits";
import { saleReturns } from "./014_sale_returns";
import { customers } from "./015_customers";
import { customerCredit } from "./016_customer_credit";
import { expenses } from "./017_expenses";
import type { Migration } from "./types";

export const MIGRATIONS: readonly Migration[] = [initialSchema, categoryTemplates, owners, products, productStock, stockMovements, productLowStockLevel, sales, saleDiscounts, saleTax, salePayments, paymentWallets, salePaymentSplits, saleReturns, customers, customerCredit, expenses];

export const LATEST_DATABASE_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function runMigrations(db: Database, migrations: readonly Migration[] = MIGRATIONS): Promise<number> {
  await db.exec("CREATE TABLE IF NOT EXISTS app_metadata (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);");

  let current = (await getMetadataNumber(db, METADATA_KEYS.databaseVersion)) ?? 0;

  for (const migration of migrations) {
    if (migration.version <= current) continue;
    if (migration.rebuildsTables) await db.exec("PRAGMA foreign_keys = OFF;");
    try {
      await db.transaction(async (tx) => {
        await migration.up(tx);
        if (migration.rebuildsTables) {
          const broken = await tx.getAll<{ table: string }>("PRAGMA foreign_key_check;");
          if (broken.length > 0) throw new Error(`Migration ${migration.version} left broken references in ${broken[0].table}.`);
        }
        await setMetadata(tx, METADATA_KEYS.databaseVersion, String(migration.version));
      });
    } finally {
      if (migration.rebuildsTables) await db.exec("PRAGMA foreign_keys = ON;");
    }
    current = migration.version;
  }

  return current;
}
