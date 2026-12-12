import { useCallback, useEffect, useState } from "react";

import { getDatabase } from "@/database/db";
import type { StockMovement } from "@/domain/stock";
import { useAppStore } from "@/stores/app-store";
import { useProductStore } from "@/stores/product-store";

import { listStockHistory } from "../services/stock.service";

export const STOCK_HISTORY_PAGE_SIZE = 10;

type HistoryState = {
  key: string;
  scope: string;
  items: StockMovement[];
  hasMore: boolean;
  error: string | null;
};

const EMPTY: HistoryState = { key: "", scope: "", items: [], hasMore: false, error: null };

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function useStockHistory(productId: string) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useProductStore((state) => state.revision);
  const [state, setState] = useState<HistoryState>(EMPTY);
  const [reloads, setReloads] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const scope = `${businessId}:${productId}`;
  const key = `${scope}:${revision}:${reloads}`;

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    (async () => {
      try {
        const page = await listStockHistory(await getDatabase(), businessId, productId, { limit: STOCK_HISTORY_PAGE_SIZE });
        if (!cancelled) setState({ key, scope, items: page.items, hasMore: page.hasMore, error: null });
      } catch (error) {
        if (!cancelled) setState({ ...EMPTY, key, scope, error: messageOf(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, scope, businessId, productId]);

  const current = state.scope === scope ? state : EMPTY;
  const settled = current.key === key;

  const loadMore = useCallback(async () => {
    if (!businessId || !settled || !current.hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listStockHistory(await getDatabase(), businessId, productId, {
        limit: STOCK_HISTORY_PAGE_SIZE,
        offset: current.items.length,
      });
      setState((previous) =>
        previous.key === key ? { ...previous, items: [...previous.items, ...page.items], hasMore: page.hasMore } : previous,
      );
    } catch (error) {
      setState((previous) => (previous.key === key ? { ...previous, error: messageOf(error) } : previous));
    } finally {
      setLoadingMore(false);
    }
  }, [businessId, productId, settled, current.hasMore, current.items.length, loadingMore, key]);

  return {
    items: current.items,
    hasMore: current.hasMore,
    error: settled ? current.error : null,
    loading: !settled && current.items.length === 0,
    loadingMore,
    loadMore,
    reload: () => setReloads((count) => count + 1),
  };
}
