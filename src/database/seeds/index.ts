import { getMetadataNumber, METADATA_KEYS, setMetadata } from "../repositories/app-metadata.repository";
import type { Database, SqlExecutor } from "../types/database.types";

import { seedDefaultUnits } from "./units.seed";

export type Seed = {
  /** Strictly increasing. Add a new seed (never edit a shipped one) to ship more reference data. */
  version: number;
  name: string;
  run(tx: SqlExecutor): Promise<void>;
};

export const SEEDS: readonly Seed[] = [{ version: 1, name: "default_units", run: seedDefaultUnits }];

export const LATEST_SEED_VERSION = SEEDS[SEEDS.length - 1].version;

/**
 * Applies reference-data seeds newer than the stored `seed_version`. Seeds are also
 * written to be idempotent on their own, so a re-run can never duplicate rows.
 *
 * Category templates are not seeded here: they live in code (`categories.seed.ts`) and are
 * copied into a business when it is created.
 */
export async function runSeeds(db: Database, seeds: readonly Seed[] = SEEDS): Promise<number> {
  let current = (await getMetadataNumber(db, METADATA_KEYS.seedVersion)) ?? 0;

  for (const seed of seeds) {
    if (seed.version <= current) continue;
    await db.transaction(async (tx) => {
      await seed.run(tx);
      await setMetadata(tx, METADATA_KEYS.seedVersion, String(seed.version));
    });
    current = seed.version;
  }

  return current;
}
