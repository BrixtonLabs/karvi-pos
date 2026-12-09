export type SqlValue = string | number | null;

export type RunResult = {
  changes: number;
};

export interface SqlExecutor {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValue[]): Promise<RunResult>;
  getFirst<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  getAll<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
}

export interface Database extends SqlExecutor {
  transaction<T>(task: (tx: SqlExecutor) => Promise<T>): Promise<T>;
}


export type SqlBoolean = 0 | 1;

export type BusinessRow = {
  id: string;
  name: string;
  business_type: string;
  owner_id: string | null;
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

export type OwnerRow = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
};

export type CategoryRow = {
  id: string;
  business_id: string;
  template_id: string | null;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  is_default: SqlBoolean;
  is_active: SqlBoolean;
  created_at: string;
  updated_at: string;
};

export type CategoryTemplateRow = {
  id: string;
  business_type: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  sort_order: number;
  created_at: string;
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
