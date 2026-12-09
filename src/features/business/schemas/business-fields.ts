import { z } from "zod";

import { BUSINESS_TYPES } from "@/domain/business-type";
import { optionalText } from "@/lib/validation";

export const BUSINESS_NAME_MIN = 2;
export const BUSINESS_NAME_MAX = 100;
export const ADDRESS_MAX = 250;
export const PERSON_NAME_MAX = 100;

export const businessNameField = z
  .string()
  .trim()
  .min(BUSINESS_NAME_MIN, `Business name must be at least ${BUSINESS_NAME_MIN} characters`)
  .max(BUSINESS_NAME_MAX, `Business name must be ${BUSINESS_NAME_MAX} characters or fewer`);

export const businessTypeField = z.enum(BUSINESS_TYPES, { error: "Choose your business type" });

export const addressField = optionalText(ADDRESS_MAX, "Address");

export const personNameField = optionalText(PERSON_NAME_MAX, "Name");

export const preferencesShape = {
  stockTrackingEnabled: z.boolean(),
  lowStockAlertEnabled: z.boolean(),
  taxEnabled: z.boolean(),
  defaultTaxRate: z.string().trim(),
};

type TaxFields = { taxEnabled: boolean; defaultTaxRate: string };

export function validateTaxRate(values: TaxFields, ctx: z.RefinementCtx) {
  if (!values.taxEnabled || values.defaultTaxRate === "") return;
  const rate = Number(values.defaultTaxRate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    ctx.addIssue({ code: "custom", path: ["defaultTaxRate"], message: "Enter a percentage between 0 and 100" });
  }
}

export function parseTaxRate(values: TaxFields): number | null {
  if (!values.taxEnabled || values.defaultTaxRate === "") return null;
  return Number(values.defaultTaxRate);
}

export function formatTaxRate(rate: number | null): string {
  return rate === null ? "" : String(rate);
}
