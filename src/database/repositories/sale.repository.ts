import { isDiscountType, type Discount } from "@/lib/discount";
import {
  isPaymentMethod,
  isSalePaymentMethod,
  isWallet,
  type AccountTotal,
  type NewSalePaymentLine,
  type PaymentMethod,
  type SalePaymentLine,
  type SalePaymentMethod,
  type Wallet,
} from "@/domain/payment";
import type { NewSale, NewSaleItem, Sale, SaleItem, SaleQuery, SalesSummary } from "@/domain/sale";
import { returnStateOf } from "@/domain/sale-return";

import type { SaleItemRow, SalePaymentRow, SaleRow, SqlExecutor, SqlValue } from "../types/database.types";
import { newId, nowIso } from "../utils";

export const DEFAULT_SALES_PAGE_SIZE = 20;
const MAX_SALES_PAGE_SIZE = 200;

function toDiscount(type: string | null, value: number): Discount | null {
  return isDiscountType(type) && value > 0 ? { type, value } : null;
}

export function toPaymentMethod(value: string): PaymentMethod {
  return isPaymentMethod(value) ? value : "cash";
}

export function toSalePaymentMethod(value: string): SalePaymentMethod {
  return isSalePaymentMethod(value) ? value : "cash";
}

export function toWallet(value: string | null): Wallet | null {
  return isWallet(value) ? value : null;
}

type ReturnTotals = { sold: number; returned: number; refunded: number };

const NO_RETURNS: ReturnTotals = { sold: 0, returned: 0, refunded: 0 };

const SALE_SELECT = "SELECT sales.*, c.name AS customer_name, c.phone AS customer_phone FROM sales LEFT JOIN customers c ON c.id = sales.customer_id";

export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function toSale(row: SaleRow, payments: SalePaymentLine[], returns: ReturnTotals = NO_RETURNS): Sale {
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
    payments,
    customerId: row.customer_id,
    customerName: row.customer_name ?? null,
    customerPhone: row.customer_phone ?? null,
    refunded: returns.refunded,
    returnState: returnStateOf(returns.sold, returns.returned),
    createdAt: row.created_at,
  };
}

function toSalePayment(row: SalePaymentRow): SalePaymentLine {
  return {
    id: row.id,
    saleId: row.sale_id,
    method: toSalePaymentMethod(row.method),
    wallet: toWallet(row.wallet),
    bankId: row.bank_id,
    bankName: row.bank_name,
    amount: row.amount,
    position: row.position,
  };
}

async function getPaymentsBySale(db: SqlExecutor, saleIds: readonly string[]): Promise<Map<string, SalePaymentLine[]>> {
  const bySale = new Map<string, SalePaymentLine[]>(saleIds.map((id) => [id, []]));
  if (saleIds.length === 0) return bySale;
  const rows = await db.getAll<SalePaymentRow>(
    `SELECT p.*, b.name AS bank_name FROM sale_payments p LEFT JOIN banks b ON b.id = p.bank_id
      WHERE p.sale_id IN (${saleIds.map(() => "?").join(", ")})
      ORDER BY p.sale_id, p.position ASC`,
    saleIds as SqlValue[],
  );
  for (const row of rows) bySale.get(row.sale_id)?.push(toSalePayment(row));
  return bySale;
}

async function getReturnTotalsBySale(db: SqlExecutor, saleIds: readonly string[]): Promise<Map<string, ReturnTotals>> {
  const bySale = new Map<string, ReturnTotals>();
  if (saleIds.length === 0) return bySale;
  const placeholders = saleIds.map(() => "?").join(", ");
  const rows = await db.getAll<{ sale_id: string; sold: number; returned: number; refunded: number }>(
    `SELECT i.sale_id,
            SUM(i.quantity) AS sold,
            SUM((SELECT COALESCE(SUM(ri.quantity), 0) FROM sale_return_items ri WHERE ri.sale_item_id = i.id)) AS returned,
            (SELECT COALESCE(SUM(r.refund_amount), 0) FROM sale_returns r WHERE r.sale_id = i.sale_id) AS refunded
       FROM sale_items i
      WHERE i.sale_id IN (${placeholders})
      GROUP BY i.sale_id`,
    saleIds as SqlValue[],
  );
  for (const row of rows) bySale.set(row.sale_id, { sold: row.sold, returned: row.returned, refunded: row.refunded });
  return bySale;
}

async function withPayments(db: SqlExecutor, rows: readonly SaleRow[]): Promise<Sale[]> {
  const ids = rows.map((row) => row.id);
  const [payments, returns] = await Promise.all([getPaymentsBySale(db, ids), getReturnTotalsBySale(db, ids)]);
  return rows.map((row) => toSale(row, payments.get(row.id) ?? [], returns.get(row.id)));
}

