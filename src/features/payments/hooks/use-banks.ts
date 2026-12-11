import { useEffect, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { useAppStore } from "@/stores/app-store";
import { useBankStore } from "@/stores/bank-store";

export function useBanks() {
  const activeId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const { businessId, all, status, error, load } = useBankStore(
    useShallow((state) => ({ businessId: state.businessId, all: state.banks, status: state.status, error: state.error, load: state.load })),
  );
  const stale = activeId !== null && businessId !== activeId;

  useEffect(() => {
    if (status === "idle" || (stale && status !== "loading")) void load();
  }, [status, stale, load]);

  const current = useMemo(() => (stale ? [] : all), [stale, all]);
  const groups = useMemo(
    () => ({ active: current.filter((bank) => bank.isActive), archived: current.filter((bank) => !bank.isActive) }),
    [current],
  );

  return {
    all: current,
    banks: groups.active,
    archived: groups.archived,
    loading: stale || status === "idle" || (status === "loading" && current.length === 0),
    error: stale ? null : error,
    reload: load,
  };
}

export function useBankActions() {
  return useBankStore(useShallow((state) => ({ create: state.create, update: state.update, setArchived: state.setArchived })));
}
