import { useCallback, useEffect, useState } from "react";

import { getDatabase } from "@/database/db";
import type { CreditEntry, CreditSummary } from "@/domain/credit";
import type { CustomerCounts, CustomerView, CustomerWithStats } from "@/domain/customer";
import type { Sale } from "@/domain/sale";
import { listSales } from "@/features/sales/services/sale.service";
import { useAppStore } from "@/stores/app-store";
import { useCustomerStore } from "@/stores/customer-store";
import { useSaleStore } from "@/stores/sale-store";

import { CREDIT_HISTORY_PAGE_SIZE, listCreditHistory, summarizeCredit } from "../services/credit.service";
import { countCustomers, CustomerNotFoundError, getCustomer, listCustomers } from "../services/customer.service";

export const CUSTOMER_PAGE_SIZE = 30;
export const CUSTOMER_SALES_PAGE_SIZE = 20;

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

type Page<T> = {
  key: string;
  items: T[];
  hasMore: boolean;
  error: string | null;
};

function usePaged<T>(key: string | null, fetchPage: (offset: number) => Promise<{ items: T[]; hasMore: boolean }>) {
  const [state, setState] = useState<Page<T>>({ key: "", items: [], hasMore: false, error: null });
  const [reloads, setReloads] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const fullKey = key === null ? null : `${key}|${reloads}`;

  useEffect(() => {
    if (fullKey === null) return;
    let cancelled = false;
    (async () => {
      try {
        const page = await fetchPage(0);
        if (!cancelled) setState({ key: fullKey, items: page.items, hasMore: page.hasMore, error: null });
      } catch (error) {
        if (!cancelled) setState({ key: fullKey, items: [], hasMore: false, error: messageOf(error) });
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fullKey, fetchPage]);

  const settled = state.key === fullKey;

  const loadMore = useCallback(async () => {
    if (!settled || !state.hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchPage(state.items.length);
      setState((previous) => (previous.key === fullKey ? { ...previous, items: [...previous.items, ...page.items], hasMore: page.hasMore } : previous));
    } catch (error) {
      setState((previous) => (previous.key === fullKey ? { ...previous, error: messageOf(error) } : previous));
    } finally {
      setLoadingMore(false);
    }
  }, [settled, state.hasMore, state.items.length, loadingMore, fetchPage, fullKey]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setReloads((count) => count + 1);
  }, []);

  return {
    items: state.items,
    hasMore: settled && state.hasMore,
    error: settled ? state.error : null,
    loading: !settled && state.items.length === 0,
    loadingMore,
    refreshing,
    loadMore,
    refresh,
  };
}

export function useCustomers(search: string, view: CustomerView) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useCustomerStore((state) => state.revision);
  const salesRevision = useSaleStore((state) => state.revision);
  const fetchPage = useCallback(
    async (offset: number) => listCustomers(await getDatabase(), businessId ?? "", { search, view, limit: CUSTOMER_PAGE_SIZE, offset }),
    [businessId, search, view],
  );
  const { items, ...rest } = usePaged<CustomerWithStats>(businessId ? JSON.stringify([businessId, search.trim(), view, revision, salesRevision]) : null, fetchPage);
  return { customers: items, ...rest };
}

function useBusinessValue<T>(label: string, load: (businessId: string) => Promise<T>): T | null {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useCustomerStore((state) => state.revision);
  const salesRevision = useSaleStore((state) => state.revision);
  const [result, setResult] = useState<{ key: string; value: T | null }>({ key: "", value: null });
  const key = `${businessId}:${revision}:${salesRevision}`;

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    (async () => {
      try {
        const value = await load(businessId);
        if (!cancelled) setResult({ key, value });
      } catch (error) {
        console.error(`[customers] Failed to load ${label}`, error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId, label, load]);

  return result.key.startsWith(`${businessId}:`) ? result.value : null;
}

const loadCounts = async (businessId: string) => countCustomers(await getDatabase(), businessId);
const loadCreditSummary = async (businessId: string) => summarizeCredit(await getDatabase(), businessId);

export function useCustomerCounts(): CustomerCounts | null {
  return useBusinessValue("customer counts", loadCounts);
}

export function useCreditSummary(): CreditSummary | null {
  return useBusinessValue("credit summary", loadCreditSummary);
}

type CustomerState = {
  key: string;
  customer: CustomerWithStats | null;
  notFound: boolean;
  error: string | null;
};

export function useCustomer(id: string | undefined) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useCustomerStore((state) => state.revision);
  const salesRevision = useSaleStore((state) => state.revision);
  const [state, setState] = useState<CustomerState>({ key: "", customer: null, notFound: false, error: null });
  const [reloads, setReloads] = useState(0);
  const key = `${businessId}:${id}:${revision}:${salesRevision}:${reloads}`;

  useEffect(() => {
    if (!businessId || !id) return;
    let cancelled = false;
    (async () => {
      try {
        const customer = await getCustomer(await getDatabase(), businessId, id);
        if (!cancelled) setState({ key, customer, notFound: false, error: null });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof CustomerNotFoundError) setState({ key, customer: null, notFound: true, error: null });
        else setState({ key, customer: null, notFound: false, error: messageOf(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId, id]);

  const settled = state.key === key;
  const sameCustomer = state.customer?.id === id && state.key.startsWith(`${businessId}:${id}:`);
  return {
    customer: settled || sameCustomer ? state.customer : null,
    loading: !settled,
    notFound: settled && state.notFound,
    error: settled ? state.error : null,
    reload: () => setReloads((count) => count + 1),
  };
}

export function useCustomerSales(customerId: string) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useSaleStore((state) => state.revision);
  const fetchPage = useCallback(
    async (offset: number) => listSales(await getDatabase(), businessId ?? "", { customerId, limit: CUSTOMER_SALES_PAGE_SIZE, offset }),
    [businessId, customerId],
  );
  const { items, ...rest } = usePaged<Sale>(businessId ? JSON.stringify([businessId, customerId, revision]) : null, fetchPage);
  return { sales: items, ...rest };
}

export function useCreditHistory(customerId: string) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useCustomerStore((state) => state.revision);
  const salesRevision = useSaleStore((state) => state.revision);
  const fetchPage = useCallback(
    async (offset: number) => listCreditHistory(await getDatabase(), businessId ?? "", customerId, { limit: CREDIT_HISTORY_PAGE_SIZE, offset }),
    [businessId, customerId],
  );
  const { items, ...rest } = usePaged<CreditEntry>(businessId ? JSON.stringify([businessId, customerId, revision, salesRevision]) : null, fetchPage);
  return { entries: items, ...rest };
}
