import { useCallback, useEffect, useState } from "react";

export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

type Page<T> = {
  key: string;
  items: T[];
  hasMore: boolean;
  error: string | null;
};

export function usePaged<T>(key: string | null, fetchPage: (offset: number) => Promise<{ items: T[]; hasMore: boolean }>) {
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
