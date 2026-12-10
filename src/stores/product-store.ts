import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { ProductWithRelations } from "@/domain/product";
import type { ProductFormInput } from "@/features/products/schemas/product.schema";
import {
  addProduct,
  BusinessRequiredError,
  editProduct,
  removeProduct,
  setProductArchived,
} from "@/features/products/services/product.service";

import { useAppStore } from "./app-store";

type ProductState = {
  revision: number;
  create: (input: ProductFormInput) => Promise<ProductWithRelations>;
  update: (id: string, input: ProductFormInput) => Promise<ProductWithRelations>;
  setArchived: (id: string, archived: boolean) => Promise<ProductWithRelations>;
  remove: (id: string) => Promise<void>;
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
    create: (input) => mutate(async (businessId) => addProduct(await getDatabase(), businessId, input)),
    update: (id, input) => mutate(async (businessId) => editProduct(await getDatabase(), businessId, id, input)),
    setArchived: (id, archived) => mutate(async (businessId) => setProductArchived(await getDatabase(), businessId, id, archived)),
    remove: (id) => mutate(async (businessId) => removeProduct(await getDatabase(), businessId, id)),
  };
});
