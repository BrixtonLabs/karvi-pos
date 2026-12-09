import { useRouter } from "expo-router";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import { useFormContext, useWatch } from "react-hook-form";

import { AppText, Button } from "@/components/ui";

import { BusinessInfoForm } from "../components/business-info-form";
import { OnboardingScaffold } from "../components/onboarding-scaffold";
import { BUSINESS_INFO_FIELDS, businessInfoSchema, type OnboardingFormInput } from "../schemas/onboarding.schema";

export function BusinessInfoScreen() {
  const router = useRouter();
  const { control, trigger } = useFormContext<OnboardingFormInput>();
  const values = useWatch({ control });
  const canContinue = businessInfoSchema.safeParse(values).success;

  const handleContinue = async () => {
    const valid = await trigger(BUSINESS_INFO_FIELDS, { shouldFocus: true });
    if (valid) router.push("/onboarding/preferences");
  };

  return (
    <OnboardingScaffold
      step={1}
      totalSteps={2}
      title="Welcome to Karvi"
      subtitle="Let's set up your business in a few simple steps."
      footer={
        <>
          <Button label="Continue" icon={ArrowRight} size="lg" disabled={!canContinue} onPress={handleContinue} />
          {!canContinue && (
            <AppText variant="caption" tone="muted" style={{ textAlign: "center" }}>
              Add a business name and choose a business type to continue.
            </AppText>
          )}
        </>
      }
    >
      <BusinessInfoForm />
    </OnboardingScaffold>
  );
}
