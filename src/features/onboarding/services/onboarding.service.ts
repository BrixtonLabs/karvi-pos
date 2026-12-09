import { METADATA_KEYS, setMetadata } from "@/database/repositories/app-metadata.repository";
import { createBusiness, setActiveBusiness } from "@/database/repositories/business.repository";
import { seedBusinessCategories } from "@/database/repositories/category.repository";
import type { Database } from "@/database/types/database.types";
import type { Business, NewBusiness } from "@/domain/business";

import { onboardingSchema, parseTaxRate, type OnboardingFormInput, type OnboardingValues } from "../schemas/onboarding.schema";

export function toNewBusiness(values: OnboardingValues): NewBusiness {
  return {
    name: values.name,
    businessType: values.businessType,
    ownerName: values.ownerName,
    phone: values.phone,
    email: values.email,
    country: values.country,
    currency: values.currency,
    timezone: values.timezone,
    address: values.address,
    taxEnabled: values.taxEnabled,
    defaultTaxRate: parseTaxRate(values),
    stockTrackingEnabled: values.stockTrackingEnabled,
    lowStockAlertEnabled: values.lowStockAlertEnabled,
    onboardingCompleted: true,
  };
}

/**
 * Creates the first business in one transaction: the business record, its default
 * categories, the active-business pointer and the onboarding flag. If any step fails the
 * whole transaction rolls back, so onboarding is never marked complete with partial data.
 */
export async function completeOnboarding(db: Database, input: OnboardingFormInput): Promise<Business> {
  const values = onboardingSchema.parse(input);

  return db.transaction(async (tx) => {
    const business = await createBusiness(tx, toNewBusiness(values));
    await seedBusinessCategories(tx, business.id, business.businessType);
    await setActiveBusiness(tx, business.id);
    await setMetadata(tx, METADATA_KEYS.onboardingCompleted, "1");
    return business;
  });
}
