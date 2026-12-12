export const UNIT_TYPES = ["count", "weight", "volume", "length", "packaging"] as const;

export type UnitType = (typeof UNIT_TYPES)[number];

export type Unit = {
  id: string;
  name: string;
  symbol: string;
  unitType: UnitType;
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

export type UnitWithUsage = Unit & { productCount: number };

export const UNIT_NAME_MAX = 30;
export const UNIT_SYMBOL_MAX = 10;

export const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  count: "Count",
  weight: "Weight",
  volume: "Volume",
  length: "Length",
  packaging: "Packaging",
};
