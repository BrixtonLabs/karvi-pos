import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";

import { useUnitStore } from "@/stores/unit-store";

export function useUnits() {
  const { units, status, error, load } = useUnitStore(
    useShallow((state) => ({ units: state.units, status: state.status, error: state.error, load: state.load })),
  );

  useEffect(() => {
    if (status === "idle") load();
  }, [status, load]);

  return { units, loading: status === "idle" || status === "loading", error, reload: load };
}
