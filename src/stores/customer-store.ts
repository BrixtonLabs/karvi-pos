import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { CreditPayment } from "@/domain/credit";
import type { CustomerView, CustomerWithStats } from "@/domain/customer";
import type { CreditPaymentInput } from "@/features/customers/schemas/credit-payment.schema";
import { recordCreditPayment } from "@/features/customers/services/credit.service";
import type { CustomerFormInput } from "@/features/customers/schemas/customer.schema";
import { addCustomer, editCustomer, setCustomerArchived } from "@/features/customers/services/customer.service";
import { BusinessRequiredError } from "@/features/products/services/product.service";

import { useAppStore } from "./app-store";
import { useBalanceStore } from "./balance-store";

type CustomerState = {
  revision: number;
  view: CustomerView;
  setView: (view: CustomerView) => void;
  create: (input: CustomerFormInput) => Promise<CustomerWithStats>;
  update: (id: string, input: CustomerFormInput) => Promise<CustomerWithStats>;
  setArchived: (id: string, archived: boolean) => Promise<CustomerWithStats>;
  recordPayment: (id: string, input: CreditPaymentInput) => Promise<CreditPayment>;
};

function activeBusiness() {
  const business = useAppStore.getState().activeBusiness;
  if (!business) throw new BusinessRequiredError();
  return business;
}

function activeBusinessId(): string {
  return activeBusiness().id;
}

export const useCustomerStore = create<CustomerState>()((set) => {
  async function mutate<T>(task: (businessId: string) => Promise<T>): Promise<T> {
    const result = await task(activeBusinessId());
    set((state) => ({ revision: state.revision + 1 }));
    return result;
  }

  return {
    revision: 0,
    view: "active",
    setView: (view) => set({ view }),
    create: (input) => mutate(async (businessId) => addCustomer(await getDatabase(), businessId, input)),
    update: (id, input) => mutate(async (businessId) => editCustomer(await getDatabase(), businessId, id, input)),
    setArchived: (id, archived) => mutate(async (businessId) => setCustomerArchived(await getDatabase(), businessId, id, archived)),
    recordPayment: async (id, input) => {
      const business = activeBusiness();
      const payment = await recordCreditPayment(await getDatabase(), business.id, business.currency, id, input);
      set((state) => ({ revision: state.revision + 1 }));
      useBalanceStore.setState((state) => ({ revision: state.revision + 1 }));
      return payment;
    },
  };
});
