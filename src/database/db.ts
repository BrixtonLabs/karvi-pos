import { openDatabaseAsync } from "expo-sqlite";

import { createExpoSqliteAdapter } from "./adapters/expo-sqlite-adapter";
import { dropAllTables, initializeDatabase } from "./initialize";
import type { Database } from "./types/database.types";

export const DATABASE_NAME = "karvi.db";

let databasePromise: Promise<Database> | null = null;

async function openAndInitialize(): Promise<Database> {
  const native = await openDatabaseAsync(DATABASE_NAME);
  await native.execAsync("PRAGMA journal_mode = WAL;");
  const db = createExpoSqliteAdapter(native);
  await initializeDatabase(db);
  return db;
}

/**
 * The app's single, initialized database. The first call opens SQLite, runs migrations
 * and seeds; concurrent and later calls share that same promise, so initialization never
 * runs twice. A failure clears the cached promise so the next call retries.
 */
export function getDatabase(): Promise<Database> {
  if (!databasePromise) {
    databasePromise = openAndInitialize().catch((error: unknown) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

/** Development only: wipes all local data and re-runs migrations and seeds. */
export async function resetDatabase(): Promise<void> {
  const db = await getDatabase();
  await dropAllTables(db);
  await initializeDatabase(db);
}
