import { getProductWithRelations, setProductStockQuantity } from "@/database/repositories/product.repository";
import { createStockMovement, getStockMovementsByProduct } from "@/database/repositories/stock-movement.repository";
import type { Database } from "@/database/types/database.types";
import { isLowStock, type ProductWithRelations } from "@/domain/product";
import type { StockMovement } from "@/domain/stock";
import { ProductNotFoundError } from "@/features/products/services/product.service";
import { formatQuantity, MAX_QUANTITY } from "@/lib/quantity";

import { stockAdjustmentSchema, type StockAdjustmentInput } from "../schemas/stock-adjustment.schema";

export class StockAdjustmentError extends Error {
  constructor(
    readonly field: "quantity" | null,
    message: string,
  ) {
    super(message);
    this.name = "StockAdjustmentError";
  }
}

export type StockAdjustmentResult = {
  product: ProductWithRelations;
  movement: StockMovement;
  lowStockAlert: boolean;
};

export type StockHistoryPage = {
  items: StockMovement[];
  hasMore: boolean;
};

function withUnit(quantity: number, product: Pick<ProductWithRelations, "unitSymbol">) {
  return product.unitSymbol ? `${formatQuantity(quantity)} ${product.unitSymbol}` : formatQuantity(quantity);
}

export async function adjustStock(
  db: Database,
  businessId: string,
  productId: string,
  input: StockAdjustmentInput,
): Promise<StockAdjustmentResult> {
  const values = stockAdjustmentSchema.parse(input);

  return db.transaction(async (tx) => {
    const product = await getProductWithRelations(tx, businessId, productId);
    if (!product) throw new ProductNotFoundError();
    if (!product.isActive) throw new StockAdjustmentError(null, "This product is archived. Restore it before changing its stock.");
    if (!product.trackStock) throw new StockAdjustmentError(null, "Stock tracking is off for this product. Turn it on before changing its stock.");

    const quantityChange = values.direction === "add" ? values.quantity : -values.quantity;
    const quantityAfter = product.stockQuantity + quantityChange;
    if (quantityAfter < 0) {
      throw new StockAdjustmentError("quantity", `You only have ${withUnit(product.stockQuantity, product)} in stock.`);
    }
    if (quantityAfter > MAX_QUANTITY) {
      throw new StockAdjustmentError("quantity", "That would be more stock than Karvi can keep for one product.");
    }

    await setProductStockQuantity(tx, businessId, productId, quantityAfter);
    const movement = await createStockMovement(tx, {
      businessId,
      productId,
      reason: values.reason,
      quantityChange,
      quantityAfter,
      note: values.note,
    });

    const updated = await getProductWithRelations(tx, businessId, productId);
    if (!updated) throw new ProductNotFoundError();
    return { product: updated, movement, lowStockAlert: quantityChange < 0 && isLowStock(updated) };
  });
}

export async function listStockHistory(
  db: Database,
  businessId: string,
  productId: string,
  options: { limit?: number; offset?: number } = {},
): Promise<StockHistoryPage> {
  const limit = options.limit ?? 10;
  const rows = await getStockMovementsByProduct(db, businessId, productId, { limit: limit + 1, offset: options.offset });
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}
