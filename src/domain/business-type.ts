export const BUSINESS_TYPES = [
  "grocery_general_store",
  "clothing_fashion",
  "electronics",
  "pharmacy",
  "restaurant_cafe",
  "beauty_salon",
  "hardware",
  "other",
] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  grocery_general_store: "Grocery / General Store",
  clothing_fashion: "Clothing & Fashion",
  electronics: "Electronics",
  pharmacy: "Pharmacy",
  restaurant_cafe: "Restaurant / Cafe",
  beauty_salon: "Beauty & Salon",
  hardware: "Hardware",
  other: "Other",
};

export function isBusinessType(value: string): value is BusinessType {
  return (BUSINESS_TYPES as readonly string[]).includes(value);
}
