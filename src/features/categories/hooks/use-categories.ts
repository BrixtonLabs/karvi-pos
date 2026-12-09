import { useEffect, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { useAppStore } from "@/stores/app-store";
import { useCategoryStore } from "@/stores/category-store";
import type { Category } from "@/domain/category";

const NONE: Category[] = [];

export function useCategories() {
  const activeBusinessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const { loadedFor, categories, status, error, load } = useCategoryStore(
    useShallow((state) => ({
      loadedFor: state.businessId,
      categories: state.categories,
      status: state.status,
      error: state.error,
      load: state.load,
    })),
  );

  useEffect(() => {
    if (activeBusinessId && loadedFor !== activeBusinessId) load(activeBusinessId);
  }, [activeBusinessId, loadedFor, load]);

  const isCurrent = activeBusinessId !== null && loadedFor === activeBusinessId;
  const own = isCurrent ? categories : NONE;

  const groups = useMemo(
    () => ({
      active: own.filter((c) => c.isActive),
      defaults: own.filter((c) => c.isActive && c.isDefault),
      custom: own.filter((c) => c.isActive && !c.isDefault),
      archived: own.filter((c) => !c.isActive),
    }),
    [own],
  );

  return {
    categories: own,
    ...groups,
    loading: !isCurrent || status === "loading" || status === "idle",
    error: isCurrent && status === "error" ? error : null,
    reload: () => {
      if (activeBusinessId) load(activeBusinessId);
    },
  };
}

export function useCategoryActions() {
  return useCategoryStore(
    useShallow((state) => ({ create: state.create, update: state.update, setArchived: state.setArchived })),
  );
}
