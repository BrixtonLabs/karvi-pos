import { useEffect, useState } from "react";

import { getDatabase } from "@/database/db";
import type { ProductWithRelations } from "@/domain/product";
import { countProducts, listProducts } from "@/features/products/services/product.service";
import { lowStockAlertsEnabled } from "@/features/stock/low-stock";
import { useAppStore } from "@/stores/app-store";
import { useProductStore } from "@/stores/product-store";

export const HOME_LOW_STOCK_LIMIT = 5;

type LowStockState = {
  key: string;
  products: ProductWithRelations[];
  total: number;
  error: string | null;
};

const EMPTY: LowStockState = { key: "", products: [], total: 0, error: null };

export function useLowStock() {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const enabled = useAppStore((state) => lowStockAlertsEnabled(state.activeBusiness));
  const revision = useProductStore((state) => state.revision);
  const [state, setState] = useState<LowStockState>(EMPTY);
  const key = `${businessId}:${revision}`;

  useEffect(() => {
    if (!businessId || !enabled) return;
    let cancelled = false;
    (async () => {
      try {
        const db = await getDatabase();
        const [page, counts] = await Promise.all([
          listProducts(db, businessId, { status: "active", lowStock: true, limit: HOME_LOW_STOCK_LIMIT }),
          countProducts(db, businessId),
        ]);
        if (!cancelled) setState({ key, products: page.items, total: counts.lowStock, error: null });
      } catch (error) {
        if (!cancelled) setState({ ...EMPTY, key, error: error instanceof Error ? error.message : String(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId, enabled]);

  const current = enabled && state.key.startsWith(`${businessId}:`) ? state : EMPTY;
  return { enabled, products: current.products, total: current.total, error: current.error };
}
