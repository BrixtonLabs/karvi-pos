import { discountAmount, type Discount } from "@/lib/discount";
import { lineTotal } from "@/lib/money";
import type { CartLine } from "@/stores/cart-store";

export type CartLineAmounts = {
  gross: number | null;
  discount: number | null;
  total: number | null;
};

export type CartTotals = {
  lineCount: number;
  subtotal: number;
  lineDiscounts: number;
  discount: number | null;
  total: number;
  valid: boolean;
};

export function cartLineAmounts(line: CartLine): CartLineAmounts {
  const gross = lineTotal(line.product.sellingPrice, line.quantity);
  if (gross === null) return { gross: null, discount: null, total: null };
  const discount = discountAmount(gross, line.discount);
  return { gross, discount, total: discount === null ? null : gross - discount };
}

export function cartTotals(lines: readonly CartLine[], saleDiscount: Discount | null = null): CartTotals {
  let subtotal = 0;
  let lineDiscounts = 0;
  let valid = true;
  for (const line of lines) {
    const amounts = cartLineAmounts(line);
    if (amounts.total === null || amounts.discount === null) {
      valid = false;
      subtotal += amounts.gross ?? 0;
    } else {
      subtotal += amounts.total;
      lineDiscounts += amounts.discount;
    }
  }
  const discount = discountAmount(subtotal, saleDiscount);
  return {
    lineCount: lines.length,
    subtotal,
    lineDiscounts,
    discount,
    total: subtotal - (discount ?? 0),
    valid: valid && discount !== null,
  };
}

export function exceedsStock(line: CartLine, stockTrackingEnabled: boolean): boolean {
  return stockTrackingEnabled && line.product.trackStock && line.quantity > line.product.stockQuantity;
}

export function stockLimit(product: CartLine["product"], stockTrackingEnabled: boolean): number | undefined {
  return stockTrackingEnabled && product.trackStock ? Math.max(product.stockQuantity, 0) : undefined;
}
