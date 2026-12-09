import { create } from "zustand";

import { getDatabase, resetDatabase } from "@/database/db";
import type { Business } from "@/domain/business";
import { loadActiveBusiness } from "@/features/business/business.service";

export type AppStatus = "loading" | "ready" | "error";

type AppState = {
  /** Startup state: `ready` only once SQLite is migrated/seeded and the active business is resolved. */
  status: AppStatus;
  error: string | null;
  /** In-memory mirror of the active business. SQLite remains the source of truth. */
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
    // Shared promise: React strict-mode double effects or a fast double-tap on Retry
    // must not start a second bootstrap.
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
    // Status stays "ready": clearing the business flips the navigator guard to onboarding.
    set({ activeBusiness: await loadActiveBusiness(db) });
  },
}));
