import { getBankById } from "@/database/repositories/bank.repository";
import {
  createExpense,
  createExpenseCategory,
  deleteExpense,
  deleteExpenseCategory,
  findExpenseCategoryByName,
  getExpenseById,
  getExpenseCategories,
  getExpenseCategoryById,
  getExpenses,
  getExpenseSummary,
  setExpenseCategoryActive,
  updateExpense,
  updateExpenseCategory,
} from "@/database/repositories/expense.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import type { Expense, ExpenseCategory, ExpenseQuery, ExpenseSummary, ExpenseValues } from "@/domain/expense";
import { dateKey, timestampForDateKey } from "@/lib/date";

import { expenseCategorySchema, type ExpenseCategoryInput } from "../schemas/expense-category.schema";
import { expenseFormSchema, type ExpenseFormInput } from "../schemas/expense.schema";

export class ExpenseError extends Error {
  constructor(
    message: string,
    readonly field?: "categoryId" | "amount" | "bankId" | "spentOn" | "note",
  ) {
    super(message);
    this.name = "ExpenseError";
  }
}

export class ExpenseNotFoundError extends Error {
  constructor() {
    super("This expense no longer exists.");
    this.name = "ExpenseNotFoundError";
  }
}

export class ExpenseCategoryError extends Error {
  constructor(
    message: string,
    readonly field?: "name",
  ) {
    super(message);
    this.name = "ExpenseCategoryError";
  }
}

export type ExpensesPage = {
  items: Expense[];
  hasMore: boolean;
};

export function listExpenseCategories(db: Database, businessId: string): Promise<ExpenseCategory[]> {
  return getExpenseCategories(db, businessId);
}

async function getOwnCategory(db: SqlExecutor, businessId: string, id: string): Promise<ExpenseCategory> {
  const category = await getExpenseCategoryById(db, businessId, id);
  if (!category) throw new ExpenseCategoryError("This category no longer exists.");
  if (category.isDefault) throw new ExpenseCategoryError(`"${category.name}" is built in and can't be changed.`);
  return category;
}

async function checkCategoryName(db: SqlExecutor, businessId: string, name: string, id?: string) {
  const existing = await findExpenseCategoryByName(db, businessId, name);
  if (existing && existing.id !== id) {
    throw new ExpenseCategoryError(
      existing.isActive ? `There is already a category called "${existing.name}".` : `"${existing.name}" is archived. Restore it instead.`,
      "name",
    );
  }
}

function parseCategory(input: ExpenseCategoryInput) {
  const parsed = expenseCategorySchema.safeParse(input);
  if (!parsed.success) throw new ExpenseCategoryError(parsed.error.issues[0]?.message ?? "Check the category.", "name");
  return parsed.data;
}

export async function addExpenseCategory(db: Database, businessId: string, input: ExpenseCategoryInput): Promise<ExpenseCategory> {
  const values = parseCategory(input);
  return db.transaction(async (tx) => {
    await checkCategoryName(tx, businessId, values.name);
    return createExpenseCategory(tx, { businessId, ...values });
  });
}

export async function editExpenseCategory(db: Database, businessId: string, id: string, input: ExpenseCategoryInput): Promise<ExpenseCategory> {
  const values = parseCategory(input);
  return db.transaction(async (tx) => {
    await getOwnCategory(tx, businessId, id);
    await checkCategoryName(tx, businessId, values.name, id);
    await updateExpenseCategory(tx, businessId, id, values);
    return getOwnCategory(tx, businessId, id);
  });
}

export async function setExpenseCategoryArchived(db: Database, businessId: string, id: string, archived: boolean): Promise<ExpenseCategory> {
  return db.transaction(async (tx) => {
    await getOwnCategory(tx, businessId, id);
    await setExpenseCategoryActive(tx, businessId, id, !archived);
    return getOwnCategory(tx, businessId, id);
  });
}

export async function removeExpenseCategory(db: Database, businessId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const category = await getOwnCategory(tx, businessId, id);
    if (category.expenseCount > 0) {
      throw new ExpenseCategoryError(`"${category.name}" is used by ${category.expenseCount} expense${category.expenseCount === 1 ? "" : "s"}. Archive it instead.`);
    }
    await deleteExpenseCategory(tx, businessId, id);
  });
}

export async function listExpenses(db: Database, businessId: string, query: ExpenseQuery = {}): Promise<ExpensesPage> {
  const limit = query.limit ?? 30;
  const rows = await getExpenses(db, businessId, { ...query, limit: limit + 1 });
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

export function summarizeExpenses(db: Database, businessId: string, query: ExpenseQuery = {}): Promise<ExpenseSummary> {
  return getExpenseSummary(db, businessId, query);
}

export async function getExpense(db: SqlExecutor, businessId: string, id: string): Promise<Expense> {
  const expense = await getExpenseById(db, businessId, id);
  if (!expense) throw new ExpenseNotFoundError();
  return expense;
}

async function checkExpense(
  db: SqlExecutor,
  businessId: string,
  currency: string,
  input: ExpenseFormInput,
  now: Date,
  existing?: Expense,
): Promise<ExpenseValues> {
  const parsed = expenseFormSchema(currency, dateKey(now)).safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    throw new ExpenseError(
      issue?.message ?? "Check the expense.",
      field === "categoryId" || field === "bankId" || field === "spentOn" || field === "note" ? field : "amount",
    );
  }
  const values = parsed.data;

  const category = await getExpenseCategoryById(db, businessId, values.categoryId);
  if (!category) throw new ExpenseError("This category no longer exists. Choose another one.", "categoryId");
  if (!category.isActive && category.id !== existing?.categoryId) {
    throw new ExpenseError(`"${category.name}" is archived. Restore it or choose another category.`, "categoryId");
  }

  if (values.bankId) {
    const bank = await getBankById(db, businessId, values.bankId);
    if (!bank) throw new ExpenseError("This bank no longer exists. Choose another one.", "bankId");
    if (!bank.isActive && bank.id !== existing?.bankId) throw new ExpenseError(`"${bank.name}" is archived. Restore it or choose another bank.`, "bankId");
  }

  const sameDay = existing && dateKey(new Date(existing.spentAt)) === values.spentOn;
  return {
    categoryId: values.categoryId,
    amount: values.amount,
    method: values.method,
    wallet: values.wallet,
    bankId: values.bankId,
    note: values.note,
    spentAt: sameDay ? existing.spentAt : timestampForDateKey(values.spentOn, now),
  };
}

export async function addExpense(db: Database, businessId: string, currency: string, input: ExpenseFormInput, now = new Date()): Promise<Expense> {
  return db.transaction(async (tx) => createExpense(tx, businessId, await checkExpense(tx, businessId, currency, input, now)));
}

export async function editExpense(
  db: Database,
  businessId: string,
  currency: string,
  id: string,
  input: ExpenseFormInput,
  now = new Date(),
): Promise<Expense> {
  return db.transaction(async (tx) => {
    const existing = await getExpense(tx, businessId, id);
    await updateExpense(tx, businessId, id, await checkExpense(tx, businessId, currency, input, now, existing));
    return getExpense(tx, businessId, id);
  });
}

export async function removeExpense(db: Database, businessId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await getExpense(tx, businessId, id);
    await deleteExpense(tx, businessId, id);
  });
}
