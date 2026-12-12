import { runMigrations } from "./migrations";
import { runSeeds } from "./seeds";
import type { Database } from "./types/database.types";

export type InitializationResult = {
  databaseVersion: number;
  seedVersion: number;
};

export async function initializeDatabase(db: Database): Promise<InitializationResult> {
  await db.exec("PRAGMA foreign_keys = ON;");
  const databaseVersion = await runMigrations(db);
  const seedVersion = await runSeeds(db);
  return { databaseVersion, seedVersion };
}

export async function dropAllTables(db: Database): Promise<void> {
  await db.exec(`
    PRAGMA foreign_keys = OFF;
    DROP TABLE IF EXISTS expenses;
    DROP TABLE IF EXISTS expense_categories;
    DROP TABLE IF EXISTS balance_adjustments;
    DROP TABLE IF EXISTS stock_movements;
    DROP TABLE IF EXISTS sale_return_items;
    DROP TABLE IF EXISTS sale_returns;
    DROP TABLE IF EXISTS credit_payments;
    DROP TABLE IF EXISTS sale_payments;
    DROP TABLE IF EXISTS sale_items;
    DROP TABLE IF EXISTS sales;
    DROP TABLE IF EXISTS customers;
    DROP TABLE IF EXISTS banks;
    DROP TABLE IF EXISTS products;
    DROP TABLE IF EXISTS categories;
    DROP TABLE IF EXISTS category_templates;
    DROP TABLE IF EXISTS businesses;
    DROP TABLE IF EXISTS owners;
    DROP TABLE IF EXISTS units;
    DROP TABLE IF EXISTS app_metadata;
    PRAGMA foreign_keys = ON;
  `);
}
