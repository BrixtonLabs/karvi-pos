import { create } from "zustand";

import { getDatabase } from "@/database/db";
import type { Unit, UnitWithUsage } from "@/domain/unit";
import type { UnitFormInput } from "@/features/units/schemas/unit.schema";
import { createUnit, editUnit, listUnits, removeUnit, setUnitArchived } from "@/features/units/services/unit.service";

import { useProductStore } from "./product-store";

type UnitStatus = "idle" | "loading" | "ready" | "error";

type UnitState = {
  units: UnitWithUsage[];
  status: UnitStatus;
  error: string | null;

  load: () => Promise<void>;
  create: (input: UnitFormInput) => Promise<Unit>;
  update: (id: string, input: UnitFormInput) => Promise<Unit>;
  setArchived: (id: string, archived: boolean) => Promise<Unit>;
  remove: (id: string) => Promise<void>;
};

let notifyingProducts = false;

function notifyProducts() {
  notifyingProducts = true;
  try {
    useProductStore.setState((state) => ({ revision: state.revision + 1 }));
  } finally {
    notifyingProducts = false;
  }
}

export const useUnitStore = create<UnitState>()((set, get) => {
  async function refetch() {
    const units = await listUnits(await getDatabase());
    set({ units, status: "ready", error: null });
  }

  async function mutate<T>(task: () => Promise<T>): Promise<T> {
    const result = await task();
    await refetch();
    notifyProducts();
    return result;
  }

  useProductStore.subscribe((state, previous) => {
    if (notifyingProducts || state.revision === previous.revision || get().status !== "ready") return;
    refetch().catch((error) => console.error("[units] Failed to refresh units", error));
  });

  return {
    units: [],
    status: "idle",
    error: null,

    load: async () => {
      set({ status: "loading", error: null });
      try {
        await refetch();
      } catch (error) {
        set({ status: "error", error: error instanceof Error ? error.message : String(error) });
      }
    },

    create: (input) => mutate(async () => createUnit(await getDatabase(), input)),
    update: (id, input) => mutate(async () => editUnit(await getDatabase(), id, input)),
    setArchived: (id, archived) => mutate(async () => setUnitArchived(await getDatabase(), id, archived)),
    remove: (id) => mutate(async () => removeUnit(await getDatabase(), id)),
  };
});
