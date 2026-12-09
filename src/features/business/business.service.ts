import { isOnboardingCompleted } from "@/database/repositories/app-metadata.repository";
import { getActiveBusiness, getAllBusinesses, setActiveBusiness } from "@/database/repositories/business.repository";
import type { Database } from "@/database/types/database.types";
import type { Business } from "@/domain/business";

/**
 * Resolves the business the app should open with, or null when onboarding is still needed.
 *
 * If onboarding finished but the active-business pointer is missing or stale (for example
 * that business was removed), it falls back to the oldest business and repairs the pointer.
 */
export async function loadActiveBusiness(db: Database): Promise<Business | null> {
  if (!(await isOnboardingCompleted(db))) return null;

  const active = await getActiveBusiness(db);
  if (active) return active;

  const [first] = await getAllBusinesses(db);
  if (!first) return null;

  await setActiveBusiness(db, first.id);
  return first;
}
