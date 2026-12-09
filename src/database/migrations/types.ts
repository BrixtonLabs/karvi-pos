import type { SqlExecutor } from "../types/database.types";

export type Migration = {
  /** Strictly increasing, starting at 1. Never renumber or edit a shipped migration. */
  version: number;
  name: string;
  up(tx: SqlExecutor): Promise<void>;
};
