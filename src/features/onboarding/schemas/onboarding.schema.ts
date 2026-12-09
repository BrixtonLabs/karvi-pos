import { z } from "zod";

import { DEFAULT_COUNTRY, DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from "@/domain/business";
import {
  addressField,
  businessNameField,
  businessTypeField,
  personNameField,
  preferencesShape,
  validateTaxRate,
} from "@/features/business/schemas/business-fields";
import { optionalEmail, optionalPhone } from "@/lib/validation";

export { BUSINESS_NAME_MAX, BUSINESS_NAME_MIN, parseTaxRate } from "@/features/business/schemas/business-fields";

export const businessInfoSchema = z.object({
  name: businessNameField,
  businessType: businessTypeField,
  country: z.string().trim().length(2),
  currency: z.string().trim().length(3),
  ownerName: personNameField,
  phone: optionalPhone,
  email: optionalEmail,
  address: addressField,
});

const onboardingPreferencesShape = {
  ...preferencesShape,
  timezone: z.string().trim().min(1),
};

export const businessPreferencesSchema = z.object(onboardingPreferencesShape).superRefine(validateTaxRate);

export const onboardingSchema = z
  .object({ ...businessInfoSchema.shape, ...onboardingPreferencesShape })
  .superRefine(validateTaxRate);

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
