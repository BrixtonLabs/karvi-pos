export const SALE_MAX_LINES = 200;

export type Sale = {
  id: string;
  businessId: string;
  saleNumber: number;
  itemCount: number;
  subtotal: number;
  total: number;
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
  lineTotal: number;
  position: number;
};

export type SaleWithItems = Sale & { items: SaleItem[] };

export type NewSale = {
  businessId: string;
  saleNumber: number;
  itemCount: number;
  subtotal: number;
  total: number;
};

export type NewSaleItem = Omit<SaleItem, "id">;

export type SaleLineInput = {
  productId: string;
  quantity: number;
};

export type SalesSummary = {
  count: number;
  total: number;
};
