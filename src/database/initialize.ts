import { runMigrations } from "./migrations";
import { runSeeds } from "./seeds";
import type { Database } from "./types/database.types";

export type InitializationResult = {
  databaseVersion: number;
  seedVersion: number;
};

/**
 * Brings a database up to date: schema migrations first, then reference-data seeds.
 * Safe to run on every launch: both steps only apply what is missing.
 */
export async function initializeDatabase(db: Database): Promise<InitializationResult> {
  await db.exec("PRAGMA foreign_keys = ON;");
  const databaseVersion = await runMigrations(db);
  const seedVersion = await runSeeds(db);
  return { databaseVersion, seedVersion };
}

/** Development helper: drops every table so the next initialization starts fresh. */
export async function dropAllTables(db: Database): Promise<void> {
  await db.exec(`
    PRAGMA foreign_keys = OFF;
    DROP TABLE IF EXISTS categories;
    DROP TABLE IF EXISTS businesses;
    DROP TABLE IF EXISTS units;
    DROP TABLE IF EXISTS app_metadata;
    PRAGMA foreign_keys = ON;
  `);
}
