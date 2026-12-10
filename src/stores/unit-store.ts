import { create } from "zustand";

import { getDatabase } from "@/database/db";
import { getAllUnits } from "@/database/repositories/unit.repository";
import type { Unit } from "@/domain/unit";

type UnitStatus = "idle" | "loading" | "ready" | "error";

type UnitState = {
  units: Unit[];
  status: UnitStatus;
  error: string | null;
  load: () => Promise<void>;
};

export const useUnitStore = create<UnitState>()((set) => ({
  units: [],
  status: "idle",
  error: null,

  load: async () => {
    set({ status: "loading", error: null });
    try {
      const units = await getAllUnits(await getDatabase());
      set({ units, status: "ready" });
    } catch (error) {
      set({ status: "error", error: error instanceof Error ? error.message : String(error) });
    }
  },
}));
