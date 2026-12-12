import { STOCK_REASONS, type NewStockMovement, type StockMovement, type StockReason } from "@/domain/stock";

import type { SqlExecutor, StockMovementRow } from "../types/database.types";
import { emptyToNull, newId, nowIso } from "../utils";

export const DEFAULT_STOCK_HISTORY_PAGE_SIZE = 10;
const MAX_STOCK_HISTORY_PAGE_SIZE = 200;

function toStockMovement(row: StockMovementRow): StockMovement {
  const reason = (STOCK_REASONS as readonly string[]).includes(row.reason) ? (row.reason as StockReason) : "correction";
  return {
    id: row.id,
    businessId: row.business_id,
    productId: row.product_id,
    reason,
    quantityChange: row.quantity_change,
    quantityAfter: row.quantity_after,
    note: row.note,
    saleId: row.sale_id,
    saleReturnId: row.sale_return_id,
    createdAt: row.created_at,
  };
}

export async function createStockMovement(db: SqlExecutor, input: NewStockMovement): Promise<StockMovement> {
  const id = newId();
  await db.run(
    `INSERT INTO stock_movements (id, business_id, product_id, reason, quantity_change, quantity_after, note, sale_id, sale_return_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.businessId,
      input.productId,
      input.reason,
      input.quantityChange,
      input.quantityAfter,
      emptyToNull(input.note),
      input.saleId ?? null,
      input.saleReturnId ?? null,
      nowIso(),
    ],
  );
  const row = await db.getFirst<StockMovementRow>("SELECT * FROM stock_movements WHERE id = ?", [id]);
  if (!row) throw new Error("Stock movement was not saved.");
  return toStockMovement(row);
}

export async function getStockMovementsByProduct(
  db: SqlExecutor,
  businessId: string,
  productId: string,
  options: { limit?: number; offset?: number } = {},
): Promise<StockMovement[]> {
  const limit = Math.min(Math.max(options.limit ?? DEFAULT_STOCK_HISTORY_PAGE_SIZE, 1), MAX_STOCK_HISTORY_PAGE_SIZE);
  const offset = Math.max(options.offset ?? 0, 0);
  const rows = await db.getAll<StockMovementRow>(
    `SELECT * FROM stock_movements
      WHERE business_id = ? AND product_id = ?
      ORDER BY created_at DESC, rowid DESC
      LIMIT ? OFFSET ?`,
    [businessId, productId, limit, offset],
  );
  return rows.map(toStockMovement);
}

export async function sumStockMovements(db: SqlExecutor, businessId: string, productId: string): Promise<number> {
  const row = await db.getFirst<{ total: number | null }>(
    "SELECT SUM(quantity_change) AS total FROM stock_movements WHERE business_id = ? AND product_id = ?",
    [businessId, productId],
  );
  return row?.total ?? 0;
}
