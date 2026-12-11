import {
  archiveUnit,
  countProductsUsingUnit,
  createCustomUnit,
  deleteUnit,
  findUnitByName,
  getAllUnits,
  getUnitById,
  getUnitProductCounts,
  restoreUnit,
  updateUnit,
} from "@/database/repositories/unit.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import type { Unit, UnitWithUsage } from "@/domain/unit";

import { unitFormSchema, type UnitFormInput } from "../schemas/unit.schema";

export class UnitNameTakenError extends Error {
  constructor(readonly existing: Unit) {
    super(
      existing.isActive
        ? `You already have a unit named "${existing.name}".`
        : `"${existing.name}" is archived. Restore it instead of creating a new one.`,
    );
    this.name = "UnitNameTakenError";
  }
}

export class UnitNotFoundError extends Error {
  constructor() {
    super("This unit no longer exists.");
    this.name = "UnitNotFoundError";
  }
}

export class BuiltInUnitError extends Error {
  constructor(readonly unit: Unit) {
    super(`"${unit.name}" is a built-in unit and can't be changed.`);
    this.name = "BuiltInUnitError";
  }
}

export class UnitInUseError extends Error {
  constructor(
    readonly unit: Unit,
    readonly productCount: number,
  ) {
    super(
      `"${unit.name}" is used by ${productCount} ${productCount === 1 ? "product" : "products"}, so it can't be deleted. Archive it instead.`,
    );
    this.name = "UnitInUseError";
  }
}

async function getCustomUnit(db: SqlExecutor, id: string): Promise<Unit> {
  const unit = await getUnitById(db, id);
  if (!unit) throw new UnitNotFoundError();
  if (unit.isDefault) throw new BuiltInUnitError(unit);
  return unit;
}

async function assertNameAvailable(db: SqlExecutor, name: string, excludeId?: string) {
  const existing = await findUnitByName(db, name, excludeId);
  if (existing) throw new UnitNameTakenError(existing);
}

export async function listUnits(db: SqlExecutor): Promise<UnitWithUsage[]> {
  const units = await getAllUnits(db, { includeArchived: true });
  const counts = await getUnitProductCounts(db);
  return units.map((unit) => ({ ...unit, productCount: counts.get(unit.id) ?? 0 }));
}

export async function createUnit(db: Database, input: UnitFormInput): Promise<Unit> {
  const values = unitFormSchema.parse(input);
  return db.transaction(async (tx) => {
    await assertNameAvailable(tx, values.name);
    return createCustomUnit(tx, values);
  });
}

export async function editUnit(db: Database, id: string, input: UnitFormInput): Promise<Unit> {
  const values = unitFormSchema.parse(input);
  return db.transaction(async (tx) => {
    await getCustomUnit(tx, id);
    await assertNameAvailable(tx, values.name, id);
    return updateUnit(tx, id, values);
  });
}

export async function setUnitArchived(db: Database, id: string, archived: boolean): Promise<Unit> {
  return db.transaction(async (tx) => {
    await getCustomUnit(tx, id);
    return archived ? archiveUnit(tx, id) : restoreUnit(tx, id);
  });
}

export async function removeUnit(db: Database, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const unit = await getCustomUnit(tx, id);
    const productCount = await countProductsUsingUnit(tx, id);
    if (productCount > 0) throw new UnitInUseError(unit, productCount);
    await deleteUnit(tx, id);
  });
}
