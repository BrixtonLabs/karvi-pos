import { UNIT_TYPES, type NewUnit, type Unit, type UnitType, type UnitUpdate } from "@/domain/unit";

import type { SqlExecutor, SqlValue, UnitRow } from "../types/database.types";
import { fromSqlBoolean, newId, nowIso, toSqlBoolean } from "../utils";

function toUnit(row: UnitRow): Unit {
  const unitType = (UNIT_TYPES as readonly string[]).includes(row.unit_type) ? (row.unit_type as UnitType) : "count";
  return {
    id: row.id,
    name: row.name,
    symbol: row.symbol,
    unitType,
    isDefault: fromSqlBoolean(row.is_default),
    isActive: fromSqlBoolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getUnitById(db: SqlExecutor, id: string): Promise<Unit | null> {
  const row = await db.getFirst<UnitRow>("SELECT * FROM units WHERE id = ?", [id]);
  return row ? toUnit(row) : null;
}

export async function getAllUnits(db: SqlExecutor, options: { includeArchived?: boolean } = {}): Promise<Unit[]> {
  const rows = await db.getAll<UnitRow>(
    `SELECT * FROM units ${options.includeArchived ? "" : "WHERE is_active = 1"} ORDER BY unit_type ASC, rowid ASC`,
  );
  return rows.map(toUnit);
}

export async function getUnitsByType(db: SqlExecutor, unitType: UnitType): Promise<Unit[]> {
  const rows = await db.getAll<UnitRow>("SELECT * FROM units WHERE unit_type = ? AND is_active = 1 ORDER BY rowid ASC", [unitType]);
  return rows.map(toUnit);
}

export async function createCustomUnit(db: SqlExecutor, input: NewUnit): Promise<Unit> {
  const id = newId();
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO units (id, name, symbol, unit_type, is_default, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, 1, ?, ?)`,
    [id, input.name.trim(), input.symbol.trim(), input.unitType, timestamp, timestamp],
  );
  const created = await getUnitById(db, id);
  if (!created) throw new Error("Unit was not saved.");
  return created;
}

export async function updateUnit(db: SqlExecutor, id: string, changes: UnitUpdate): Promise<Unit> {
  const assignments: string[] = [];
  const params: SqlValue[] = [];

  if (changes.name !== undefined) {
    assignments.push("name = ?");
    params.push(changes.name.trim());
  }
  if (changes.symbol !== undefined) {
    assignments.push("symbol = ?");
    params.push(changes.symbol.trim());
  }
  if (changes.unitType !== undefined) {
    assignments.push("unit_type = ?");
    params.push(changes.unitType);
  }
  if (changes.isActive !== undefined) {
    assignments.push("is_active = ?");
    params.push(toSqlBoolean(changes.isActive));
  }

  assignments.push("updated_at = ?");
  params.push(nowIso(), id);

  const result = await db.run(`UPDATE units SET ${assignments.join(", ")} WHERE id = ?`, params);
  if (result.changes === 0) throw new Error(`Unit ${id} not found.`);

  const updated = await getUnitById(db, id);
  if (!updated) throw new Error(`Unit ${id} not found.`);
  return updated;
}

export async function archiveUnit(db: SqlExecutor, id: string): Promise<Unit> {
  return updateUnit(db, id, { isActive: false });
}

export async function restoreUnit(db: SqlExecutor, id: string): Promise<Unit> {
  return updateUnit(db, id, { isActive: true });
}

export async function deleteUnit(db: SqlExecutor, id: string): Promise<void> {
  await db.run("DELETE FROM units WHERE id = ?", [id]);
}

export async function findUnitByName(db: SqlExecutor, name: string, excludeId?: string): Promise<Unit | null> {
  const row = await db.getFirst<UnitRow>(
    `SELECT * FROM units WHERE name = ? COLLATE NOCASE ${excludeId ? "AND id != ?" : ""} LIMIT 1`,
    excludeId ? [name.trim(), excludeId] : [name.trim()],
  );
  return row ? toUnit(row) : null;
}

export async function countProductsUsingUnit(db: SqlExecutor, id: string): Promise<number> {
  const row = await db.getFirst<{ total: number }>("SELECT COUNT(*) AS total FROM products WHERE unit_id = ?", [id]);
  return row?.total ?? 0;
}

export async function getUnitProductCounts(db: SqlExecutor): Promise<Map<string, number>> {
  const rows = await db.getAll<{ unit_id: string; total: number }>(
    "SELECT unit_id, COUNT(*) AS total FROM products WHERE unit_id IS NOT NULL GROUP BY unit_id",
  );
  return new Map(rows.map((row) => [row.unit_id, row.total]));
}
