import {
  Coffee,
  Hammer,
  Pill,
  Scissors,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Store,
  type LucideIcon,
} from "lucide-react-native";

import { BUSINESS_TYPE_LABELS, BUSINESS_TYPES, type BusinessType } from "@/domain/business-type";

export type BusinessTypeOption = {
  value: BusinessType;
  label: string;
  icon: LucideIcon;
};

const ICONS: Record<BusinessType, LucideIcon> = {
  grocery: ShoppingBasket,
  clothing: Shirt,
  electronics: Smartphone,
  pharmacy: Pill,
  restaurant: Coffee,
  beauty: Scissors,
  hardware: Hammer,
  other: Store,
};

export const BUSINESS_TYPE_OPTIONS: readonly BusinessTypeOption[] = BUSINESS_TYPES.map((value) => ({
  value,
  label: BUSINESS_TYPE_LABELS[value],
  icon: ICONS[value],
}));

export function businessTypeIcon(type: BusinessType): LucideIcon {
  return ICONS[type];
}
