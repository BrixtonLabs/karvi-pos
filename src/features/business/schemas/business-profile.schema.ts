import { z } from "zod";

import type { Business, BusinessUpdate } from "@/domain/business";
import { optionalEmail, optionalPhone } from "@/lib/validation";

import {
  addressField,
  businessNameField,
  businessTypeField,
  formatTaxRate,
  parseTaxRate,
  preferencesShape,
  validateTaxRate,
} from "./business-fields";

export const businessProfileSchema = z
  .object({
    name: businessNameField,
    businessType: businessTypeField,
    phone: optionalPhone,
    email: optionalEmail,
    address: addressField,
    ...preferencesShape,
  })
  .superRefine(validateTaxRate);

export type BusinessProfileInput = z.input<typeof businessProfileSchema>;
export type BusinessProfileValues = z.output<typeof businessProfileSchema>;

export function toBusinessProfileInput(business: Business): BusinessProfileInput {
  return {
    name: business.name,
    businessType: business.businessType,
    phone: business.phone ?? "",
    email: business.email ?? "",
    address: business.address ?? "",
    stockTrackingEnabled: business.stockTrackingEnabled,
    lowStockAlertEnabled: business.lowStockAlertEnabled,
    taxEnabled: business.taxEnabled,
    defaultTaxRate: formatTaxRate(business.defaultTaxRate),
  };
}

export function toBusinessUpdate(values: BusinessProfileValues): BusinessUpdate {
  return {
    name: values.name,
    businessType: values.businessType,
    phone: values.phone,
    email: values.email,
    address: values.address,
    stockTrackingEnabled: values.stockTrackingEnabled,
    lowStockAlertEnabled: values.lowStockAlertEnabled,
    taxEnabled: values.taxEnabled,
    defaultTaxRate: parseTaxRate(values),
  };
}
