import { lineTotal } from "@/lib/money";
import type { CartLine } from "@/stores/cart-store";

export type CartTotals = {
  lineCount: number;
  total: number;
  valid: boolean;
};

export function cartLineTotal(line: CartLine): number | null {
  return lineTotal(line.product.sellingPrice, line.quantity);
}

export function cartTotals(lines: readonly CartLine[]): CartTotals {
  let total = 0;
  let valid = true;
  for (const line of lines) {
    const amount = cartLineTotal(line);
    if (amount === null) valid = false;
    else total += amount;
  }
  return { lineCount: lines.length, total, valid };
}

export function exceedsStock(line: CartLine, stockTrackingEnabled: boolean): boolean {
  return stockTrackingEnabled && line.product.trackStock && line.quantity > line.product.stockQuantity;
}

export function stockLimit(product: CartLine["product"], stockTrackingEnabled: boolean): number | undefined {
  return stockTrackingEnabled && product.trackStock ? Math.max(product.stockQuantity, 0) : undefined;
}
