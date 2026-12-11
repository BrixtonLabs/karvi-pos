import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { ProductListView, ProductWithRelations } from "@/domain/product";
import type { ProductFormInput } from "@/features/products/schemas/product.schema";
import {
  addProduct,
  BusinessRequiredError,
  editProduct,
  removeProduct,
  setProductArchived,
} from "@/features/products/services/product.service";

import type { StockAdjustmentInput } from "@/features/stock/schemas/stock-adjustment.schema";
import { notifyLowStock } from "@/features/stock/low-stock-notifier";
import { adjustStock, type StockAdjustmentResult } from "@/features/stock/services/stock.service";

import { useAppStore } from "./app-store";

type ProductState = {
  revision: number;
  listView: ProductListView;
  setListView: (view: ProductListView) => void;
  create: (input: ProductFormInput) => Promise<ProductWithRelations>;
  update: (id: string, input: ProductFormInput) => Promise<ProductWithRelations>;
  setArchived: (id: string, archived: boolean) => Promise<ProductWithRelations>;
  remove: (id: string) => Promise<void>;
  adjustStock: (id: string, input: StockAdjustmentInput) => Promise<StockAdjustmentResult>;
};

function activeBusinessId(): string {
  const id = useAppStore.getState().activeBusiness?.id;
  if (!id) throw new BusinessRequiredError();
  return id;
}

export const useProductStore = create<ProductState>()((set) => {
  async function mutate<T>(task: (businessId: string) => Promise<T>): Promise<T> {
    const result = await task(activeBusinessId());
    set((state) => ({ revision: state.revision + 1 }));
    return result;
  }

  return {
    revision: 0,
    listView: "active",
    setListView: (listView) => set({ listView }),
    create: (input) => mutate(async (businessId) => addProduct(await getDatabase(), businessId, input)),
    update: (id, input) => mutate(async (businessId) => editProduct(await getDatabase(), businessId, id, input)),
    setArchived: (id, archived) => mutate(async (businessId) => setProductArchived(await getDatabase(), businessId, id, archived)),
    remove: (id) => mutate(async (businessId) => removeProduct(await getDatabase(), businessId, id)),
    adjustStock: async (id, input) => {
      const result = await mutate(async (businessId) => adjustStock(await getDatabase(), businessId, id, input));
      if (result.lowStockAlert) void notifyLowStock(useAppStore.getState().activeBusiness, result.product);
      return result;
    },
  };
});
