import type { SqlExecutor } from "../types/database.types";

export type Migration = {
  version: number;
  name: string;
  up(tx: SqlExecutor): Promise<void>;
};
