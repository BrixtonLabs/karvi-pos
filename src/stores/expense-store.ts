import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { Expense, ExpenseCategory, ExpensePeriod } from "@/domain/expense";
import type { ExpenseCategoryInput } from "@/features/expenses/schemas/expense-category.schema";
import type { ExpenseFormInput } from "@/features/expenses/schemas/expense.schema";
import {
  addExpense,
  addExpenseCategory,
  editExpense,
  editExpenseCategory,
  removeExpense,
  removeExpenseCategory,
  setExpenseCategoryArchived,
} from "@/features/expenses/services/expense.service";
import { BusinessRequiredError } from "@/features/products/services/product.service";

import { useAppStore } from "./app-store";
import { useBalanceStore } from "./balance-store";

type ExpenseState = {
  revision: number;
  period: ExpensePeriod;
  categoryId: string | null;
  setPeriod: (period: ExpensePeriod) => void;
  setCategoryId: (categoryId: string | null) => void;
  create: (input: ExpenseFormInput) => Promise<Expense>;
  update: (id: string, input: ExpenseFormInput) => Promise<Expense>;
  remove: (id: string) => Promise<void>;
  createCategory: (input: ExpenseCategoryInput) => Promise<ExpenseCategory>;
  updateCategory: (id: string, input: ExpenseCategoryInput) => Promise<ExpenseCategory>;
  setCategoryArchived: (id: string, archived: boolean) => Promise<ExpenseCategory>;
  removeCategory: (id: string) => Promise<void>;
};

function activeBusiness() {
  const business = useAppStore.getState().activeBusiness;
  if (!business) throw new BusinessRequiredError();
  return business;
}

export const useExpenseStore = create<ExpenseState>()((set) => {
  async function mutate<T>(task: (business: { id: string; currency: string }) => Promise<T>, moneyChanged = false): Promise<T> {
    const result = await task(activeBusiness());
    set((state) => ({ revision: state.revision + 1 }));
    if (moneyChanged) useBalanceStore.setState((state) => ({ revision: state.revision + 1 }));
    return result;
  }

  return {
    revision: 0,
    period: "month",
    categoryId: null,
    setPeriod: (period) => set({ period }),
    setCategoryId: (categoryId) => set({ categoryId }),
    create: (input) => mutate(async ({ id, currency }) => addExpense(await getDatabase(), id, currency, input), true),
    update: (expenseId, input) => mutate(async ({ id, currency }) => editExpense(await getDatabase(), id, currency, expenseId, input), true),
    remove: (expenseId) => mutate(async ({ id }) => removeExpense(await getDatabase(), id, expenseId), true),
    createCategory: (input) => mutate(async ({ id }) => addExpenseCategory(await getDatabase(), id, input)),
    updateCategory: (categoryId, input) => mutate(async ({ id }) => editExpenseCategory(await getDatabase(), id, categoryId, input)),
    setCategoryArchived: (categoryId, archived) => mutate(async ({ id }) => setExpenseCategoryArchived(await getDatabase(), id, categoryId, archived)),
    removeCategory: (categoryId) => mutate(async ({ id }) => removeExpenseCategory(await getDatabase(), id, categoryId)),
  };
});
