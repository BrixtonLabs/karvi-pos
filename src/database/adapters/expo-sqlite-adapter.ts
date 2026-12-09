import type { SQLiteBindValue, SQLiteDatabase } from "expo-sqlite";

import type { Database, SqlExecutor, SqlValue } from "../types/database.types";

function toBindParams(params: readonly SqlValue[] = []): SQLiteBindValue[] {
  return [...params];
}

function createExecutor(native: SQLiteDatabase): SqlExecutor {
  return {
    exec: (sql) => native.execAsync(sql),
    run: async (sql, params) => {
      const result = await native.runAsync(sql, toBindParams(params));
      return { changes: result.changes };
    },
    getFirst: <T>(sql: string, params?: readonly SqlValue[]) => native.getFirstAsync<T>(sql, toBindParams(params)),
    getAll: <T>(sql: string, params?: readonly SqlValue[]) => native.getAllAsync<T>(sql, toBindParams(params)),
  };
}

/**
 * Wraps an expo-sqlite connection in the app's `Database` contract.
 *
 * Transactions use `withTransactionAsync` on the main connection (not
 * `withExclusiveTransactionAsync`, which opens a second connection where
 * `PRAGMA foreign_keys` would be off). Because that transaction is not exclusive,
 * every top-level operation goes through a serial queue: nothing outside a
 * transaction can interleave with the statements inside it.
 */
export function createExpoSqliteAdapter(native: SQLiteDatabase): Database {
  const executor = createExecutor(native);
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const next = queue.then(operation, operation);
    queue = next.catch(() => undefined);
    return next;
  }

  return {
    exec: (sql) => enqueue(() => executor.exec(sql)),
    run: (sql, params) => enqueue(() => executor.run(sql, params)),
    getFirst: (sql, params) => enqueue(() => executor.getFirst(sql, params)),
    getAll: (sql, params) => enqueue(() => executor.getAll(sql, params)),
    transaction: (task) =>
      enqueue(async () => {
        let result!: Awaited<ReturnType<typeof task>>;
        await native.withTransactionAsync(async () => {
          result = await task(executor);
        });
        return result;
      }),
  };
}
