import { useCallback } from "react";

import { getDatabase } from "@/database/db";
import { useAppStore } from "@/stores/app-store";

import type { OnboardingFormInput } from "../schemas/onboarding.schema";
import { completeOnboarding } from "../services/onboarding.service";

export const ONBOARDING_SAVE_ERROR = "We couldn't save your business. Your details are still here — please try again.";

export function useOnboarding() {
  const setSession = useAppStore((state) => state.setSession);

  const completeSetup = useCallback(
    async (values: OnboardingFormInput) => {
      const db = await getDatabase();
      const result = await completeOnboarding(db, values);
      setSession(result);
      return result.business;
    },
    [setSession],
  );

  return { completeSetup };
}
