import { useCallback, useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { getDatabase } from "@/database/db";
import type { ProductCounts, ProductStatus, ProductWithRelations } from "@/domain/product";
import { useAppStore } from "@/stores/app-store";
import { useProductStore } from "@/stores/product-store";

import { countProducts, listProducts } from "../services/product.service";

export const PRODUCT_PAGE_SIZE = 30;

export type ProductFilters = {
  status: ProductStatus;
  categoryId: string | null;
  search: string;
  lowStock?: boolean;
  inStock?: boolean;
};

type ListState = {
  key: string;
  businessId: string | null;
  items: ProductWithRelations[];
  hasMore: boolean;
  error: string | null;
};

const EMPTY: ListState = { key: "", businessId: null, items: [], hasMore: false, error: null };

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function useProducts(filters: ProductFilters) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useProductStore((state) => state.revision);
  const [state, setState] = useState<ListState>(EMPTY);
  const [reloads, setReloads] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { status, categoryId, search, lowStock = false, inStock = false } = filters;
  const key = JSON.stringify([businessId, status, categoryId, search.trim(), lowStock, inStock, revision, reloads]);

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    (async () => {
      try {
        const page = await listProducts(await getDatabase(), businessId, {
          status,
          categoryId,
          search,
          lowStock,
          inStock,
          limit: PRODUCT_PAGE_SIZE,
        });
        if (!cancelled) setState({ key, businessId, items: page.items, hasMore: page.hasMore, error: null });
      } catch (error) {
        if (!cancelled) setState({ ...EMPTY, key, businessId, error: messageOf(error) });
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId, status, categoryId, search, lowStock, inStock]);

  const current = state.businessId === businessId ? state : EMPTY;
  const settled = current.key === key;

  const loadMore = useCallback(async () => {
    if (!businessId || !settled || !current.hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listProducts(await getDatabase(), businessId, {
        status,
        categoryId,
        search,
        lowStock,
        inStock,
        limit: PRODUCT_PAGE_SIZE,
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
  }, [businessId, settled, current.hasMore, current.items.length, loadingMore, status, categoryId, search, lowStock, inStock, key]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setReloads((count) => count + 1);
  }, []);

  return {
    items: current.items,
    hasMore: current.hasMore,
    error: settled ? current.error : null,
    loading: !settled && current.items.length === 0,
    updating: !settled,
    loadingMore,
    refreshing,
    loadMore,
    refresh,
  };
}

export function useProductCounts() {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useProductStore((state) => state.revision);
  const [result, setResult] = useState<{ key: string; counts: ProductCounts | null }>({ key: "", counts: null });
  const key = `${businessId}:${revision}`;

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    (async () => {
      try {
        const counts = await countProducts(await getDatabase(), businessId);
        if (!cancelled) setResult({ key, counts });
      } catch {
        if (!cancelled) setResult({ key, counts: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId]);

  return result.key.startsWith(`${businessId}:`) ? result.counts : null;
}

export function useProductActions() {
  return useProductStore(
    useShallow((state) => ({
      create: state.create,
      update: state.update,
      setArchived: state.setArchived,
      remove: state.remove,
    })),
  );
}
