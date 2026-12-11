import { MAX_PERCENT_VALUE, PERCENT_SCALE, toPercentInput } from "./discount";

type TaxSettings = {
  taxEnabled: boolean;
  defaultTaxRate: number | null;
};

export function taxRateOf(business: TaxSettings | null | undefined): number {
  if (!business?.taxEnabled || business.defaultTaxRate === null) return 0;
  const rate = Math.round(business.defaultTaxRate * PERCENT_SCALE);
  return Number.isSafeInteger(rate) && rate > 0 && rate <= MAX_PERCENT_VALUE ? rate : 0;
}

export function taxAmount(base: number, rate: number): number | null {
  if (!Number.isSafeInteger(base) || base < 0) return null;
  if (!Number.isSafeInteger(rate) || rate < 0 || rate > MAX_PERCENT_VALUE) return null;
  const scale = BigInt(MAX_PERCENT_VALUE);
  return Number((BigInt(base) * BigInt(rate) + scale / BigInt(2)) / scale);
}

export function taxRateLabel(rate: number): string {
  return `${toPercentInput(rate)}%`;
}
