import { create } from "zustand";

import type { ProductWithRelations } from "@/domain/product";
import { MAX_QUANTITY } from "@/lib/quantity";

export const CART_STEP = 1000;

export type CartLine = {
  product: ProductWithRelations;
  quantity: number;
};

type CartState = {
  businessId: string | null;
  lines: CartLine[];
  bindBusiness: (businessId: string) => void;
  sync: (products: readonly ProductWithRelations[]) => void;
  add: (product: ProductWithRelations, max?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

function clamp(quantity: number): number {
  return Math.min(Math.max(Math.trunc(quantity), 0), MAX_QUANTITY);
}

export const useCartStore = create<CartState>()((set) => ({
  businessId: null,
  lines: [],

  bindBusiness: (businessId) => set((state) => (state.businessId === businessId ? state : { businessId, lines: [] })),

  sync: (products) =>
    set((state) => {
      const current = new Map(products.map((product) => [product.id, product]));
      return {
        lines: state.lines.flatMap((line) => {
          const product = current.get(line.product.id);
          return product && product.isActive ? [{ product, quantity: line.quantity }] : [];
        }),
      };
    }),

  add: (product, max = MAX_QUANTITY) =>
    set((state) => {
      const existing = state.lines.find((line) => line.product.id === product.id);
      const quantity = Math.min(clamp((existing?.quantity ?? 0) + CART_STEP), max);
      if (quantity <= 0 || quantity === existing?.quantity) return state;
      if (!existing) return { lines: [...state.lines, { product, quantity }] };
      return { lines: state.lines.map((line) => (line.product.id === product.id ? { product, quantity } : line)) };
    }),

  setQuantity: (productId, quantity) =>
    set((state) => {
      const next = clamp(quantity);
      if (next <= 0) return { lines: state.lines.filter((line) => line.product.id !== productId) };
      return { lines: state.lines.map((line) => (line.product.id === productId ? { ...line, quantity: next } : line)) };
    }),

  remove: (productId) => set((state) => ({ lines: state.lines.filter((line) => line.product.id !== productId) })),

  clear: () => set({ lines: [] }),
}));
