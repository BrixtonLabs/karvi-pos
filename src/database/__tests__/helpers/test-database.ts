/// <reference types="node" />
import { DatabaseSync } from "node:sqlite";

import type { Database, SqlExecutor, SqlValue } from "@/database/types/database.types";

/**
 * A `Database` backed by Node's built-in SQLite, so repository tests run the real SQL
 * against a real SQLite engine without the expo-sqlite native module.
 */
export function createTestDatabase(): Database & { close: () => void } {
  const native = new DatabaseSync(":memory:");
  native.exec("PRAGMA foreign_keys = ON;");

  const executor: SqlExecutor = {
    exec: async (sql) => {
      native.exec(sql);
    },
    run: async (sql, params: readonly SqlValue[] = []) => {
      const result = native.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    getFirst: async <T>(sql: string, params: readonly SqlValue[] = []) => (native.prepare(sql).get(...params) as T | undefined) ?? null,
    getAll: async <T>(sql: string, params: readonly SqlValue[] = []) => native.prepare(sql).all(...params) as T[],
  };

  return {
    ...executor,
    transaction: async (task) => {
      native.exec("BEGIN");
      try {
        const result = await task(executor);
        native.exec("COMMIT");
        return result;
      } catch (error) {
        native.exec("ROLLBACK");
        throw error;
      }
    },
    close: () => native.close(),
  };
}
