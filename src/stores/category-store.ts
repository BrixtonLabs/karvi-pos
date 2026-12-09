import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { Category } from "@/domain/category";
import type { CategoryFormInput } from "@/features/categories/schemas/category.schema";
import {
  createCustomCategory,
  editCategory,
  listBusinessCategories,
  setCategoryArchived,
} from "@/features/categories/services/category.service";

type CategoryStatus = "idle" | "loading" | "ready" | "error";

type CategoryState = {
  businessId: string | null;
  categories: Category[];
  status: CategoryStatus;
  error: string | null;

  load: (businessId: string) => Promise<void>;
  create: (input: CategoryFormInput) => Promise<Category>;
  update: (id: string, input: CategoryFormInput) => Promise<Category>;
  setArchived: (id: string, archived: boolean) => Promise<Category>;
};

function requireBusinessId(businessId: string | null): string {
  if (!businessId) throw new Error("No active business.");
  return businessId;
}

export const useCategoryStore = create<CategoryState>()((set, get) => {
  async function refetch(businessId: string) {
    const db = await getDatabase();
    const categories = await listBusinessCategories(db, businessId);
    if (get().businessId === businessId) set({ categories, status: "ready", error: null });
  }

  return {
    businessId: null,
    categories: [],
    status: "idle",
    error: null,

    load: async (businessId) => {
      const switching = get().businessId !== businessId;
      set({ businessId, status: "loading", error: null, ...(switching ? { categories: [] } : null) });
      try {
        await refetch(businessId);
      } catch (error) {
        if (get().businessId !== businessId) return;
        set({ status: "error", error: error instanceof Error ? error.message : String(error) });
      }
    },

    create: async (input) => {
      const businessId = requireBusinessId(get().businessId);
      const created = await createCustomCategory(await getDatabase(), businessId, input);
      await refetch(businessId);
      return created;
    },

    update: async (id, input) => {
      const businessId = requireBusinessId(get().businessId);
      const updated = await editCategory(await getDatabase(), businessId, id, input);
      await refetch(businessId);
      return updated;
    },

    setArchived: async (id, archived) => {
      const businessId = requireBusinessId(get().businessId);
      const updated = await setCategoryArchived(await getDatabase(), businessId, id, archived);
      await refetch(businessId);
      return updated;
    },
  };
});
