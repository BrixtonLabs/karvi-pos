import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { SaleLineInput } from "@/domain/sale";
import { BusinessRequiredError } from "@/features/products/services/product.service";
import { completeSale, type CompletedSale } from "@/features/sales/services/sale.service";
import { notifyLowStock } from "@/features/stock/low-stock-notifier";

import { useAppStore } from "./app-store";
import { useProductStore } from "./product-store";

type SaleState = {
  revision: number;
  complete: (lines: readonly SaleLineInput[]) => Promise<CompletedSale>;
};

export const useSaleStore = create<SaleState>()((set) => ({
  revision: 0,

  complete: async (lines) => {
    const business = useAppStore.getState().activeBusiness;
    if (!business) throw new BusinessRequiredError();

    const result = await completeSale(await getDatabase(), business.id, lines);
    set((state) => ({ revision: state.revision + 1 }));
    useProductStore.setState((state) => ({ revision: state.revision + 1 }));
    for (const product of result.lowStock) void notifyLowStock(business, product);
    return result;
  },
}));
