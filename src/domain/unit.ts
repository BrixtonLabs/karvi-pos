export const UNIT_TYPES = ["count", "weight", "volume", "length", "packaging"] as const;

export type UnitType = (typeof UNIT_TYPES)[number];

export type Unit = {
  id: string;
  name: string;
  symbol: string;
  unitType: UnitType;
  /** True for the built-in units seeded on first launch. */
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NewUnit = {
  name: string;
  symbol: string;
  unitType: UnitType;
};

export type UnitUpdate = Partial<Pick<Unit, "name" | "symbol" | "unitType" | "isActive">>;
