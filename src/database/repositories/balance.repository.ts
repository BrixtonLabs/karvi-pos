import type { AccountTotal, BalanceAdjustment, NewBalanceAdjustment } from "@/domain/payment";

import type { BalanceAdjustmentRow, SqlExecutor } from "../types/database.types";
import { newId, nowIso } from "../utils";
import { toPaymentMethod } from "./sale.repository";

const ADJUSTMENT_SELECT = "SELECT a.*, b.name AS bank_name FROM balance_adjustments a LEFT JOIN banks b ON b.id = a.bank_id";

function toAdjustment(row: BalanceAdjustmentRow): BalanceAdjustment {
  return {
    id: row.id,
    businessId: row.business_id,
    method: toPaymentMethod(row.method),
    bankId: row.bank_id,
    bankName: row.bank_name,
    amount: row.amount,
    note: row.note,
    createdAt: row.created_at,
  };
}

export async function createBalanceAdjustment(db: SqlExecutor, input: NewBalanceAdjustment): Promise<BalanceAdjustment> {
  const id = newId();
  await db.run(
    `INSERT INTO balance_adjustments (id, business_id, method, bank_id, amount, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, input.businessId, input.method, input.bankId, input.amount, input.note, nowIso()],
  );
  const row = await db.getFirst<BalanceAdjustmentRow>(`${ADJUSTMENT_SELECT} WHERE a.id = ?`, [id]);
  if (!row) throw new Error("Balance adjustment was not saved.");
  return toAdjustment(row);
}

export async function getBalanceAdjustments(db: SqlExecutor, businessId: string, limit: number): Promise<BalanceAdjustment[]> {
  const rows = await db.getAll<BalanceAdjustmentRow>(
    `${ADJUSTMENT_SELECT} WHERE a.business_id = ? ORDER BY a.created_at DESC, a.rowid DESC LIMIT ?`,
    [businessId, limit],
  );
  return rows.map(toAdjustment);
}

export async function getAdjustmentTotalsByAccount(db: SqlExecutor, businessId: string): Promise<AccountTotal[]> {
  const rows = await db.getAll<{ method: string; bank_id: string | null; total: number }>(
    "SELECT method, bank_id, SUM(amount) AS total FROM balance_adjustments WHERE business_id = ? GROUP BY method, bank_id",
    [businessId],
  );
  return rows.map((row) => ({ method: toPaymentMethod(row.method), bankId: row.bank_id, total: row.total }));
}
