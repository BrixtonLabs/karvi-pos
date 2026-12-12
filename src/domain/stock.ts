export const STOCK_REASONS = ["opening", "received", "damaged", "expired", "lost", "correction", "sale", "return"] as const;

export type StockReason = (typeof STOCK_REASONS)[number];

export const STOCK_DIRECTIONS = ["add", "remove"] as const;

export type StockDirection = (typeof STOCK_DIRECTIONS)[number];

export const STOCK_REASON_LABELS: Record<StockReason, string> = {
  opening: "Opening stock",
  received: "Received",
  damaged: "Damaged",
  expired: "Expired",
  lost: "Lost",
  correction: "Correction",
  sale: "Sale",
  return: "Return",
};

export const STOCK_DIRECTION_LABELS: Record<StockDirection, string> = {
  add: "Add stock",
  remove: "Remove stock",
};

export const ADJUSTMENT_REASONS = {
  add: ["received", "correction"],
  remove: ["damaged", "expired", "lost", "correction"],
} as const satisfies Record<StockDirection, readonly StockReason[]>;

export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[StockDirection][number];

export const STOCK_NOTE_MAX = 200;

export type StockMovement = {
  id: string;
  businessId: string;
  productId: string;
  reason: StockReason;
  quantityChange: number;
  quantityAfter: number;
  note: string | null;
  saleId: string | null;
  saleReturnId: string | null;
  createdAt: string;
};

export type NewStockMovement = {
  businessId: string;
  productId: string;
  reason: StockReason;
  quantityChange: number;
  quantityAfter: number;
  note?: string | null;
  saleId?: string | null;
  saleReturnId?: string | null;
};
