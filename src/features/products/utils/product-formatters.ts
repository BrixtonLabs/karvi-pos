import type { Business } from "@/domain/business";
import type { Product, ProductWithRelations } from "@/domain/product";
import { formatQuantity } from "@/lib/quantity";

export const UNCATEGORIZED_LABEL = "Uncategorized";
export const ARCHIVED_CATEGORY_LABEL = "Archived category";

export function categoryLabel(product: Pick<ProductWithRelations, "categoryId" | "categoryName" | "categoryActive">): string {
  if (!product.categoryId || !product.categoryName) return UNCATEGORIZED_LABEL;
  if (product.categoryActive === false) return `${product.categoryName} (${ARCHIVED_CATEGORY_LABEL.toLowerCase()})`;
  return product.categoryName;
}

export function unitLabel(product: Pick<ProductWithRelations, "unitName" | "unitSymbol">): string {
  if (!product.unitName) return "Not set";
  return product.unitSymbol && product.unitSymbol.toLowerCase() !== product.unitName.toLowerCase()
    ? `${product.unitName} (${product.unitSymbol})`
    : product.unitName;
}

export function showsStock(business: Pick<Business, "stockTrackingEnabled"> | null, product: Pick<Product, "trackStock">): boolean {
  return business?.stockTrackingEnabled === true && product.trackStock;
}

export function stockLabel(product: Pick<ProductWithRelations, "stockQuantity" | "unitSymbol">): string {
  const quantity = formatQuantity(product.stockQuantity);
  return product.unitSymbol ? `${quantity} ${product.unitSymbol}` : quantity;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
