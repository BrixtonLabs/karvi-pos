import type {
  Expense,
  ExpenseCategory,
  ExpenseQuery,
  ExpenseSummary,
  ExpenseValues,
  NewExpenseCategory,
} from "@/domain/expense";
import type { AccountTotal } from "@/domain/payment";

import type { ExpenseCategoryRow, ExpenseRow, SqlExecutor, SqlValue } from "../types/database.types";
import { fromSqlBoolean, newId, nowIso, toSqlBoolean } from "../utils";

import { toPaymentMethod, toWallet } from "./sale.repository";

export const DEFAULT_EXPENSE_PAGE_SIZE = 30;
const MAX_EXPENSE_PAGE_SIZE = 200;

const CATEGORY_SELECT = `SELECT ec.*, (SELECT COUNT(*) FROM expenses e WHERE e.category_id = ec.id AND e.business_id = ?) AS expense_count
  FROM expense_categories ec`;

const EXPENSE_SELECT = `SELECT e.*, ec.name AS category_name, ec.icon AS category_icon, ec.color AS category_color, b.name AS bank_name
  FROM expenses e
  JOIN expense_categories ec ON ec.id = e.category_id
  LEFT JOIN banks b ON b.id = e.bank_id`;

function toCategory(row: ExpenseCategoryRow): ExpenseCategory {
  return {
    id: row.id,
    businessId: row.business_id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    isDefault: fromSqlBoolean(row.is_default),
    isActive: fromSqlBoolean(row.is_active),
    expenseCount: row.expense_count ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    businessId: row.business_id,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryIcon: row.category_icon,
    categoryColor: row.category_color,
    amount: row.amount,
    method: toPaymentMethod(row.method),
    wallet: toWallet(row.wallet),
    bankId: row.bank_id,
    bankName: row.bank_name,
    note: row.note,
    spentAt: row.spent_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getExpenseCategories(db: SqlExecutor, businessId: string): Promise<ExpenseCategory[]> {
  const rows = await db.getAll<ExpenseCategoryRow>(
    `${CATEGORY_SELECT} WHERE ec.business_id IS NULL OR ec.business_id = ? ORDER BY ec.is_default DESC, ec.name COLLATE NOCASE ASC`,
    [businessId, businessId],
  );
  return rows.map(toCategory);
}

export async function getExpenseCategoryById(db: SqlExecutor, businessId: string, id: string): Promise<ExpenseCategory | null> {
  const row = await db.getFirst<ExpenseCategoryRow>(`${CATEGORY_SELECT} WHERE ec.id = ? AND (ec.business_id IS NULL OR ec.business_id = ?)`, [
    businessId,
    id,
    businessId,
  ]);
  return row ? toCategory(row) : null;
}

export async function findExpenseCategoryByName(db: SqlExecutor, businessId: string, name: string): Promise<ExpenseCategory | null> {
  const row = await db.getFirst<ExpenseCategoryRow>(
    `${CATEGORY_SELECT} WHERE (ec.business_id IS NULL OR ec.business_id = ?) AND ec.name = ? COLLATE NOCASE`,
    [businessId, businessId, name.trim()],
  );
  return row ? toCategory(row) : null;
}

export async function createExpenseCategory(db: SqlExecutor, input: NewExpenseCategory): Promise<ExpenseCategory> {
  const id = newId();
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO expense_categories (id, business_id, name, icon, color, is_default, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, 1, ?, ?)`,
    [id, input.businessId, input.name.trim(), input.icon, input.color, timestamp, timestamp],
  );
  const created = await getExpenseCategoryById(db, input.businessId, id);
  if (!created) throw new Error("Expense category was not saved.");
  return created;
}

export async function updateExpenseCategory(
  db: SqlExecutor,
  businessId: string,
  id: string,
  changes: { name: string; icon: string | null; color: string | null },
): Promise<void> {
  await db.run("UPDATE expense_categories SET name = ?, icon = ?, color = ?, updated_at = ? WHERE id = ? AND business_id = ?", [
    changes.name.trim(),
    changes.icon,
    changes.color,
    nowIso(),
    id,
    businessId,
  ]);
}

export async function setExpenseCategoryActive(db: SqlExecutor, businessId: string, id: string, active: boolean): Promise<void> {
  await db.run("UPDATE expense_categories SET is_active = ?, updated_at = ? WHERE id = ? AND business_id = ?", [toSqlBoolean(active), nowIso(), id, businessId]);
}

export async function deleteExpenseCategory(db: SqlExecutor, businessId: string, id: string): Promise<void> {
  await db.run("DELETE FROM expense_categories WHERE id = ? AND business_id = ?", [id, businessId]);
}

export async function getExpenseById(db: SqlExecutor, businessId: string, id: string): Promise<Expense | null> {
  const row = await db.getFirst<ExpenseRow>(`${EXPENSE_SELECT} WHERE e.id = ? AND e.business_id = ?`, [id, businessId]);
  return row ? toExpense(row) : null;
}

function expenseFilter(businessId: string, query: ExpenseQuery): { where: string; params: SqlValue[] } {
  const where = ["e.business_id = ?"];
  const params: SqlValue[] = [businessId];
  if (query.from) {
    where.push("e.spent_at >= ?");
    params.push(query.from);
  }
  if (query.to) {
    where.push("e.spent_at < ?");
    params.push(query.to);
  }
  if (query.categoryId) {
    where.push("e.category_id = ?");
    params.push(query.categoryId);
  }
  return { where: where.join(" AND "), params };
}

export async function getExpenses(db: SqlExecutor, businessId: string, query: ExpenseQuery = {}): Promise<Expense[]> {
  const limit = Math.min(Math.max(query.limit ?? DEFAULT_EXPENSE_PAGE_SIZE, 1), MAX_EXPENSE_PAGE_SIZE);
  const offset = Math.max(query.offset ?? 0, 0);
  const { where, params } = expenseFilter(businessId, query);
  const rows = await db.getAll<ExpenseRow>(`${EXPENSE_SELECT} WHERE ${where} ORDER BY e.spent_at DESC, e.created_at DESC LIMIT ? OFFSET ?`, [
    ...params,
    limit,
    offset,
  ]);
  return rows.map(toExpense);
}

export async function getExpenseSummary(db: SqlExecutor, businessId: string, query: ExpenseQuery = {}): Promise<ExpenseSummary> {
  const { where, params } = expenseFilter(businessId, query);
  const rows = await db.getAll<{ category_id: string; name: string; icon: string | null; color: string | null; total: number; count: number }>(
    `SELECT e.category_id, ec.name, ec.icon, ec.color, SUM(e.amount) AS total, COUNT(*) AS count
       FROM expenses e JOIN expense_categories ec ON ec.id = e.category_id
      WHERE ${where}
      GROUP BY e.category_id
      ORDER BY total DESC, ec.name COLLATE NOCASE ASC`,
    params,
  );
  const byCategory = rows.map((row) => ({ categoryId: row.category_id, name: row.name, icon: row.icon, color: row.color, total: row.total, count: row.count }));
  return {
    total: byCategory.reduce((sum, entry) => sum + entry.total, 0),
    count: byCategory.reduce((sum, entry) => sum + entry.count, 0),
    byCategory,
  };
}

export async function createExpense(db: SqlExecutor, businessId: string, values: ExpenseValues): Promise<Expense> {
  const id = newId();
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO expenses (id, business_id, category_id, amount, method, wallet, bank_id, note, spent_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, businessId, values.categoryId, values.amount, values.method, values.wallet, values.bankId, values.note, values.spentAt, timestamp, timestamp],
  );
  const created = await getExpenseById(db, businessId, id);
  if (!created) throw new Error("Expense was not saved.");
  return created;
}

export async function updateExpense(db: SqlExecutor, businessId: string, id: string, values: ExpenseValues): Promise<void> {
  await db.run(
    `UPDATE expenses SET category_id = ?, amount = ?, method = ?, wallet = ?, bank_id = ?, note = ?, spent_at = ?, updated_at = ?
      WHERE id = ? AND business_id = ?`,
    [values.categoryId, values.amount, values.method, values.wallet, values.bankId, values.note, values.spentAt, nowIso(), id, businessId],
  );
}

export async function deleteExpense(db: SqlExecutor, businessId: string, id: string): Promise<void> {
  await db.run("DELETE FROM expenses WHERE id = ? AND business_id = ?", [id, businessId]);
}

export async function getExpenseTotalsByAccount(db: SqlExecutor, businessId: string): Promise<AccountTotal[]> {
  const rows = await db.getAll<{ method: string; wallet: string | null; bank_id: string | null; total: number }>(
    "SELECT method, wallet, bank_id, SUM(amount) AS total FROM expenses WHERE business_id = ? GROUP BY method, wallet, bank_id",
    [businessId],
  );
  return rows.map((row) => ({ method: toPaymentMethod(row.method), wallet: toWallet(row.wallet), bankId: row.bank_id, total: -row.total }));
}
