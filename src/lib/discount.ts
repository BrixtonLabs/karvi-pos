import { formatMoney, MAX_MINOR_AMOUNT, parseMoney, toMoneyInput } from "./money";

export const DISCOUNT_TYPES = ["amount", "percent"] as const;

export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export type Discount = {
  type: DiscountType;
  value: number;
};

export const PERCENT_SCALE = 100;
export const MAX_PERCENT_VALUE = 100 * PERCENT_SCALE;

export function isDiscountType(value: unknown): value is DiscountType {
  return (DISCOUNT_TYPES as readonly unknown[]).includes(value);
}

export function isValidDiscount(discount: Discount): boolean {
  if (!isDiscountType(discount.type) || !Number.isSafeInteger(discount.value) || discount.value <= 0) return false;
  return discount.type === "percent" ? discount.value <= MAX_PERCENT_VALUE : discount.value <= MAX_MINOR_AMOUNT;
}

export function discountAmount(base: number, discount: Discount | null | undefined): number | null {
  if (!discount) return 0;
  if (!Number.isSafeInteger(base) || base < 0 || !isValidDiscount(discount)) return null;
  if (discount.type === "amount") return discount.value <= base ? discount.value : null;

  const scale = BigInt(MAX_PERCENT_VALUE);
  return Number((BigInt(base) * BigInt(discount.value) + scale / BigInt(2)) / scale);
}

export function parsePercent(input: string): number | null {
  const match = /^(\d{0,3})(?:\.(\d{0,2}))?$/.exec(input.trim());
  if (!match) return null;
  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  if (whole === "" && fraction === "") return null;
  const value = Number(whole || "0") * PERCENT_SCALE + Number(fraction.padEnd(2, "0") || "0");
  return value <= MAX_PERCENT_VALUE ? value : null;
}

export function toPercentInput(value: number): string {
  const whole = Math.floor(value / PERCENT_SCALE);
  const fraction = String(value % PERCENT_SCALE).padStart(2, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : String(whole);
}

export function parseDiscount(type: DiscountType, input: string, currency: string): Discount | null {
  const value = type === "percent" ? parsePercent(input) : parseMoney(input, currency);
  if (value === null) return null;
  const discount = { type, value };
  return isValidDiscount(discount) ? discount : null;
}

export function toDiscountInput(discount: Discount, currency: string): string {
  return discount.type === "percent" ? toPercentInput(discount.value) : toMoneyInput(discount.value, currency);
}

export function discountLabel(discount: Discount, currency: string): string {
  return discount.type === "percent" ? `${toPercentInput(discount.value)}%` : formatMoney(discount.value, currency);
}
