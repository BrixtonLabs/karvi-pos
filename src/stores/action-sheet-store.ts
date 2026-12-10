import type { ReactNode } from "react";
import { create } from "zustand";

import type { ActionSheetAction } from "@/components/ui/action-sheet";

export type ActionSheetContent = {
  header?: ReactNode;
  actions: readonly ActionSheetAction[];
};

type ActionSheetState = {
  sheet: ActionSheetContent | null;
  open: (sheet: ActionSheetContent) => void;
  close: () => void;
};

export const useActionSheetStore = create<ActionSheetState>()((set) => ({
  sheet: null,
  open: (sheet) => set({ sheet }),
  close: () => set({ sheet: null }),
}));
