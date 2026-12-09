import { useShallow } from "zustand/react/shallow";

import { useAppStore } from "@/stores/app-store";

export function useActiveBusiness() {
  return useAppStore(
    useShallow((state) => ({
      business: state.activeBusiness,
      loading: state.status === "loading" || state.refreshing,
      error: state.status === "error" ? state.error : state.refreshError,
      refresh: state.refreshActiveBusiness,
    })),
  );
}
