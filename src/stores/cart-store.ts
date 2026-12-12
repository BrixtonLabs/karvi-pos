import { create } from "zustand";

import type { ProductWithRelations } from "@/domain/product";
import type { Discount } from "@/lib/discount";
import { MAX_QUANTITY } from "@/lib/quantity";

export const CART_STEP = 1000;

export type CartLine = {
  product: ProductWithRelations;
  quantity: number;
  discount: Discount | null;
};

export type CartCustomer = {
  id: string;
  name: string;
  phone: string;
};

type CartState = {
  businessId: string | null;
  lines: CartLine[];
  discount: Discount | null;
  customer: CartCustomer | null;
  setCustomer: (customer: CartCustomer | null) => void;
  bindBusiness: (businessId: string) => void;
  sync: (products: readonly ProductWithRelations[]) => void;
  add: (product: ProductWithRelations, max?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  setLineDiscount: (productId: string, discount: Discount | null) => void;
  setDiscount: (discount: Discount | null) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

function clamp(quantity: number): number {
  return Math.min(Math.max(Math.trunc(quantity), 0), MAX_QUANTITY);
}

export const useCartStore = create<CartState>()((set) => ({
  businessId: null,
  lines: [],
  discount: null,
  customer: null,

  setCustomer: (customer) => set({ customer }),

  bindBusiness: (businessId) => set((state) => (state.businessId === businessId ? state : { businessId, lines: [], discount: null, customer: null })),

  sync: (products) =>
    set((state) => {
      const current = new Map(products.map((product) => [product.id, product]));
      return {
        lines: state.lines.flatMap((line) => {
          const product = current.get(line.product.id);
          return product && product.isActive ? [{ ...line, product }] : [];
        }),
      };
    }),

  add: (product, max = MAX_QUANTITY) =>
    set((state) => {
      const existing = state.lines.find((line) => line.product.id === product.id);
      const quantity = Math.min(clamp((existing?.quantity ?? 0) + CART_STEP), max);
      if (quantity <= 0 || quantity === existing?.quantity) return state;
      if (!existing) return { lines: [...state.lines, { product, quantity, discount: null }] };
      return { lines: state.lines.map((line) => (line.product.id === product.id ? { ...line, product, quantity } : line)) };
    }),

  setQuantity: (productId, quantity) =>
    set((state) => {
      const next = clamp(quantity);
      if (next <= 0) {
        const lines = state.lines.filter((line) => line.product.id !== productId);
        return lines.length === 0 ? { lines, discount: null } : { lines };
      }
      return { lines: state.lines.map((line) => (line.product.id === productId ? { ...line, quantity: next } : line)) };
    }),

  setLineDiscount: (productId, discount) =>
    set((state) => ({ lines: state.lines.map((line) => (line.product.id === productId ? { ...line, discount } : line)) })),

  setDiscount: (discount) => set({ discount }),

  remove: (productId) =>
    set((state) => {
      const lines = state.lines.filter((line) => line.product.id !== productId);
      return lines.length === 0 ? { lines, discount: null } : { lines };
    }),

  clear: () => set({ lines: [], discount: null, customer: null }),
}));
