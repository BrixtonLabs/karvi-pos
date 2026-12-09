import { zodResolver } from "@hookform/resolvers/zod";
import type { PropsWithChildren } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { ONBOARDING_DEFAULT_VALUES, onboardingSchema, type OnboardingFormInput, type OnboardingValues } from "./schemas/onboarding.schema";

/**
 * One form instance shared by both onboarding steps. It lives in the onboarding layout,
 * so values survive moving back and forth between steps (and a failed save).
 */
export function OnboardingFormProvider({ children }: PropsWithChildren) {
  const methods = useForm<OnboardingFormInput, unknown, OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: ONBOARDING_DEFAULT_VALUES,
    mode: "onTouched",
  });

  return <FormProvider {...methods}>{children}</FormProvider>;
}
