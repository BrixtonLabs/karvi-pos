import { useCallback, useEffect, useState } from "react";

import { getDatabase } from "@/database/db";
import { periodRange, type Expense, type ExpenseCategory, type ExpensePeriod, type ExpenseSummary } from "@/domain/expense";
import { messageOf, usePaged } from "@/hooks/use-paged";
import { useAppStore } from "@/stores/app-store";
import { useExpenseStore } from "@/stores/expense-store";

import { ExpenseNotFoundError, getExpense, listExpenseCategories, listExpenses, summarizeExpenses } from "../services/expense.service";

export const EXPENSE_PAGE_SIZE = 30;

function useLoaded<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; value: T | null; error: unknown }>({ key: "", value: null, error: null });
  const [reloads, setReloads] = useState(0);
  const fullKey = key === null ? null : `${key}|${reloads}`;

  useEffect(() => {
    if (fullKey === null) return;
    let cancelled = false;
    (async () => {
      try {
        const value = await load();
        if (!cancelled) setState({ key: fullKey, value, error: null });
      } catch (error) {
        if (!cancelled) setState({ key: fullKey, value: null, error });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fullKey, load]);

  const settled = state.key === fullKey;
  return { value: settled ? state.value : null, error: settled ? state.error : null, loading: !settled, previous: state.value, reload: () => setReloads((count) => count + 1) };
}

export function useExpenseCategories() {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useExpenseStore((state) => state.revision);
  const load = useCallback(async () => listExpenseCategories(await getDatabase(), businessId ?? ""), [businessId]);
  const { value, previous, error, loading, reload } = useLoaded<ExpenseCategory[]>(businessId ? `${businessId}:${revision}` : null, load);
  const all = value ?? previous ?? [];
  return { all, active: all.filter((category) => category.isActive), loading: loading && !previous, error: error ? messageOf(error) : null, reload };
}

function rangeOf(period: ExpensePeriod) {
  return periodRange(period) ?? {};
}

export function useExpenses(period: ExpensePeriod, categoryId: string | null) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useExpenseStore((state) => state.revision);
  const fetchPage = useCallback(
    async (offset: number) =>
      listExpenses(await getDatabase(), businessId ?? "", { ...rangeOf(period), categoryId: categoryId ?? undefined, limit: EXPENSE_PAGE_SIZE, offset }),
    [businessId, period, categoryId],
  );
  const { items, ...rest } = usePaged<Expense>(businessId ? JSON.stringify([businessId, period, categoryId, revision]) : null, fetchPage);
  return { expenses: items, ...rest };
}

export function useExpenseSummary(period: ExpensePeriod, categoryId: string | null): ExpenseSummary | null {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useExpenseStore((state) => state.revision);
  const load = useCallback(
    async () => summarizeExpenses(await getDatabase(), businessId ?? "", { ...rangeOf(period), categoryId: categoryId ?? undefined }),
    [businessId, period, categoryId],
  );
  const { value, previous } = useLoaded<ExpenseSummary>(businessId ? JSON.stringify([businessId, period, categoryId, revision]) : null, load);
  return value ?? previous;
}

export function useExpense(id: string | undefined) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useExpenseStore((state) => state.revision);
  const load = useCallback(async () => getExpense(await getDatabase(), businessId ?? "", id ?? ""), [businessId, id]);
  const { value, error, loading, reload } = useLoaded<Expense>(businessId && id ? `${businessId}:${id}:${revision}` : null, load);
  return {
    expense: value,
    loading,
    notFound: error instanceof ExpenseNotFoundError,
    error: error && !(error instanceof ExpenseNotFoundError) ? messageOf(error) : null,
    reload,
  };
}
