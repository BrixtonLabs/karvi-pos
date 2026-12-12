import { useEffect, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { useUnitStore } from "@/stores/unit-store";

export function useUnits() {
  const { all, status, error, load } = useUnitStore(
    useShallow((state) => ({ all: state.units, status: state.status, error: state.error, load: state.load })),
  );

  useEffect(() => {
    if (status === "idle") load();
  }, [status, load]);

  const groups = useMemo(
    () => ({
      units: all.filter((unit) => unit.isActive),
      builtIn: all.filter((unit) => unit.isActive && unit.isDefault),
      custom: all.filter((unit) => unit.isActive && !unit.isDefault),
      archived: all.filter((unit) => !unit.isActive),
    }),
    [all],
  );

  return { all, ...groups, loading: status === "idle" || status === "loading", error, reload: load };
}

export function useUnitActions() {
  return useUnitStore(
    useShallow((state) => ({ create: state.create, update: state.update, setArchived: state.setArchived, remove: state.remove })),
  );
}
