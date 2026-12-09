/**
 * Database-agnostic contracts used by repositories, migrations and seeds.
 *
 * Repositories depend on these interfaces instead of `expo-sqlite` directly, so the same
 * SQL runs against the on-device database in the app and an in-memory SQLite in tests.
 */

export type SqlValue = string | number | null;

export type RunResult = {
  changes: number;
};

/** Anything that can execute SQL: the database itself or an open transaction. */
export interface SqlExecutor {
  /** Executes one or more statements without parameters (DDL, pragmas). */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValue[]): Promise<RunResult>;
  getFirst<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  getAll<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
}

export interface Database extends SqlExecutor {
  /**
   * Runs `task` inside a transaction. Commits when it resolves, rolls back when it throws.
   * Every query inside the task must use the `tx` executor it receives.
   */
  transaction<T>(task: (tx: SqlExecutor) => Promise<T>): Promise<T>;
}

/* -------------------------------------------------------------------------- */
/*                                  Row types                                 */
/* -------------------------------------------------------------------------- */

/** SQLite has no boolean type; flags are stored as 0/1 integers. */
export type SqlBoolean = 0 | 1;

export type BusinessRow = {
  id: string;
  name: string;
  business_type: string;
  owner_name: string | null;
  phone: string | null;
  email: string | null;
  country: string;
  currency: string;
  timezone: string;
  address: string | null;
  tax_enabled: SqlBoolean;
  default_tax_rate: number | null;
  stock_tracking_enabled: SqlBoolean;
  low_stock_alert_enabled: SqlBoolean;
  onboarding_completed: SqlBoolean;
  created_at: string;
  updated_at: string;
};

export type CategoryRow = {
  id: string;
  business_id: string;
  template_key: string | null;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  is_default: SqlBoolean;
  is_active: SqlBoolean;
  created_at: string;
  updated_at: string;
};

export type UnitRow = {
  id: string;
  name: string;
  symbol: string;
  unit_type: string;
  is_default: SqlBoolean;
  is_active: SqlBoolean;
  created_at: string;
  updated_at: string;
};
