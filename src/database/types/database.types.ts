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

export type ProductRow = {
  id: string;
  business_id: string;
  category_id: string | null;
  unit_id: string | null;
  name: string;
  sku: string | null;
  barcode: string | null;
  description: string | null;
  cost_price: number;
  selling_price: number;
  image_uri: string | null;
  track_stock: SqlBoolean;
  stock_quantity: number;
  low_stock_level: number | null;
  is_active: SqlBoolean;
  created_at: string;
  updated_at: string;
};

export type ProductWithRelationsRow = ProductRow & {
  category_name: string | null;
  category_active: SqlBoolean | null;
  unit_name: string | null;
  unit_symbol: string | null;
};

export type StockMovementRow = {
  id: string;
  business_id: string;
  product_id: string;
  reason: string;
  quantity_change: number;
  quantity_after: number;
  note: string | null;
  sale_id: string | null;
  sale_return_id: string | null;
  created_at: string;
};

export type SaleRow = {
  id: string;
  business_id: string;
  sale_number: number;
  item_count: number;
  subtotal: number;
  discount_type: string | null;
  discount_value: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  customer_id: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  created_at: string;
};

export type CustomerRow = {
  id: string;
  business_id: string;
  name: string;
  phone: string;
  address: string | null;
  note: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
  sale_count?: number;
  spent?: number | null;
  last_sale_at?: string | null;
  balance?: number | null;
};

export type SalePaymentRow = {
  id: string;
  sale_id: string;
  method: string;
  wallet: string | null;
  bank_id: string | null;
  bank_name: string | null;
  amount: number;
  position: number;
};

export type BankRow = {
  id: string;
  business_id: string;
  name: string;
  account_number: string | null;
  is_active: SqlBoolean;
  created_at: string;
  updated_at: string;
};

export type BalanceAdjustmentRow = {
  id: string;
  business_id: string;
  kind: string;
  method: string;
  wallet: string | null;
  bank_id: string | null;
  amount: number;
  note: string | null;
  created_at: string;
  bank_name: string | null;
};

export type SaleItemRow = {
  id: string;
  sale_id: string;
  product_id: string;
  product_name: string;
  unit_symbol: string | null;
  quantity: number;
  unit_price: number;
  cost_price: number;
  discount_type: string | null;
  discount_value: number;
  discount_amount: number;
  line_total: number;
  position: number;
  returned_quantity?: number;
};

export type SaleReturnRow = {
  id: string;
  business_id: string;
  sale_id: string;
  return_number: number;
  item_count: number;
  refund_amount: number;
  refund_method: string;
  credit_amount: number;
  wallet: string | null;
  bank_id: string | null;
  bank_name: string | null;
  note: string | null;
  created_at: string;
};

export type SaleReturnItemRow = {
  id: string;
  return_id: string;
  sale_item_id: string;
  product_id: string;
  product_name: string;
  unit_symbol: string | null;
  quantity: number;
  amount: number;
  position: number;
};

export type CreditPaymentRow = {
  id: string;
  business_id: string;
  customer_id: string;
  amount: number;
  method: string;
  wallet: string | null;
  bank_id: string | null;
  bank_name: string | null;
  note: string | null;
  paid_at: string;
  created_at: string;
};

export type CreditEntryRow = {
  kind: string;
  id: string;
  sale_id: string | null;
  number: number | null;
  at: string;
  amount: number;
  method: string | null;
  wallet: string | null;
  bank_name: string | null;
  note: string | null;
  balance_after: number;
};

export type ExpenseCategoryRow = {
  id: string;
  business_id: string | null;
  name: string;
  icon: string | null;
  color: string | null;
  is_default: number;
  is_active: number;
  expense_count?: number | null;
  created_at: string;
  updated_at: string;
};

export type ExpenseRow = {
  id: string;
  business_id: string;
  category_id: string;
  category_name: string;
  category_icon: string | null;
  category_color: string | null;
  amount: number;
  method: string;
  wallet: string | null;
  bank_id: string | null;
  bank_name: string | null;
  note: string | null;
  spent_at: string;
  created_at: string;
  updated_at: string;
};
