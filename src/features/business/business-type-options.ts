import type { LucideIcon } from "lucide-react-native";
import Coffee from "lucide-react-native/icons/coffee";
import Hammer from "lucide-react-native/icons/hammer";
import Pill from "lucide-react-native/icons/pill";
import Scissors from "lucide-react-native/icons/scissors";
import Shirt from "lucide-react-native/icons/shirt";
import ShoppingBasket from "lucide-react-native/icons/shopping-basket";
import Smartphone from "lucide-react-native/icons/smartphone";
import Store from "lucide-react-native/icons/store";

import { BUSINESS_TYPE_LABELS, BUSINESS_TYPES, type BusinessType } from "@/domain/business-type";

export type BusinessTypeOption = {
  value: BusinessType;
  label: string;
  icon: LucideIcon;
};

const ICONS: Record<BusinessType, LucideIcon> = {
  grocery_general_store: ShoppingBasket,
  clothing_fashion: Shirt,
  electronics: Smartphone,
  pharmacy: Pill,
  restaurant_cafe: Coffee,
  beauty_salon: Scissors,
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
