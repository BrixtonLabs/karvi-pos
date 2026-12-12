import type { PaymentMethod, Wallet } from "./payment";

export const RETURN_NOTE_MAX = 200;

export type SaleReturnItem = {
  id: string;
  returnId: string;
  saleItemId: string;
  productId: string;
  productName: string;
  unitSymbol: string | null;
  quantity: number;
  amount: number;
  position: number;
};

export type SaleReturn = {
  id: string;
  businessId: string;
  saleId: string;
  returnNumber: number;
  itemCount: number;
  refundAmount: number;
  creditAmount: number;
  refundMethod: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
  bankName: string | null;
  note: string | null;
  createdAt: string;
  items: SaleReturnItem[];
};

export type NewSaleReturn = Omit<SaleReturn, "id" | "returnNumber" | "bankName" | "createdAt" | "items">;

export type NewSaleReturnItem = Omit<SaleReturnItem, "id">;

export type ReturnLineInput = {
  saleItemId: string;
  quantity: number;
};

export type RefundInput = {
  method: PaymentMethod;
  wallet: Wallet | null;
  bankId: string | null;
};

export type ReturnState = "none" | "partial" | "full";

export const RETURN_STATE_LABELS: Record<ReturnState, string> = {
  none: "",
  partial: "Part returned",
  full: "Returned",
};

type RefundSale = {
  subtotal: number;
  total: number;
  items: readonly { id: string; quantity: number; lineTotal: number }[];
};

type RefundPlan = {
  amounts: Map<string, number>;
  total: number;
};

function lineShare(lineTotal: number, quantity: number, sold: number, saleTotal: number, subtotal: number): number {
  if (subtotal <= 0 || sold <= 0) return 0;
  const numerator = BigInt(lineTotal) * BigInt(quantity) * BigInt(saleTotal);
  const denominator = BigInt(sold) * BigInt(subtotal);
  return Number((numerator * BigInt(2) + denominator) / (denominator * BigInt(2)));
}

export function planRefund(
  sale: RefundSale,
  lines: readonly ReturnLineInput[],
  returned: ReadonlyMap<string, number>,
  alreadyRefunded: number,
): RefundPlan {
  const amounts = new Map<string, number>();
  for (const line of lines) {
    const item = sale.items.find((entry) => entry.id === line.saleItemId);
    if (!item || line.quantity <= 0) continue;
    amounts.set(item.id, lineShare(item.lineTotal, line.quantity, item.quantity, sale.total, sale.subtotal));
  }

  const left = Math.max(sale.total - alreadyRefunded, 0);
  let total = [...amounts.values()].reduce((sum, amount) => sum + amount, 0);
  const returnsEverything = sale.items.every((item) => {
    const now = lines.filter((line) => line.saleItemId === item.id).reduce((sum, line) => sum + line.quantity, 0);
    return (returned.get(item.id) ?? 0) + now >= item.quantity;
  });

  if ((returnsEverything || total > left) && amounts.size > 0) {
    const last = [...amounts.keys()].pop() as string;
    amounts.set(last, Math.max((amounts.get(last) ?? 0) + left - total, 0));
    total = [...amounts.values()].reduce((sum, amount) => sum + amount, 0);
  }

  return { amounts, total };
}

export function returnStateOf(sold: number, returned: number): ReturnState {
  if (returned <= 0) return "none";
  return returned >= sold ? "full" : "partial";
}
