import type { Business } from "@/domain/business";
import type { ProductWithRelations } from "@/domain/product";
import { formatQuantity } from "@/lib/quantity";

export function lowStockAlertsEnabled(business: Pick<Business, "stockTrackingEnabled" | "lowStockAlertEnabled"> | null): boolean {
  return business?.stockTrackingEnabled === true && business.lowStockAlertEnabled;
}

function withUnit(quantity: number, unitSymbol: string | null) {
  return unitSymbol ? `${formatQuantity(quantity)} ${unitSymbol}` : formatQuantity(quantity);
}

export type LowStockNotice = {
  title: string;
  body: string;
};

export function lowStockNotice(product: Pick<ProductWithRelations, "name" | "stockQuantity" | "lowStockLevel" | "unitSymbol">): LowStockNotice {
  if (product.stockQuantity <= 0) {
    return {
      title: `Out of stock: ${product.name}`,
      body: `${product.name} has run out. Restock it so you don't miss sales.`,
    };
  }
  const left = withUnit(product.stockQuantity, product.unitSymbol);
  const level = product.lowStockLevel === null ? "" : ` Your low stock level is ${withUnit(product.lowStockLevel, product.unitSymbol)}.`;
  return {
    title: `Low stock: ${product.name}`,
    body: `Only ${left} left.${level} Time to reorder.`,
  };
}
