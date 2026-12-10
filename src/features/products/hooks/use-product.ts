import { useEffect, useState } from "react";

import { getDatabase } from "@/database/db";
import type { ProductWithRelations } from "@/domain/product";
import { useAppStore } from "@/stores/app-store";
import { useProductStore } from "@/stores/product-store";

import { getProduct, ProductNotFoundError } from "../services/product.service";

type ProductResult = {
  key: string;
  product: ProductWithRelations | null;
  notFound: boolean;
  error: string | null;
};

export function useProduct(id: string | undefined) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useProductStore((state) => state.revision);
  const [result, setResult] = useState<ProductResult>({ key: "", product: null, notFound: false, error: null });
  const [reloads, setReloads] = useState(0);
  const key = `${businessId}:${id}:${revision}:${reloads}`;

  useEffect(() => {
    if (!businessId || !id) return;
    let cancelled = false;
    (async () => {
      try {
        const product = await getProduct(await getDatabase(), businessId, id);
        if (!cancelled) setResult({ key, product, notFound: false, error: null });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ProductNotFoundError) setResult({ key, product: null, notFound: true, error: null });
        else setResult({ key, product: null, notFound: false, error: error instanceof Error ? error.message : String(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId, id]);

  const sameProduct = result.key.startsWith(`${businessId}:${id}:`);
  const settled = result.key === key;

  return {
    product: sameProduct ? result.product : null,
    loading: !sameProduct || (!settled && result.product === null),
    notFound: sameProduct && result.notFound,
    error: settled ? result.error : null,
    reload: () => setReloads((count) => count + 1),
  };
}
