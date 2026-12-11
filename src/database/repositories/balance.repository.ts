import { accountBankId, accountWallet, type AccountTotal, type BalanceAccount, type BalanceAdjustment, type NewBalanceAdjustment } from "@/domain/payment";

import type { BalanceAdjustmentRow, SqlExecutor } from "../types/database.types";
import { newId, nowIso } from "../utils";
import { toPaymentMethod, toWallet } from "./sale.repository";

const ADJUSTMENT_SELECT = "SELECT a.*, b.name AS bank_name FROM balance_adjustments a LEFT JOIN banks b ON b.id = a.bank_id";

function toAdjustment(row: BalanceAdjustmentRow): BalanceAdjustment {
  return {
    id: row.id,
    businessId: row.business_id,
    kind: row.kind === "opening" ? "opening" : "adjustment",
    method: toPaymentMethod(row.method),
    wallet: toWallet(row.wallet),
    bankId: row.bank_id,
    bankName: row.bank_name,
    amount: row.amount,
    note: row.note,
    createdAt: row.created_at,
  };
}

async function getAdjustmentById(db: SqlExecutor, id: string): Promise<BalanceAdjustment> {
  const row = await db.getFirst<BalanceAdjustmentRow>(`${ADJUSTMENT_SELECT} WHERE a.id = ?`, [id]);
  if (!row) throw new Error("Balance adjustment was not saved.");
  return toAdjustment(row);
}

export async function createBalanceAdjustment(db: SqlExecutor, input: NewBalanceAdjustment): Promise<BalanceAdjustment> {
  const id = newId();
  await db.run(
    `INSERT INTO balance_adjustments (id, business_id, kind, method, wallet, bank_id, amount, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.businessId, input.kind, input.account.method, accountWallet(input.account), accountBankId(input.account), input.amount, input.note, nowIso()],
  );
  return getAdjustmentById(db, id);
}

export async function deleteOpeningBalance(db: SqlExecutor, businessId: string, account: BalanceAccount): Promise<void> {
  await db.run(
    `DELETE FROM balance_adjustments
     WHERE business_id = ? AND kind = 'opening' AND method = ? AND COALESCE(wallet, '') = ? AND COALESCE(bank_id, '') = ?`,
    [businessId, account.method, accountWallet(account) ?? "", accountBankId(account) ?? ""],
  );
}

export async function getBalanceAdjustments(db: SqlExecutor, businessId: string, limit: number): Promise<BalanceAdjustment[]> {
  const rows = await db.getAll<BalanceAdjustmentRow>(
    `${ADJUSTMENT_SELECT} WHERE a.business_id = ? ORDER BY a.created_at DESC, a.rowid DESC LIMIT ?`,
    [businessId, limit],
  );
  return rows.map(toAdjustment);
}

export async function getAdjustmentTotalsByAccount(db: SqlExecutor, businessId: string, kind?: "opening"): Promise<AccountTotal[]> {
  const rows = await db.getAll<{ method: string; wallet: string | null; bank_id: string | null; total: number }>(
    `SELECT method, wallet, bank_id, SUM(amount) AS total FROM balance_adjustments
     WHERE business_id = ?${kind ? " AND kind = ?" : ""} GROUP BY method, wallet, bank_id`,
    kind ? [businessId, kind] : [businessId],
  );
  return rows.map((row) => ({ method: toPaymentMethod(row.method), wallet: toWallet(row.wallet), bankId: row.bank_id, total: row.total }));
}
