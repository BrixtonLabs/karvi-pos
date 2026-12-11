import { useCallback, useEffect, useState } from "react";

import { getDatabase } from "@/database/db";
import { NO_PAYMENT_TOTALS, type PaymentTotals } from "@/domain/payment";
import type { Sale, SalesSummary, SaleWithItems } from "@/domain/sale";
import { summarizePayments } from "@/features/payments/services/balance.service";
import { useAppStore } from "@/stores/app-store";
import { useSaleStore } from "@/stores/sale-store";

import { periodRange, type HistoryPeriod } from "../sales-history";
import { dayRange, getSale, listSales, SaleNotFoundError, summarizeSales } from "../services/sale.service";

export const RECENT_SALES_LIMIT = 10;

type OverviewState = {
  key: string;
  today: SalesSummary;
  payments: PaymentTotals;
  recent: Sale[];
  error: string | null;
};

const NO_SALES: SalesSummary = { count: 0, total: 0, discount: 0, tax: 0, returns: 0, refunded: 0 };
const EMPTY: OverviewState = { key: "", today: NO_SALES, payments: NO_PAYMENT_TOTALS, recent: [], error: null };

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function useSalesOverview() {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useSaleStore((state) => state.revision);
  const [state, setState] = useState<OverviewState>(EMPTY);
  const key = `${businessId}:${revision}`;

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    (async () => {
      try {
        const db = await getDatabase();
        const range = dayRange();
        const [today, payments, page] = await Promise.all([
          summarizeSales(db, businessId, range),
          summarizePayments(db, businessId, range),
          listSales(db, businessId, { limit: RECENT_SALES_LIMIT }),
        ]);
        if (!cancelled) setState({ key, today, payments, recent: page.items, error: null });
      } catch (error) {
        if (!cancelled) setState({ ...EMPTY, key, error: messageOf(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId]);

  const current = state.key.startsWith(`${businessId}:`) ? state : EMPTY;
  return { today: current.today, payments: current.payments, recent: current.recent, error: current.error, loading: state.key !== key && current.recent.length === 0 };
}

type SaleState = {
  key: string;
  sale: SaleWithItems | null;
  notFound: boolean;
  error: string | null;
};

export function useSale(id: string | undefined) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useSaleStore((state) => state.revision);
  const [state, setState] = useState<SaleState>({ key: "", sale: null, notFound: false, error: null });
  const [reloads, setReloads] = useState(0);
  const key = `${businessId}:${id}:${revision}:${reloads}`;

  useEffect(() => {
    if (!businessId || !id) return;
    let cancelled = false;
    (async () => {
      try {
        const sale = await getSale(await getDatabase(), businessId, id);
        if (!cancelled) setState({ key, sale, notFound: false, error: null });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof SaleNotFoundError) setState({ key, sale: null, notFound: true, error: null });
        else setState({ key, sale: null, notFound: false, error: messageOf(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId, id]);

  const settled = state.key === key;
  const sameSale = state.sale?.id === id && state.key.startsWith(`${businessId}:${id}:`);
  return {
    sale: settled ? state.sale : sameSale ? state.sale : null,
    loading: !settled,
    notFound: settled && state.notFound,
    error: settled ? state.error : null,
    reload: () => setReloads((count) => count + 1),
  };
}

export const HISTORY_PAGE_SIZE = 30;

type HistoryState = {
  key: string;
  items: Sale[];
  hasMore: boolean;
  error: string | null;
};

const NO_HISTORY: HistoryState = { key: "", items: [], hasMore: false, error: null };

export function useSalesHistory(search: string, period: HistoryPeriod) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useSaleStore((state) => state.revision);
  const [state, setState] = useState<HistoryState>(NO_HISTORY);
  const [reloads, setReloads] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const key = JSON.stringify([businessId, search.trim(), period, revision, reloads]);

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    (async () => {
      try {
        const page = await listSales(await getDatabase(), businessId, { search, ...periodRange(period), limit: HISTORY_PAGE_SIZE });
        if (!cancelled) setState({ key, items: page.items, hasMore: page.hasMore, error: null });
      } catch (error) {
        if (!cancelled) setState({ ...NO_HISTORY, key, error: messageOf(error) });
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId, search, period]);

  const settled = state.key === key;

  const loadMore = useCallback(async () => {
    if (!businessId || !settled || !state.hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listSales(await getDatabase(), businessId, {
        search,
        ...periodRange(period),
        limit: HISTORY_PAGE_SIZE,
        offset: state.items.length,
      });
      setState((previous) => (previous.key === key ? { ...previous, items: [...previous.items, ...page.items], hasMore: page.hasMore } : previous));
    } catch (error) {
      setState((previous) => (previous.key === key ? { ...previous, error: messageOf(error) } : previous));
    } finally {
      setLoadingMore(false);
    }
  }, [businessId, settled, state.hasMore, state.items.length, loadingMore, search, period, key]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setReloads((count) => count + 1);
  }, []);

  return {
    sales: state.key.startsWith(`["${businessId}",`) ? state.items : [],
    hasMore: settled && state.hasMore,
    error: settled ? state.error : null,
    loading: !settled && state.items.length === 0,
    updating: !settled,
    loadingMore,
    refreshing,
    loadMore,
    refresh,
  };
}
