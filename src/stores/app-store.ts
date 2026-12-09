import { create } from "zustand";

import { getDatabase, resetDatabase } from "@/database/db";
import type { Business } from "@/domain/business";
import { loadActiveBusiness } from "@/features/business/business.service";

export type AppStatus = "loading" | "ready" | "error";

type AppState = {
  status: AppStatus;
  error: string | null;
  activeBusiness: Business | null;
  refreshing: boolean;
  refreshError: string | null;

  initialize: () => Promise<void>;
  refreshActiveBusiness: () => Promise<void>;
  setActiveBusiness: (business: Business) => void;
  resetLocalData: () => Promise<void>;
};

function describeError(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  return __DEV__ ? detail : "Something went wrong while loading your data.";
}

let initializing: Promise<void> | null = null;

export const useAppStore = create<AppState>()((set) => ({
  status: "loading",
  error: null,
  activeBusiness: null,
  refreshing: false,
  refreshError: null,

  initialize: () => {
    initializing ??= (async () => {
      set({ status: "loading", error: null });
      try {
        const db = await getDatabase();
        const activeBusiness = await loadActiveBusiness(db);
        set({ status: "ready", activeBusiness });
      } catch (error) {
        console.error("[startup] Database initialization failed", error);
        set({ status: "error", error: describeError(error) });
      } finally {
        initializing = null;
      }
    })();
    return initializing;
  },

  refreshActiveBusiness: async () => {
    set({ refreshing: true, refreshError: null });
    try {
      const db = await getDatabase();
      set({ activeBusiness: await loadActiveBusiness(db) });
    } catch (error) {
      set({ refreshError: describeError(error) });
    } finally {
      set({ refreshing: false });
    }
  },

  setActiveBusiness: (business) => set({ activeBusiness: business }),

  resetLocalData: async () => {
    await resetDatabase();
    const db = await getDatabase();
    set({ activeBusiness: await loadActiveBusiness(db) });
  },
}));
