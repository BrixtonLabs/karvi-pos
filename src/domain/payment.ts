export const PAYMENT_METHODS = ["cash", "online", "bank_transfer"] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  online: "Online",
  bank_transfer: "Bank transfer",
};

export const DEFAULT_PAYMENT_METHOD: PaymentMethod = "cash";

export const BANK_NAME_MAX = 60;
export const BANK_ACCOUNT_MAX = 40;
export const BALANCE_NOTE_MAX = 200;

export const BALANCE_DIRECTIONS = ["add", "remove"] as const;

export type BalanceDirection = (typeof BALANCE_DIRECTIONS)[number];

export const BALANCE_DIRECTION_LABELS: Record<BalanceDirection, string> = {
  add: "Add money",
  remove: "Take out money",
};

export type SalePayment = {
  method: PaymentMethod;
  bankId: string | null;
};

export type Bank = {
  id: string;
  businessId: string;
  name: string;
  accountNumber: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NewBank = {
  businessId: string;
  name: string;
  accountNumber: string | null;
};

export type BalanceAccount = { method: "cash" } | { method: "online" } | { method: "bank_transfer"; bankId: string };

export type BalanceAdjustment = {
  id: string;
  businessId: string;
  method: PaymentMethod;
  bankId: string | null;
  bankName: string | null;
  amount: number;
  note: string | null;
  createdAt: string;
};

export type NewBalanceAdjustment = {
  businessId: string;
  method: PaymentMethod;
  bankId: string | null;
  amount: number;
  note: string | null;
};

export type AccountTotal = {
  method: PaymentMethod;
  bankId: string | null;
  total: number;
};

export type BankBalance = {
  bank: Bank;
  balance: number;
};

export type Balances = {
  cash: number;
  online: number;
  banks: BankBalance[];
};

export type PaymentTotals = Record<PaymentMethod, number>;

export const NO_PAYMENT_TOTALS: PaymentTotals = { cash: 0, online: 0, bank_transfer: 0 };

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly unknown[]).includes(value);
}

export function paymentLabel(method: PaymentMethod, bankName: string | null): string {
  return method === "bank_transfer" && bankName ? `${PAYMENT_METHOD_LABELS[method]} · ${bankName}` : PAYMENT_METHOD_LABELS[method];
}

export function accountLabel(account: BalanceAccount, bankName?: string | null): string {
  return account.method === "bank_transfer" ? (bankName ?? "Bank") : PAYMENT_METHOD_LABELS[account.method];
}

export function bankTotal(balances: Balances): number {
  return balances.banks.reduce((sum, entry) => sum + entry.balance, 0);
}
