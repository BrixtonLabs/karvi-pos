import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { Bank } from "@/domain/payment";
import { BusinessRequiredError } from "@/features/products/services/product.service";
import type { BankFormInput } from "@/features/payments/schemas/bank.schema";
import { addBank, editBank, listBanks, setBankArchived } from "@/features/payments/services/bank.service";

import { useAppStore } from "./app-store";
import { useBalanceStore } from "./balance-store";

type BankStatus = "idle" | "loading" | "ready" | "error";

type BankState = {
  businessId: string | null;
  banks: Bank[];
  status: BankStatus;
  error: string | null;
  revision: number;

  load: () => Promise<void>;
  create: (input: BankFormInput) => Promise<Bank>;
  update: (id: string, input: BankFormInput) => Promise<Bank>;
  setArchived: (id: string, archived: boolean) => Promise<Bank>;
};

function activeBusiness() {
  const business = useAppStore.getState().activeBusiness;
  if (!business) throw new BusinessRequiredError();
  return business;
}

export const useBankStore = create<BankState>()((set) => {
  async function refetch(businessId: string) {
    const banks = await listBanks(await getDatabase(), businessId);
    if (useAppStore.getState().activeBusiness?.id !== businessId) {
      set({ status: "idle" });
      return;
    }
    set((state) => ({ businessId, banks, status: "ready", error: null, revision: state.revision + 1 }));
  }

  async function mutate<T>(task: (businessId: string, currency: string) => Promise<T>): Promise<T> {
    const { id, currency } = activeBusiness();
    const result = await task(id, currency);
    await refetch(id);
    useBalanceStore.setState((state) => ({ revision: state.revision + 1 }));
    return result;
  }

  return {
    businessId: null,
    banks: [],
    status: "idle",
    error: null,
    revision: 0,

    load: async () => {
      const businessId = useAppStore.getState().activeBusiness?.id;
      if (!businessId) return;
      set((state) => ({ status: "loading", error: null, ...(state.businessId === businessId ? {} : { businessId, banks: [] }) }));
      try {
        await refetch(businessId);
      } catch (error) {
        set({ status: "error", error: error instanceof Error ? error.message : String(error) });
      }
    },

    create: (input) => mutate(async (businessId, currency) => addBank(await getDatabase(), businessId, currency, input)),
    update: (id, input) => mutate(async (businessId, currency) => editBank(await getDatabase(), businessId, currency, id, input)),
    setArchived: (id, archived) => mutate(async (businessId) => setBankArchived(await getDatabase(), businessId, id, archived)),
  };
});
