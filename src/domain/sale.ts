import type { Discount } from "@/lib/discount";

import type { SalePaymentLine } from "./payment";
import type { ReturnState, SaleReturn } from "./sale-return";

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
  payments: SalePaymentLine[];
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  refunded: number;
  returnState: ReturnState;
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
  returnedQuantity: number;
};

export type SaleWithItems = Sale & { items: SaleItem[]; returns: SaleReturn[] };

export type SaleQuery = {
  search?: string;
  customerId?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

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
  customerId?: string | null;
};

export type NewSaleItem = Omit<SaleItem, "id" | "returnedQuantity">;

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
  returns: number;
  refunded: number;
};
