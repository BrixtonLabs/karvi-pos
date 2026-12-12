import type { CreditEntry, CreditPayment, CreditSummary, NewCreditPayment } from "@/domain/credit";

import type { CreditEntryRow, CreditPaymentRow, SqlExecutor } from "../types/database.types";
import { newId, nowIso } from "../utils";

import { toPaymentMethod, toWallet } from "./sale.repository";

export const CUSTOMER_BALANCE_SQL = `(
    (SELECT COALESCE(SUM(p.amount), 0) FROM sale_payments p JOIN sales s ON s.id = p.sale_id WHERE s.customer_id = c.id AND p.method = 'credit')
  - (SELECT COALESCE(SUM(r.credit_amount), 0) FROM sale_returns r JOIN sales s ON s.id = r.sale_id WHERE s.customer_id = c.id)
  - (SELECT COALESCE(SUM(cp.amount), 0) FROM credit_payments cp WHERE cp.customer_id = c.id)
)`;

const ENTRY_KIND_ORDER: Record<string, number> = { sale: 0, return: 1, payment: 2 };

function toCreditPayment(row: CreditPaymentRow): CreditPayment {
  return {
    id: row.id,
    businessId: row.business_id,
    customerId: row.customer_id,
    amount: row.amount,
    method: toPaymentMethod(row.method),
    wallet: toWallet(row.wallet),
    bankId: row.bank_id,
    bankName: row.bank_name,
    note: row.note,
    paidAt: row.paid_at,
    createdAt: row.created_at,
  };
}

function toCreditEntry(row: CreditEntryRow): CreditEntry {
  const kind = row.kind === "sale" || row.kind === "return" ? row.kind : "payment";
  return {
    kind,
    id: row.id,
    saleId: row.sale_id,
    number: row.number,
    at: row.at,
    amount: row.amount,
    method: row.method ? toPaymentMethod(row.method) : null,
    wallet: toWallet(row.wallet),
    bankName: row.bank_name,
    note: row.note,
    balanceAfter: row.balance_after,
  };
}

export async function getCustomerBalance(db: SqlExecutor, businessId: string, customerId: string): Promise<number> {
  const row = await db.getFirst<{ balance: number }>(`SELECT ${CUSTOMER_BALANCE_SQL} AS balance FROM customers c WHERE c.id = ? AND c.business_id = ?`, [
    customerId,
    businessId,
  ]);
  return row?.balance ?? 0;
}

export async function getCreditSummary(db: SqlExecutor, businessId: string): Promise<CreditSummary> {
  const row = await db.getFirst<{ customers: number | null; total: number | null }>(
    `SELECT COUNT(*) AS customers, SUM(balance) AS total
       FROM (SELECT ${CUSTOMER_BALANCE_SQL} AS balance FROM customers c WHERE c.business_id = ?)
      WHERE balance > 0`,
    [businessId],
  );
  return { customers: row?.customers ?? 0, total: row?.total ?? 0 };
}

export async function createCreditPayment(db: SqlExecutor, input: NewCreditPayment): Promise<CreditPayment> {
  const id = newId();
  await db.run(
    `INSERT INTO credit_payments (id, business_id, customer_id, amount, method, wallet, bank_id, note, paid_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.businessId,
      input.customerId,
      input.amount,
      input.method,
      input.method === "wallet" ? input.wallet : null,
      input.method === "bank_transfer" ? input.bankId : null,
      input.note,
      input.paidAt,
      nowIso(),
    ],
  );
  const row = await db.getFirst<CreditPaymentRow>(
    "SELECT cp.*, b.name AS bank_name FROM credit_payments cp LEFT JOIN banks b ON b.id = cp.bank_id WHERE cp.id = ?",
    [id],
  );
  if (!row) throw new Error("Credit payment was not saved.");
  return toCreditPayment(row);
}

export async function getCreditHistory(db: SqlExecutor, businessId: string, customerId: string, limit: number, offset: number): Promise<CreditEntry[]> {
  const rows = await db.getAll<CreditEntryRow>(
    `WITH entries AS (
        SELECT 'sale' AS kind, p.id AS id, s.id AS sale_id, s.sale_number AS number, s.created_at AS at, p.amount AS amount,
               NULL AS method, NULL AS wallet, NULL AS bank_name, NULL AS note, ${ENTRY_KIND_ORDER.sale} AS kind_order
          FROM sale_payments p JOIN sales s ON s.id = p.sale_id
         WHERE s.business_id = ? AND s.customer_id = ? AND p.method = 'credit'
        UNION ALL
        SELECT 'return', r.id, r.sale_id, r.return_number, r.created_at, -r.credit_amount, NULL, NULL, NULL, r.note, ${ENTRY_KIND_ORDER.return}
          FROM sale_returns r JOIN sales s ON s.id = r.sale_id
         WHERE r.business_id = ? AND s.customer_id = ? AND r.credit_amount > 0
        UNION ALL
        SELECT 'payment', cp.id, NULL, NULL, cp.paid_at, -cp.amount, cp.method, cp.wallet, b.name, cp.note, ${ENTRY_KIND_ORDER.payment}
          FROM credit_payments cp LEFT JOIN banks b ON b.id = cp.bank_id
         WHERE cp.business_id = ? AND cp.customer_id = ?
      )
      SELECT *, SUM(amount) OVER (ORDER BY at, kind_order, id ROWS UNBOUNDED PRECEDING) AS balance_after
        FROM entries
       ORDER BY at DESC, kind_order DESC, id DESC
       LIMIT ? OFFSET ?`,
    [businessId, customerId, businessId, customerId, businessId, customerId, limit, offset],
  );
  return rows.map(toCreditEntry);
}

export async function getCreditPaymentTotalsByAccount(db: SqlExecutor, businessId: string) {
  const rows = await db.getAll<{ method: string; wallet: string | null; bank_id: string | null; total: number }>(
    "SELECT method, wallet, bank_id, SUM(amount) AS total FROM credit_payments WHERE business_id = ? GROUP BY method, wallet, bank_id",
    [businessId],
  );
  return rows.map((row) => ({ method: toPaymentMethod(row.method), wallet: toWallet(row.wallet), bankId: row.bank_id, total: row.total }));
}
