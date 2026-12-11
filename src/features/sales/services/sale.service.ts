import { getBusinessById } from "@/database/repositories/business.repository";
import { getProductWithRelations, setProductStockQuantity } from "@/database/repositories/product.repository";
import {
  createSale,
  createSaleItem,
  getNextSaleNumber,
  getSaleById,
  getSaleItems,
  getSalesByBusiness,
  getSalesSummary,
} from "@/database/repositories/sale.repository";
import { createStockMovement } from "@/database/repositories/stock-movement.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import { isLowStock, type ProductWithRelations } from "@/domain/product";
import { SALE_MAX_LINES, type Sale, type SaleLineInput, type SalesSummary, type SaleWithItems } from "@/domain/sale";
import { BusinessRequiredError } from "@/features/products/services/product.service";
import { lineTotal, MAX_MINOR_AMOUNT } from "@/lib/money";
import { MAX_QUANTITY } from "@/lib/quantity";

export class SaleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SaleError";
  }
}

export class SaleNotFoundError extends Error {
  constructor() {
    super("This sale no longer exists.");
    this.name = "SaleNotFoundError";
  }
}

export type StockShortage = {
  productId: string;
  productName: string;
  unitSymbol: string | null;
  requested: number;
  available: number;
};

export class InsufficientStockError extends Error {
  constructor(readonly shortages: StockShortage[]) {
    super(
      shortages.length === 1
        ? `There is not enough ${shortages[0].productName} in stock.`
        : `${shortages.length} products do not have enough stock.`,
    );
    this.name = "InsufficientStockError";
  }
}

export type CompleteSaleOptions = {
  allowOversell?: boolean;
};

export type CompletedSale = {
  sale: SaleWithItems;
  lowStock: ProductWithRelations[];
};

export type SalesPage = {
  items: Sale[];
  hasMore: boolean;
};

function mergeLines(lines: readonly SaleLineInput[]): SaleLineInput[] {
  const merged = new Map<string, number>();
  for (const line of lines) {
    if (!line.productId) throw new SaleError("A product in this sale is missing.");
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) throw new SaleError("Every product in a sale needs a quantity above zero.");
    merged.set(line.productId, (merged.get(line.productId) ?? 0) + line.quantity);
  }
  if (merged.size === 0) throw new SaleError("Add at least one product to the sale.");
  if (merged.size > SALE_MAX_LINES) throw new SaleError(`A sale can have at most ${SALE_MAX_LINES} products.`);
  for (const quantity of merged.values()) {
    if (quantity > MAX_QUANTITY) throw new SaleError("One of the quantities is too large.");
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

async function loadSale(db: SqlExecutor, businessId: string, id: string): Promise<SaleWithItems> {
  const sale = await getSaleById(db, businessId, id);
  if (!sale) throw new SaleNotFoundError();
  return { ...sale, items: await getSaleItems(db, sale.id) };
}

export async function completeSale(
  db: Database,
  businessId: string,
  lines: readonly SaleLineInput[],
  options: CompleteSaleOptions = {},
): Promise<CompletedSale> {
  const merged = mergeLines(lines);

  return db.transaction(async (tx) => {
    const business = await getBusinessById(tx, businessId);
    if (!business) throw new BusinessRequiredError();

    const priced: { product: ProductWithRelations; quantity: number; total: number; deductsStock: boolean }[] = [];
    const shortages: StockShortage[] = [];
    let subtotal = 0;

    for (const line of merged) {
      const product = await getProductWithRelations(tx, businessId, line.productId);
      if (!product) throw new SaleError("A product in this sale no longer exists. Remove it and try again.");
      if (!product.isActive) throw new SaleError(`"${product.name}" is archived. Remove it from the sale or restore it first.`);

      const total = lineTotal(product.sellingPrice, line.quantity);
      if (total === null) throw new SaleError(`The amount for "${product.name}" is too large.`);
      subtotal += total;
      if (subtotal > MAX_MINOR_AMOUNT) throw new SaleError("The total for this sale is too large.");

      const deductsStock = business.stockTrackingEnabled && product.trackStock;
      if (deductsStock && line.quantity > product.stockQuantity) {
        shortages.push({
          productId: product.id,
          productName: product.name,
          unitSymbol: product.unitSymbol,
          requested: line.quantity,
          available: product.stockQuantity,
        });
      }
      priced.push({ product, quantity: line.quantity, total, deductsStock });
    }

    if (shortages.length > 0 && !options.allowOversell) throw new InsufficientStockError(shortages);

    const sale = await createSale(tx, {
      businessId,
      saleNumber: await getNextSaleNumber(tx, businessId),
      itemCount: priced.length,
      subtotal,
      total: subtotal,
    });

    const lowStock: ProductWithRelations[] = [];
    for (const [position, { product, quantity, total, deductsStock }] of priced.entries()) {
      await createSaleItem(tx, {
        saleId: sale.id,
        productId: product.id,
        productName: product.name,
        unitSymbol: product.unitSymbol,
        quantity,
        unitPrice: product.sellingPrice,
        costPrice: product.costPrice,
        lineTotal: total,
        position,
      });
      if (!deductsStock) continue;

      const quantityAfter = product.stockQuantity - quantity;
      await setProductStockQuantity(tx, businessId, product.id, quantityAfter);
      await createStockMovement(tx, {
        businessId,
        productId: product.id,
        reason: "sale",
        quantityChange: -quantity,
        quantityAfter,
        note: `Sale #${sale.saleNumber}`,
        saleId: sale.id,
      });
      const updated = { ...product, stockQuantity: quantityAfter };
      if (isLowStock(updated)) lowStock.push(updated);
    }

    return { sale: await loadSale(tx, businessId, sale.id), lowStock };
  });
}

export function getSale(db: Database, businessId: string, id: string): Promise<SaleWithItems> {
  return loadSale(db, businessId, id);
}

export async function listSales(db: Database, businessId: string, options: { limit?: number; offset?: number } = {}): Promise<SalesPage> {
  const limit = options.limit ?? 20;
  const rows = await getSalesByBusiness(db, businessId, { limit: limit + 1, offset: options.offset });
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

export function dayRange(date = new Date()): { from: string; to: string } {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function summarizeSales(db: Database, businessId: string, range: { from: string; to: string }): Promise<SalesSummary> {
  return getSalesSummary(db, businessId, range.from, range.to);
}
