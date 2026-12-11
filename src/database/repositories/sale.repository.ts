import { isDiscountType, type Discount } from "@/lib/discount";
import type { NewSale, NewSaleItem, Sale, SaleItem, SalesSummary } from "@/domain/sale";

import type { SaleItemRow, SaleRow, SqlExecutor } from "../types/database.types";
import { newId, nowIso } from "../utils";

export const DEFAULT_SALES_PAGE_SIZE = 20;
const MAX_SALES_PAGE_SIZE = 200;

function toDiscount(type: string | null, value: number): Discount | null {
  return isDiscountType(type) && value > 0 ? { type, value } : null;
}

function toSale(row: SaleRow): Sale {
  return {
    id: row.id,
    businessId: row.business_id,
    saleNumber: row.sale_number,
    itemCount: row.item_count,
    subtotal: row.subtotal,
    discount: toDiscount(row.discount_type, row.discount_value),
    discountAmount: row.discount_amount,
    taxRate: row.tax_rate,
    taxAmount: row.tax_amount,
    total: row.total,
    createdAt: row.created_at,
  };
}

function toSaleItem(row: SaleItemRow): SaleItem {
  return {
    id: row.id,
    saleId: row.sale_id,
    productId: row.product_id,
    productName: row.product_name,
    unitSymbol: row.unit_symbol,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    costPrice: row.cost_price,
    discount: toDiscount(row.discount_type, row.discount_value),
    discountAmount: row.discount_amount,
    lineTotal: row.line_total,
    position: row.position,
  };
}

export async function getNextSaleNumber(db: SqlExecutor, businessId: string): Promise<number> {
  const row = await db.getFirst<{ next: number }>("SELECT COALESCE(MAX(sale_number), 0) + 1 AS next FROM sales WHERE business_id = ?", [
    businessId,
  ]);
  return row?.next ?? 1;
}

export async function createSale(db: SqlExecutor, input: NewSale): Promise<Sale> {
  const id = newId();
  await db.run(
    `INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, discount_type, discount_value, discount_amount, tax_rate, tax_amount, total, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.businessId,
      input.saleNumber,
      input.itemCount,
      input.subtotal,
      input.discount?.type ?? null,
      input.discount?.value ?? 0,
      input.discountAmount,
      input.taxRate,
      input.taxAmount,
      input.total,
      nowIso(),
    ],
  );
  const created = await getSaleById(db, input.businessId, id);
  if (!created) throw new Error("Sale was not saved.");
  return created;
}

export async function createSaleItem(db: SqlExecutor, input: NewSaleItem): Promise<void> {
  await db.run(
    `INSERT INTO sale_items (id, sale_id, product_id, product_name, unit_symbol, quantity, unit_price, cost_price, discount_type, discount_value, discount_amount, line_total, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newId(),
      input.saleId,
      input.productId,
      input.productName,
      input.unitSymbol,
      input.quantity,
      input.unitPrice,
      input.costPrice,
      input.discount?.type ?? null,
      input.discount?.value ?? 0,
      input.discountAmount,
      input.lineTotal,
      input.position,
    ],
  );
}

export async function getSaleById(db: SqlExecutor, businessId: string, id: string): Promise<Sale | null> {
  const row = await db.getFirst<SaleRow>("SELECT * FROM sales WHERE id = ? AND business_id = ?", [id, businessId]);
  return row ? toSale(row) : null;
}

export async function getSaleItems(db: SqlExecutor, saleId: string): Promise<SaleItem[]> {
  const rows = await db.getAll<SaleItemRow>("SELECT * FROM sale_items WHERE sale_id = ? ORDER BY position ASC, rowid ASC", [saleId]);
  return rows.map(toSaleItem);
}

export async function getSalesByBusiness(
  db: SqlExecutor,
  businessId: string,
  options: { limit?: number; offset?: number } = {},
): Promise<Sale[]> {
  const limit = Math.min(Math.max(options.limit ?? DEFAULT_SALES_PAGE_SIZE, 1), MAX_SALES_PAGE_SIZE);
  const offset = Math.max(options.offset ?? 0, 0);
  const rows = await db.getAll<SaleRow>(
    "SELECT * FROM sales WHERE business_id = ? ORDER BY created_at DESC, sale_number DESC LIMIT ? OFFSET ?",
    [businessId, limit, offset],
  );
  return rows.map(toSale);
}

export async function getSalesSummary(db: SqlExecutor, businessId: string, fromIso: string, toIso: string): Promise<SalesSummary> {
  const row = await db.getFirst<{ count: number; total: number | null; discount: number | null; tax: number | null }>(
    "SELECT COUNT(*) AS count, SUM(total) AS total, SUM(discount_amount + (SELECT COALESCE(SUM(i.discount_amount), 0) FROM sale_items i WHERE i.sale_id = sales.id)) AS discount, SUM(tax_amount) AS tax FROM sales WHERE business_id = ? AND created_at >= ? AND created_at < ?",
    [businessId, fromIso, toIso],
  );
  return { count: row?.count ?? 0, total: row?.total ?? 0, discount: row?.discount ?? 0, tax: row?.tax ?? 0 };
}
