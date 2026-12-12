import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { CustomerView, CustomerWithStats } from "@/domain/customer";
import type { CustomerFormInput } from "@/features/customers/schemas/customer.schema";
import { addCustomer, editCustomer, setCustomerArchived } from "@/features/customers/services/customer.service";
import { BusinessRequiredError } from "@/features/products/services/product.service";

import { useAppStore } from "./app-store";

type CustomerState = {
  revision: number;
  view: CustomerView;
  setView: (view: CustomerView) => void;
  create: (input: CustomerFormInput) => Promise<CustomerWithStats>;
  update: (id: string, input: CustomerFormInput) => Promise<CustomerWithStats>;
  setArchived: (id: string, archived: boolean) => Promise<CustomerWithStats>;
};

function activeBusinessId(): string {
  const id = useAppStore.getState().activeBusiness?.id;
  if (!id) throw new BusinessRequiredError();
  return id;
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
  };
});
