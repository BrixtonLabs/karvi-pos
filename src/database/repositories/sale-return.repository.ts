import type { AccountTotal } from "@/domain/payment";
import type { NewSaleReturn, NewSaleReturnItem, SaleReturn, SaleReturnItem } from "@/domain/sale-return";

import type { SaleReturnItemRow, SaleReturnRow, SqlExecutor } from "../types/database.types";
import { emptyToNull, newId, nowIso } from "../utils";

import { toPaymentMethod, toWallet } from "./sale.repository";

function toSaleReturnItem(row: SaleReturnItemRow): SaleReturnItem {
  return {
    id: row.id,
    returnId: row.return_id,
    saleItemId: row.sale_item_id,
    productId: row.product_id,
    productName: row.product_name,
    unitSymbol: row.unit_symbol,
    quantity: row.quantity,
    amount: row.amount,
    position: row.position,
  };
}

function toSaleReturn(row: SaleReturnRow, items: SaleReturnItem[]): SaleReturn {
  return {
    id: row.id,
    businessId: row.business_id,
    saleId: row.sale_id,
    returnNumber: row.return_number,
    itemCount: row.item_count,
    refundAmount: row.refund_amount,
    refundMethod: toPaymentMethod(row.refund_method),
    creditAmount: row.credit_amount ?? 0,
    wallet: toWallet(row.wallet),
    bankId: row.bank_id,
    bankName: row.bank_name,
    note: row.note,
    createdAt: row.created_at,
    items,
  };
}

export async function getNextReturnNumber(db: SqlExecutor, businessId: string): Promise<number> {
  const row = await db.getFirst<{ next: number }>("SELECT COALESCE(MAX(return_number), 0) + 1 AS next FROM sale_returns WHERE business_id = ?", [
    businessId,
  ]);
  return row?.next ?? 1;
}

export async function createSaleReturn(db: SqlExecutor, input: NewSaleReturn & { returnNumber: number }): Promise<string> {
  const id = newId();
  await db.run(
    `INSERT INTO sale_returns (id, business_id, sale_id, return_number, item_count, refund_amount, credit_amount, refund_method, wallet, bank_id, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.businessId,
      input.saleId,
      input.returnNumber,
      input.itemCount,
      input.refundAmount,
      input.creditAmount,
      input.refundMethod,
      input.refundMethod === "wallet" ? input.wallet : null,
      input.refundMethod === "bank_transfer" ? input.bankId : null,
      emptyToNull(input.note),
      nowIso(),
    ],
  );
  return id;
}

export async function createSaleReturnItem(db: SqlExecutor, input: Omit<NewSaleReturnItem, "productName" | "unitSymbol">): Promise<void> {
  await db.run(
    `INSERT INTO sale_return_items (id, return_id, sale_item_id, product_id, quantity, amount, position)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [newId(), input.returnId, input.saleItemId, input.productId, input.quantity, input.amount, input.position],
  );
}

export async function getReturnsBySale(db: SqlExecutor, businessId: string, saleId: string): Promise<SaleReturn[]> {
  const rows = await db.getAll<SaleReturnRow>(
    `SELECT r.*, b.name AS bank_name FROM sale_returns r LEFT JOIN banks b ON b.id = r.bank_id
      WHERE r.sale_id = ? AND r.business_id = ?
      ORDER BY r.created_at ASC, r.return_number ASC`,
    [saleId, businessId],
  );
  if (rows.length === 0) return [];
  const items = await db.getAll<SaleReturnItemRow>(
    `SELECT ri.*, i.product_name, i.unit_symbol FROM sale_return_items ri
       JOIN sale_items i ON i.id = ri.sale_item_id
       JOIN sale_returns r ON r.id = ri.return_id
      WHERE r.sale_id = ?
      ORDER BY ri.position ASC`,
    [saleId],
  );
  return rows.map((row) => toSaleReturn(row, items.filter((item) => item.return_id === row.id).map(toSaleReturnItem)));
}

export async function getRefundedAmount(db: SqlExecutor, saleId: string): Promise<number> {
  const row = await db.getFirst<{ refunded: number | null }>("SELECT SUM(refund_amount) AS refunded FROM sale_returns WHERE sale_id = ?", [saleId]);
  return row?.refunded ?? 0;
}

export async function getReturnedCredit(db: SqlExecutor, saleId: string): Promise<number> {
  const row = await db.getFirst<{ credit: number | null }>("SELECT SUM(credit_amount) AS credit FROM sale_returns WHERE sale_id = ?", [saleId]);
  return row?.credit ?? 0;
}

export async function getRefundTotalsByAccount(db: SqlExecutor, businessId: string, range?: { from: string; to: string }): Promise<AccountTotal[]> {
  const rows = await db.getAll<{ method: string; wallet: string | null; bank_id: string | null; total: number }>(
    `SELECT refund_method AS method, wallet, bank_id, SUM(refund_amount - credit_amount) AS total FROM sale_returns
      WHERE business_id = ? AND refund_amount > credit_amount${range ? " AND created_at >= ? AND created_at < ?" : ""}
      GROUP BY refund_method, wallet, bank_id`,
    range ? [businessId, range.from, range.to] : [businessId],
  );
  return rows.map((row) => ({ method: toPaymentMethod(row.method), wallet: toWallet(row.wallet), bankId: row.bank_id, total: -row.total }));
}

export async function hasSaleStockMovement(db: SqlExecutor, saleId: string, productId: string): Promise<boolean> {
  const row = await db.getFirst<{ found: number }>(
    "SELECT 1 AS found FROM stock_movements WHERE sale_id = ? AND product_id = ? AND reason = 'sale' LIMIT 1",
    [saleId, productId],
  );
  return row !== null;
}
