import { z } from "zod";

import { DEFAULT_COUNTRY, DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from "@/domain/business";
import { BUSINESS_TYPES } from "@/domain/business-type";

export const BUSINESS_NAME_MIN = 2;
export const BUSINESS_NAME_MAX = 100;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s-]+$/;

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`);

/** Step 1: business information. */
export const businessInfoSchema = z.object({
  name: z
    .string()
    .trim()
    .min(BUSINESS_NAME_MIN, `Business name must be at least ${BUSINESS_NAME_MIN} characters`)
    .max(BUSINESS_NAME_MAX, `Business name must be ${BUSINESS_NAME_MAX} characters or fewer`),
  businessType: z.enum(BUSINESS_TYPES, { error: "Choose your business type" }),
  country: z.string().trim().length(2),
  currency: z.string().trim().length(3),
  ownerName: optionalText(100, "Owner name"),
  phone: z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      const digits = value.replace(/\D/g, "").length;
      return PHONE_PATTERN.test(value) && digits >= 7 && digits <= 15;
    }, "Enter a valid phone number"),
  email: z
    .string()
    .trim()
    .max(254, "Email is too long")
    .refine((value) => value === "" || EMAIL_PATTERN.test(value), "Enter a valid email address"),
  address: optionalText(250, "Address"),
});

const preferencesShape = {
  stockTrackingEnabled: z.boolean(),
  lowStockAlertEnabled: z.boolean(),
  taxEnabled: z.boolean(),
  /** Kept as text because it is edited in a TextInput; converted to a number on save. */
  defaultTaxRate: z.string().trim(),
  timezone: z.string().trim().min(1),
};

type TaxFields = { taxEnabled: boolean; defaultTaxRate: string };

function validateTaxRate(values: TaxFields, ctx: z.RefinementCtx) {
  if (!values.taxEnabled || values.defaultTaxRate === "") return;
  const rate = Number(values.defaultTaxRate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    ctx.addIssue({ code: "custom", path: ["defaultTaxRate"], message: "Enter a percentage between 0 and 100" });
  }
}

/** Step 2: business preferences. */
export const businessPreferencesSchema = z.object(preferencesShape).superRefine(validateTaxRate);

/** Everything collected by onboarding. */
export const onboardingSchema = z.object({ ...businessInfoSchema.shape, ...preferencesShape }).superRefine(validateTaxRate);

export type OnboardingFormInput = z.input<typeof onboardingSchema>;
export type OnboardingValues = z.output<typeof onboardingSchema>;

export const BUSINESS_INFO_FIELDS = Object.keys(businessInfoSchema.shape) as (keyof z.input<typeof businessInfoSchema>)[];

export const ONBOARDING_DEFAULT_VALUES: Partial<OnboardingFormInput> = {
  name: "",
  businessType: undefined,
  country: DEFAULT_COUNTRY,
  currency: DEFAULT_CURRENCY,
  ownerName: "",
  phone: "",
  email: "",
  address: "",
  stockTrackingEnabled: true,
  lowStockAlertEnabled: true,
  taxEnabled: false,
  defaultTaxRate: "",
  timezone: DEFAULT_TIMEZONE,
};

/** Parses the tax-rate text into the value stored on the business. */
export function parseTaxRate(values: Pick<OnboardingValues, "taxEnabled" | "defaultTaxRate">): number | null {
  if (!values.taxEnabled || values.defaultTaxRate === "") return null;
  return Number(values.defaultTaxRate);
}
