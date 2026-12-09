import { Stack } from "expo-router";

import { OnboardingFormProvider } from "@/features/onboarding/onboarding-form-provider";
import { useThemeColors } from "@/hooks/use-theme-colors";

export default function OnboardingLayout() {
  const colors = useThemeColors();

  return (
    <OnboardingFormProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </OnboardingFormProvider>
  );
}
