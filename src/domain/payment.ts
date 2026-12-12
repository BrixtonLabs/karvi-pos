export const PAYMENT_METHODS = ["cash", "wallet", "bank_transfer"] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  wallet: "Wallet",
  bank_transfer: "Bank transfer",
};

export const DEFAULT_PAYMENT_METHOD: PaymentMethod = "cash";

export const SALE_PAYMENT_METHODS = [...PAYMENT_METHODS, "credit"] as const;

export type SalePaymentMethod = (typeof SALE_PAYMENT_METHODS)[number];

export const SALE_PAYMENT_METHOD_LABELS: Record<SalePaymentMethod, string> = {
  ...PAYMENT_METHOD_LABELS,
  credit: "Udharo",
};

export const CREDIT_LABEL = "Udharo (credit)";

export const WALLETS = ["esewa", "khalti"] as const;

export type Wallet = (typeof WALLETS)[number];

export const WALLET_LABELS: Record<Wallet, string> = {
  esewa: "eSewa",
  khalti: "Khalti",
};

export const BANK_NAME_MAX = 60;
export const BANK_ACCOUNT_MAX = 40;
export const BALANCE_NOTE_MAX = 200;

export const BALANCE_ACTIONS = ["add", "remove", "opening"] as const;

export type BalanceAction = (typeof BALANCE_ACTIONS)[number];

export const BALANCE_ACTION_LABELS: Record<BalanceAction, string> = {
  add: "Add money",
  remove: "Take out money",
  opening: "Opening balance",
};

export const BALANCE_ENTRY_KINDS = ["adjustment", "opening"] as const;

export type BalanceEntryKind = (typeof BALANCE_ENTRY_KINDS)[number];

export const MAX_SALE_PAYMENTS = 4;

export type SalePaymentInput = {
  method: SalePaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  amount?: number | null;
};

export type SalePaymentLine = {
  id: string;
  saleId: string;
  method: SalePaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  bankName: string | null;
  amount: number;
  position: number;
};

export type NewSalePaymentLine = Omit<SalePaymentLine, "id" | "bankName">;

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

export type BalanceAccount = { method: "cash" } | { method: "wallet"; wallet: Wallet } | { method: "bank_transfer"; bankId: string };

export type BalanceAdjustment = {
  id: string;
  businessId: string;
  kind: BalanceEntryKind;
  method: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  bankName: string | null;
  amount: number;
  note: string | null;
  createdAt: string;
};

export type NewBalanceAdjustment = {
  businessId: string;
  kind: BalanceEntryKind;
  account: BalanceAccount;
  amount: number;
  note: string | null;
};

export type AccountTotal = {
  method: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  total: number;
};

export type BankBalance = {
  bank: Bank;
  balance: number;
  opening: number;
};

export type Balances = {
  cash: number;
  wallets: Record<Wallet, number>;
  banks: BankBalance[];
  openings: { cash: number; wallets: Record<Wallet, number> };
};

export type PaymentTotals = {
  cash: number;
  wallets: Record<Wallet, number>;
  bankTransfer: number;
  credit: number;
};

export const NO_WALLET_TOTALS: Record<Wallet, number> = { esewa: 0, khalti: 0 };

export const NO_PAYMENT_TOTALS: PaymentTotals = { cash: 0, wallets: NO_WALLET_TOTALS, bankTransfer: 0, credit: 0 };

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly unknown[]).includes(value);
}

export function isSalePaymentMethod(value: unknown): value is SalePaymentMethod {
  return (SALE_PAYMENT_METHODS as readonly unknown[]).includes(value);
}

export function creditAmountOf(payments: readonly { method: SalePaymentMethod; amount: number }[]): number {
  return payments.filter((payment) => payment.method === "credit").reduce((sum, payment) => sum + payment.amount, 0);
}

export function isWallet(value: unknown): value is Wallet {
  return (WALLETS as readonly unknown[]).includes(value);
}

export function accountWallet(account: BalanceAccount): Wallet | null {
  return account.method === "wallet" ? account.wallet : null;
}

export function accountBankId(account: BalanceAccount): string | null {
  return account.method === "bank_transfer" ? account.bankId : null;
}

export function sameAccount(entry: { method: PaymentMethod; wallet: Wallet | null; bankId: string | null }, account: BalanceAccount): boolean {
  return entry.method === account.method && entry.wallet === accountWallet(account) && entry.bankId === accountBankId(account);
}

type LabelledPayment = { method: SalePaymentMethod; wallet: Wallet | null; bankName: string | null };

export function paymentLabel(payment: LabelledPayment): string {
  if (payment.method === "wallet" && payment.wallet) return WALLET_LABELS[payment.wallet];
  if (payment.method === "bank_transfer" && payment.bankName) return `${PAYMENT_METHOD_LABELS.bank_transfer} · ${payment.bankName}`;
  if (payment.method === "credit") return CREDIT_LABEL;
  return SALE_PAYMENT_METHOD_LABELS[payment.method];
}

export function shortPaymentLabel(payment: LabelledPayment): string {
  if (payment.method === "wallet" && payment.wallet) return WALLET_LABELS[payment.wallet];
  if (payment.method === "bank_transfer" && payment.bankName) return payment.bankName;
  return SALE_PAYMENT_METHOD_LABELS[payment.method];
}

export function salePaymentsLabel(payments: readonly LabelledPayment[]): string {
  if (payments.length === 0) return PAYMENT_METHOD_LABELS.cash;
  if (payments.length === 1) return paymentLabel(payments[0]);
  return [...new Set(payments.map(shortPaymentLabel))].join(" + ");
}

export function accountLabel(account: BalanceAccount, bankName?: string | null): string {
  if (account.method === "wallet") return WALLET_LABELS[account.wallet];
  if (account.method === "bank_transfer") return bankName ?? "Bank";
  return PAYMENT_METHOD_LABELS.cash;
}

export function bankTotal(balances: Balances): number {
  return balances.banks.reduce((sum, entry) => sum + entry.balance, 0);
}
