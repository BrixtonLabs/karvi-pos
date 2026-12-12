import { getMetadataNumber, METADATA_KEYS, setMetadata } from "../repositories/app-metadata.repository";
import type { Database, SqlExecutor } from "../types/database.types";

import { seedCategoryTemplates } from "./category-templates.seed";
import { seedExpenseCategories } from "./expense-categories.seed";
import { seedDefaultUnits } from "./units.seed";

export type Seed = {
  version: number;
  name: string;
  run(tx: SqlExecutor): Promise<void>;
};

export const SEEDS: readonly Seed[] = [
  { version: 1, name: "default_units", run: seedDefaultUnits },
  { version: 2, name: "category_templates", run: seedCategoryTemplates },
  { version: 3, name: "expense_categories", run: seedExpenseCategories },
];

export const LATEST_SEED_VERSION = SEEDS[SEEDS.length - 1].version;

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
