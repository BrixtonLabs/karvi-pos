import { useEffect } from "react";

import { getDatabase } from "@/database/db";
import type { ProductWithRelations } from "@/domain/product";
import { getProduct, ProductNotFoundError } from "@/features/products/services/product.service";
import { useAppStore } from "@/stores/app-store";
import { useCartStore } from "@/stores/cart-store";
import { useProductStore } from "@/stores/product-store";

export function useCartSync() {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useProductStore((state) => state.revision);

  useEffect(() => {
    if (!businessId) return;
    useCartStore.getState().bindBusiness(businessId);
    const ids = useCartStore.getState().lines.map((line) => line.product.id);
    if (ids.length === 0) return;

    let cancelled = false;
    (async () => {
      try {
        const db = await getDatabase();
        const products: ProductWithRelations[] = [];
        for (const id of ids) {
          try {
            products.push(await getProduct(db, businessId, id));
          } catch (error) {
            if (!(error instanceof ProductNotFoundError)) throw error;
          }
        }
        if (!cancelled) useCartStore.getState().sync(products);
      } catch (error) {
        console.warn("[sales] Could not refresh the cart", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [businessId, revision]);
}
