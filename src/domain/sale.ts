import type { Discount } from "@/lib/discount";

import type { PaymentMethod, Wallet } from "./payment";

export const SALE_MAX_LINES = 200;

export type Sale = {
  id: string;
  businessId: string;
  saleNumber: number;
  itemCount: number;
  subtotal: number;
  discount: Discount | null;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  bankName: string | null;
  createdAt: string;
};

export type SaleItem = {
  id: string;
  saleId: string;
  productId: string;
  productName: string;
  unitSymbol: string | null;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  discount: Discount | null;
  discountAmount: number;
  lineTotal: number;
  position: number;
};

export type SaleWithItems = Sale & { items: SaleItem[] };

export type NewSale = {
  businessId: string;
  saleNumber: number;
  itemCount: number;
  subtotal: number;
  discount: Discount | null;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
};

export type NewSaleItem = Omit<SaleItem, "id">;

export type SaleLineInput = {
  productId: string;
  quantity: number;
  discount?: Discount | null;
};

export type SalesSummary = {
  count: number;
  total: number;
  discount: number;
  tax: number;
};
