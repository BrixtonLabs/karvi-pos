import { useCallback } from "react";

import { getDatabase } from "@/database/db";
import { useAppStore } from "@/stores/app-store";

import type { OnboardingFormInput } from "../schemas/onboarding.schema";
import { completeOnboarding } from "../services/onboarding.service";

export const ONBOARDING_SAVE_ERROR = "We couldn't save your business. Your details are still here — please try again.";

/**
 * Saves the onboarding form. On success the app store gets the new business, which flips
 * the root navigator's guards from onboarding to the main tabs (no manual navigation).
 */
export function useOnboarding() {
  const setActiveBusiness = useAppStore((state) => state.setActiveBusiness);

  const completeSetup = useCallback(
    async (values: OnboardingFormInput) => {
      const db = await getDatabase();
      const business = await completeOnboarding(db, values);
      setActiveBusiness(business);
      return business;
    },
    [setActiveBusiness],
  );

  return { completeSetup };
}
