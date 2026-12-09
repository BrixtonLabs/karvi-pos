export const BUSINESS_TYPES = [
  "grocery",
  "clothing",
  "electronics",
  "pharmacy",
  "restaurant",
  "beauty",
  "hardware",
  "other",
] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  grocery: "Grocery / General Store",
  clothing: "Clothing & Fashion",
  electronics: "Electronics",
  pharmacy: "Pharmacy",
  restaurant: "Restaurant / Cafe",
  beauty: "Beauty & Salon",
  hardware: "Hardware",
  other: "Other",
};

export function isBusinessType(value: string): value is BusinessType {
  return (BUSINESS_TYPES as readonly string[]).includes(value);
}