export async function createSalePayment(db: SqlExecutor, input: NewSalePaymentLine): Promise<void> {
  await db.run(
    "INSERT INTO sale_payments (id, sale_id, method, wallet, bank_id, amount, position) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [newId(), input.saleId, input.method, input.wallet, input.bankId, input.amount, input.position],
  );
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
    returnedQuantity: row.returned_quantity ?? 0,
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
    `INSERT INTO sales (id, business_id, sale_number, item_count, subtotal, discount_type, discount_value, discount_amount, tax_rate, tax_amount, total, customer_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      input.customerId ?? null,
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
  const row = await db.getFirst<SaleRow>(`${SALE_SELECT} WHERE sales.id = ? AND sales.business_id = ?`, [id, businessId]);
  return row ? ((await withPayments(db, [row]))[0] ?? null) : null;
}

export async function getSaleItems(db: SqlExecutor, saleId: string): Promise<SaleItem[]> {
  const rows = await db.getAll<SaleItemRow>(
    `SELECT i.*, (SELECT COALESCE(SUM(ri.quantity), 0) FROM sale_return_items ri WHERE ri.sale_item_id = i.id) AS returned_quantity
       FROM sale_items i WHERE i.sale_id = ? ORDER BY i.position ASC, i.rowid ASC`,
    [saleId],
  );
  return rows.map(toSaleItem);
}

export async function getSalesByBusiness(
  db: SqlExecutor,
  businessId: string,
  options: SaleQuery = {},
): Promise<Sale[]> {
  const limit = Math.min(Math.max(options.limit ?? DEFAULT_SALES_PAGE_SIZE, 1), MAX_SALES_PAGE_SIZE);
  const offset = Math.max(options.offset ?? 0, 0);
  const where = ["sales.business_id = ?"];
  const params: SqlValue[] = [businessId];
  if (options.customerId) {
    where.push("sales.customer_id = ?");
    params.push(options.customerId);
  }
  if (options.from) {
    where.push("sales.created_at >= ?");
    params.push(options.from);
  }
  if (options.to) {
    where.push("sales.created_at < ?");
    params.push(options.to);
  }
  const term = options.search?.trim() ?? "";
  if (term) {
    const number = /^#?\s*(\d+)$/.exec(term);
    const like = `%${escapeLike(term)}%`;
    const product = "EXISTS (SELECT 1 FROM sale_items i WHERE i.sale_id = sales.id AND i.product_name LIKE ? ESCAPE '\\')";
    const customer = "(c.name LIKE ? ESCAPE '\\' OR c.phone LIKE ? ESCAPE '\\')";
    if (number) {
      where.push(`(sales.sale_number = ? OR ${product} OR ${customer})`);
      params.push(Number(number[1]), like, like, like);
    } else {
      where.push(`(${product} OR ${customer})`);
      params.push(like, like, like);
    }
  }
  const rows = await db.getAll<SaleRow>(
    `${SALE_SELECT} WHERE ${where.join(" AND ")} ORDER BY sales.created_at DESC, sales.sale_number DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return withPayments(db, rows);
}

export async function getSalesSummary(db: SqlExecutor, businessId: string, fromIso: string, toIso: string): Promise<SalesSummary> {
  const row = await db.getFirst<{ count: number; total: number | null; discount: number | null; tax: number | null }>(
    "SELECT COUNT(*) AS count, SUM(total) AS total, SUM(discount_amount + (SELECT COALESCE(SUM(i.discount_amount), 0) FROM sale_items i WHERE i.sale_id = sales.id)) AS discount, SUM(tax_amount) AS tax FROM sales WHERE business_id = ? AND created_at >= ? AND created_at < ?",
    [businessId, fromIso, toIso],
  );
  const returns = await db.getFirst<{ count: number; refunded: number | null }>(
    "SELECT COUNT(*) AS count, SUM(refund_amount) AS refunded FROM sale_returns WHERE business_id = ? AND created_at >= ? AND created_at < ?",
    [businessId, fromIso, toIso],
  );
  return {
    count: row?.count ?? 0,
    total: row?.total ?? 0,
    discount: row?.discount ?? 0,
    tax: row?.tax ?? 0,
    returns: returns?.count ?? 0,
    refunded: returns?.refunded ?? 0,
  };
}

export async function getSaleTotalsByAccount(
  db: SqlExecutor,
  businessId: string,
  range?: { from: string; to: string },
): Promise<AccountTotal[]> {
  const rows = await db.getAll<{ method: string; wallet: string | null; bank_id: string | null; total: number }>(
    `SELECT p.method, p.wallet, p.bank_id, SUM(p.amount) AS total
       FROM sale_payments p JOIN sales s ON s.id = p.sale_id
      WHERE s.business_id = ? AND p.method != 'credit'${range ? " AND s.created_at >= ? AND s.created_at < ?" : ""}
      GROUP BY p.method, p.wallet, p.bank_id`,
    range ? [businessId, range.from, range.to] : [businessId],
  );
  return rows.map((row) => ({ method: toPaymentMethod(row.method), wallet: toWallet(row.wallet), bankId: row.bank_id, total: row.total }));
}

export async function getCreditSoldTotal(db: SqlExecutor, businessId: string, range: { from: string; to: string }): Promise<number> {
  const row = await db.getFirst<{ total: number | null }>(
    `SELECT SUM(p.amount) AS total FROM sale_payments p JOIN sales s ON s.id = p.sale_id
      WHERE s.business_id = ? AND p.method = 'credit' AND s.created_at >= ? AND s.created_at < ?`,
    [businessId, range.from, range.to],
  );
  return row?.total ?? 0;
}
