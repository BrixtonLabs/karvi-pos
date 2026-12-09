import { zodResolver } from "@hookform/resolvers/zod";
import type { PropsWithChildren } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { ONBOARDING_DEFAULT_VALUES, onboardingSchema, type OnboardingFormInput, type OnboardingValues } from "./schemas/onboarding.schema";

export function OnboardingFormProvider({ children }: PropsWithChildren) {
  const methods = useForm<OnboardingFormInput, unknown, OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: ONBOARDING_DEFAULT_VALUES,
    mode: "onTouched",
  });

  return <FormProvider {...methods}>{children}</FormProvider>;
}
