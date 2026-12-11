import type { SqlExecutor } from "../types/database.types";

export const METADATA_KEYS = {
  databaseVersion: "database_version",
  seedVersion: "seed_version",
  onboardingCompleted: "onboarding_completed",
  activeBusinessId: "active_business_id",
  receiptFolderUri: "receipt_folder_uri",
} as const;

export type MetadataKey = (typeof METADATA_KEYS)[keyof typeof METADATA_KEYS];

export async function getMetadata(db: SqlExecutor, key: MetadataKey): Promise<string | null> {
  const row = await db.getFirst<{ value: string }>("SELECT value FROM app_metadata WHERE key = ?", [key]);
  return row?.value ?? null;
}

export async function getMetadataNumber(db: SqlExecutor, key: MetadataKey): Promise<number | null> {
  const value = await getMetadata(db, key);
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function setMetadata(db: SqlExecutor, key: MetadataKey, value: string): Promise<void> {
  await db.run(
    "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    [key, value],
  );
}

export async function deleteMetadata(db: SqlExecutor, key: MetadataKey): Promise<void> {
  await db.run("DELETE FROM app_metadata WHERE key = ?", [key]);
}

export async function isOnboardingCompleted(db: SqlExecutor): Promise<boolean> {
  return (await getMetadata(db, METADATA_KEYS.onboardingCompleted)) === "1";
}
