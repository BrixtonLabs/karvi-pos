import { create } from "zustand";

import { getDatabase, resetDatabase } from "@/database/db";
import type { Business } from "@/domain/business";
import type { Owner } from "@/domain/owner";
import {
  loadSession,
  saveBusinessProfile,
  saveOwnerProfile,
  switchActiveBusiness,
  type Session,
} from "@/features/business/business.service";
import type { BusinessProfileInput } from "@/features/business/schemas/business-profile.schema";
import type { OwnerProfileInput } from "@/features/business/schemas/owner-profile.schema";

export type AppStatus = "loading" | "ready" | "error";

type AppState = {
  status: AppStatus;
  error: string | null;
  activeBusiness: Business | null;
  owner: Owner | null;
  refreshing: boolean;
  refreshError: string | null;

  initialize: () => Promise<void>;
  refreshActiveBusiness: () => Promise<void>;
  setSession: (session: Session) => void;
  switchBusiness: (businessId: string) => Promise<void>;
  updateBusinessProfile: (input: BusinessProfileInput) => Promise<Business>;
  updateOwnerProfile: (input: OwnerProfileInput) => Promise<Owner>;
  resetLocalData: () => Promise<void>;
};

function describeError(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  return __DEV__ ? detail : "Something went wrong while loading your data.";
}

function toState(session: Session) {
  return { activeBusiness: session.business, owner: session.owner };
}

function requireActiveBusiness(business: Business | null): Business {
  if (!business) throw new Error("No active business.");
  return business;
}

let initializing: Promise<void> | null = null;

export const useAppStore = create<AppState>()((set, get) => ({
  status: "loading",
  error: null,
  activeBusiness: null,
  owner: null,
  refreshing: false,
  refreshError: null,

  initialize: () => {
    initializing ??= (async () => {
      set({ status: "loading", error: null });
      try {
        const db = await getDatabase();
        set({ status: "ready", ...toState(await loadSession(db)) });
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
      set(toState(await loadSession(db)));
    } catch (error) {
      set({ refreshError: describeError(error) });
    } finally {
      set({ refreshing: false });
    }
  },

  setSession: (session) => set(toState(session)),

  switchBusiness: async (businessId) => {
    const db = await getDatabase();
    set(toState(await switchActiveBusiness(db, businessId)));
  },

  updateBusinessProfile: async (input) => {
    const { id } = requireActiveBusiness(get().activeBusiness);
    const db = await getDatabase();
    const business = await saveBusinessProfile(db, id, input);
    if (get().activeBusiness?.id === business.id) set({ activeBusiness: business });
    return business;
  },

  updateOwnerProfile: async (input) => {
    const business = requireActiveBusiness(get().activeBusiness);
    const db = await getDatabase();
    const owner = await saveOwnerProfile(db, business.id, input);
    set(toState(await loadSession(db)));
    return owner;
  },

  resetLocalData: async () => {
    await resetDatabase();
    const db = await getDatabase();
    set(toState(await loadSession(db)));
  },
}));
