import { z } from "zod";

import { UNIT_NAME_MAX, UNIT_SYMBOL_MAX, UNIT_TYPES, type Unit } from "@/domain/unit";

export const unitFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a unit name").max(UNIT_NAME_MAX, `Name must be ${UNIT_NAME_MAX} characters or fewer`),
  symbol: z.string().trim().min(1, "Enter a symbol").max(UNIT_SYMBOL_MAX, `Symbol must be ${UNIT_SYMBOL_MAX} characters or fewer`),
  unitType: z.enum(UNIT_TYPES, { error: "Choose a unit type" }),
});

export type UnitFormInput = z.input<typeof unitFormSchema>;
export type UnitFormValues = z.output<typeof unitFormSchema>;

export const NEW_UNIT_DEFAULTS: UnitFormInput = {
  name: "",
  symbol: "",
  unitType: "packaging",
};

export function toUnitFormInput(unit: Unit): UnitFormInput {
  return { name: unit.name, symbol: unit.symbol, unitType: unit.unitType };
}
