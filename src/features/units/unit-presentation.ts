import type { LucideIcon } from "lucide-react-native";
import Droplet from "lucide-react-native/icons/droplet";
import Hash from "lucide-react-native/icons/hash";
import Package from "lucide-react-native/icons/package";
import Ruler from "lucide-react-native/icons/ruler";
import Weight from "lucide-react-native/icons/weight";

import type { Unit, UnitType } from "@/domain/unit";

export const UNIT_TYPE_ICONS: Record<UnitType, LucideIcon> = {
  count: Hash,
  weight: Weight,
  volume: Droplet,
  length: Ruler,
  packaging: Package,
};

export function unitTitle(unit: Pick<Unit, "name" | "symbol">): string {
  return unit.symbol.toLowerCase() === unit.name.toLowerCase() ? unit.name : `${unit.name} (${unit.symbol})`;
}

export function unitUsageLabel(productCount: number): string {
  if (productCount === 0) return "Not used yet";
  return `Used by ${productCount} ${productCount === 1 ? "product" : "products"}`;
}
