import type { UnitType } from "@/domain/unit";

import type { SqlExecutor } from "../types/database.types";
import { nowIso } from "../utils";

type DefaultUnit = { id: string; name: string; symbol: string; unitType: UnitType };

/** Deterministic ids keep the seed idempotent and let future data reference built-in units safely. */
export const DEFAULT_UNITS: readonly DefaultUnit[] = [
  { id: "unit_piece", name: "Piece", symbol: "pcs", unitType: "count" },
  { id: "unit_dozen", name: "Dozen", symbol: "doz", unitType: "count" },
  { id: "unit_set", name: "Set", symbol: "set", unitType: "count" },

  { id: "unit_kilogram", name: "Kilogram", symbol: "kg", unitType: "weight" },
  { id: "unit_gram", name: "Gram", symbol: "g", unitType: "weight" },
  { id: "unit_milligram", name: "Milligram", symbol: "mg", unitType: "weight" },

  { id: "unit_litre", name: "Litre", symbol: "L", unitType: "volume" },
  { id: "unit_millilitre", name: "Millilitre", symbol: "ml", unitType: "volume" },

  { id: "unit_metre", name: "Metre", symbol: "m", unitType: "length" },
  { id: "unit_centimetre", name: "Centimetre", symbol: "cm", unitType: "length" },

  { id: "unit_box", name: "Box", symbol: "box", unitType: "packaging" },
  { id: "unit_pack", name: "Pack", symbol: "pack", unitType: "packaging" },
  { id: "unit_carton", name: "Carton", symbol: "carton", unitType: "packaging" },
  { id: "unit_bottle", name: "Bottle", symbol: "bottle", unitType: "packaging" },
  { id: "unit_packet", name: "Packet", symbol: "packet", unitType: "packaging" },
];

/**
 * Inserts the built-in units. `INSERT OR IGNORE` means an existing row (including one the
 * user renamed or archived) is never duplicated or overwritten.
 */
export async function seedDefaultUnits(tx: SqlExecutor): Promise<void> {
  const timestamp = nowIso();
  for (const unit of DEFAULT_UNITS) {
    await tx.run(
      `INSERT OR IGNORE INTO units (id, name, symbol, unit_type, is_default, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, 1, ?, ?)`,
      [unit.id, unit.name, unit.symbol, unit.unitType, timestamp, timestamp],
    );
  }
}
