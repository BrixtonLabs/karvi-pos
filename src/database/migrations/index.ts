import { getMetadataNumber, METADATA_KEYS, setMetadata } from "../repositories/app-metadata.repository";
import type { Database } from "../types/database.types";

import { initialSchema } from "./001_initial_schema";
import type { Migration } from "./types";

export const MIGRATIONS: readonly Migration[] = [initialSchema];

export const LATEST_DATABASE_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/**
 * Applies every migration newer than the stored `database_version`.
 * Each migration and its version bump commit together, so a failed migration leaves
 * the database at the previous version and is retried on the next launch.
 */
export async function runMigrations(db: Database, migrations: readonly Migration[] = MIGRATIONS): Promise<number> {
  // The version is stored in app_metadata, so that table must exist before anything is read.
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
