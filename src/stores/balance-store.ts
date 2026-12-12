import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { BalanceAccount, BalanceAdjustment } from "@/domain/payment";
import type { BalanceAdjustmentInput } from "@/features/payments/schemas/balance-adjustment.schema";
import { adjustBalance } from "@/features/payments/services/balance.service";
import { BusinessRequiredError } from "@/features/products/services/product.service";

import { useAppStore } from "./app-store";

type BalanceState = {
  revision: number;
  adjust: (account: BalanceAccount, input: BalanceAdjustmentInput) => Promise<BalanceAdjustment | null>;
};

export const useBalanceStore = create<BalanceState>()((set) => ({
  revision: 0,

  adjust: async (account, input) => {
    const business = useAppStore.getState().activeBusiness;
    if (!business) throw new BusinessRequiredError();
    const adjustment = await adjustBalance(await getDatabase(), business.id, business.currency, account, input);
    set((state) => ({ revision: state.revision + 1 }));
    return adjustment;
  },
}));
