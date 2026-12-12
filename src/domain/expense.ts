import type { PaymentMethod, Wallet } from "./payment";

export const EXPENSE_NOTE_MAX = 200;
export const EXPENSE_CATEGORY_NAME_MAX = 40;
export const OLDEST_EXPENSE_DAYS = 365;

export const EXPENSE_PERIODS = ["today", "week", "month", "last_month", "year", "all"] as const;

export type ExpensePeriod = (typeof EXPENSE_PERIODS)[number];

export const EXPENSE_PERIOD_LABELS: Record<ExpensePeriod, string> = {
  today: "Today",
  week: "Last 7 days",
  month: "This month",
  last_month: "Last month",
  year: "This year",
  all: "All time",
};

export type ExpenseCategory = {
  id: string;
  businessId: string | null;
  name: string;
  icon: string | null;
  color: string | null;
  isDefault: boolean;
  isActive: boolean;
  expenseCount: number;
  createdAt: string;
  updatedAt: string;
};

export type NewExpenseCategory = {
  businessId: string;
  name: string;
  icon: string | null;
  color: string | null;
};

export type Expense = {
  id: string;
  businessId: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string | null;
  categoryColor: string | null;
  amount: number;
  method: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  bankName: string | null;
  note: string | null;
  spentAt: string;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseValues = {
  categoryId: string;
  amount: number;
  method: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  note: string | null;
  spentAt: string;
};

export type ExpenseQuery = {
  from?: string;
  to?: string;
  categoryId?: string;
  limit?: number;
  offset?: number;
};

export type ExpenseCategoryTotal = {
  categoryId: string;
  name: string;
  icon: string | null;
  color: string | null;
  total: number;
  count: number;
};

export type ExpenseSummary = {
  total: number;
  count: number;
  byCategory: ExpenseCategoryTotal[];
};

export function periodRange(period: ExpensePeriod, now = new Date()): { from: string; to: string } | null {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const local = (year: number, month: number, day: number) => new Date(year, month, day).toISOString();
  switch (period) {
    case "today":
      return { from: local(y, m, d), to: local(y, m, d + 1) };
    case "week":
      return { from: local(y, m, d - 6), to: local(y, m, d + 1) };
    case "month":
      return { from: local(y, m, 1), to: local(y, m + 1, 1) };
    case "last_month":
      return { from: local(y, m - 1, 1), to: local(y, m, 1) };
    case "year":
      return { from: local(y, 0, 1), to: local(y + 1, 0, 1) };
    default:
      return null;
  }
}
