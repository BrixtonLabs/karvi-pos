import { METADATA_KEYS, setMetadata } from "@/database/repositories/app-metadata.repository";
import { createBusiness, setActiveBusiness } from "@/database/repositories/business.repository";
import { seedBusinessCategories } from "@/database/repositories/category.repository";
import { createOwner } from "@/database/repositories/owner.repository";
import type { Database } from "@/database/types/database.types";
import type { Business, NewBusiness } from "@/domain/business";
import type { NewOwner, Owner } from "@/domain/owner";

import { onboardingSchema, parseTaxRate, type OnboardingFormInput, type OnboardingValues } from "../schemas/onboarding.schema";

export type OnboardingResult = {
  owner: Owner;
  business: Business;
};

export function toNewOwner(values: OnboardingValues): NewOwner {
  return { name: values.ownerName, phone: values.phone, email: values.email };
}

export function toNewBusiness(values: OnboardingValues, ownerId: string): NewBusiness {
  return {
    name: values.name,
    businessType: values.businessType,
    ownerId,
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

export async function completeOnboarding(db: Database, input: OnboardingFormInput): Promise<OnboardingResult> {
  const values = onboardingSchema.parse(input);

  return db.transaction(async (tx) => {
    const owner = await createOwner(tx, toNewOwner(values));
    const business = await createBusiness(tx, toNewBusiness(values, owner.id));
    await seedBusinessCategories(tx, business.id, business.businessType);
    await setActiveBusiness(tx, business.id);
    await setMetadata(tx, METADATA_KEYS.onboardingCompleted, "1");
    return { owner, business };
  });
}
