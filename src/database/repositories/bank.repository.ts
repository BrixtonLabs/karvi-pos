import type { Bank, NewBank } from "@/domain/payment";

import type { BankRow, SqlExecutor } from "../types/database.types";
import { fromSqlBoolean, newId, nowIso, toSqlBoolean } from "../utils";

function toBank(row: BankRow): Bank {
  return {
    id: row.id,
    businessId: row.business_id,
    name: row.name,
    accountNumber: row.account_number,
    isActive: fromSqlBoolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getBankById(db: SqlExecutor, businessId: string, id: string): Promise<Bank | null> {
  const row = await db.getFirst<BankRow>("SELECT * FROM banks WHERE id = ? AND business_id = ?", [id, businessId]);
  return row ? toBank(row) : null;
}

export async function getBanksByBusiness(db: SqlExecutor, businessId: string): Promise<Bank[]> {
  const rows = await db.getAll<BankRow>("SELECT * FROM banks WHERE business_id = ? ORDER BY name COLLATE NOCASE ASC, created_at ASC", [businessId]);
  return rows.map(toBank);
}

export async function findBankAccount(db: SqlExecutor, businessId: string, name: string, accountNumber: string | null): Promise<Bank | null> {
  const row = await db.getFirst<BankRow>(
    "SELECT * FROM banks WHERE business_id = ? AND name = ? COLLATE NOCASE AND COALESCE(account_number, '') = ?",
    [businessId, name.trim(), accountNumber ?? ""],
  );
  return row ? toBank(row) : null;
}

export async function createBank(db: SqlExecutor, input: NewBank): Promise<Bank> {
  const id = newId();
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO banks (id, business_id, name, account_number, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`,
    [id, input.businessId, input.name.trim(), input.accountNumber, timestamp, timestamp],
  );
  const created = await getBankById(db, input.businessId, id);
  if (!created) throw new Error("Bank was not saved.");
  return created;
}

export async function updateBank(
  db: SqlExecutor,
  businessId: string,
  id: string,
  changes: { name: string; accountNumber: string | null },
): Promise<Bank | null> {
  await db.run("UPDATE banks SET name = ?, account_number = ?, updated_at = ? WHERE id = ? AND business_id = ?", [
    changes.name.trim(),
    changes.accountNumber,
    nowIso(),
    id,
    businessId,
  ]);
  return getBankById(db, businessId, id);
}

export async function setBankActive(db: SqlExecutor, businessId: string, id: string, active: boolean): Promise<Bank | null> {
  await db.run("UPDATE banks SET is_active = ?, updated_at = ? WHERE id = ? AND business_id = ?", [toSqlBoolean(active), nowIso(), id, businessId]);
  return getBankById(db, businessId, id);
}
