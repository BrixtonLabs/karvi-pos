import type { SqlExecutor } from "../types/database.types";

export type Migration = {
  version: number;
  name: string;
  rebuildsTables?: boolean;
  up(tx: SqlExecutor): Promise<void>;
};
