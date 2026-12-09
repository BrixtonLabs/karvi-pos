import { useRouter } from "expo-router";
import { ChevronLeft, CircleAlert, Rocket } from "lucide-react-native";
import { useFormContext } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { AppText, Button, IconButton } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

import { BusinessPreferencesForm } from "../components/business-preferences-form";
import { OnboardingScaffold } from "../components/onboarding-scaffold";
import { ONBOARDING_SAVE_ERROR, useOnboarding } from "../hooks/use-onboarding";
import { BUSINESS_INFO_FIELDS, type OnboardingFormInput, type OnboardingValues } from "../schemas/onboarding.schema";

export function BusinessPreferencesScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { completeSetup } = useOnboarding();
  const {
    handleSubmit,
    setError,
    clearErrors,
    formState: { isSubmitting, errors },
  } = useFormContext<OnboardingFormInput, unknown, OnboardingValues>();

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/onboarding/index"));

  const submit = handleSubmit(
    async (values) => {
      clearErrors("root");
      try {
        // On success the root navigator's guard switches to the main tabs automatically.
        await completeSetup(values);
      } catch (error) {
        console.error("[onboarding] Failed to save business", error);
        setError("root.save", { message: ONBOARDING_SAVE_ERROR });
      }
    },
    (invalid) => {
      // A step-one field became invalid (shouldn't normally happen): send the user back to fix it.
      if (BUSINESS_INFO_FIELDS.some((field) => field in invalid)) goBack();
    },
  );

  const saveError = errors.root?.save?.message;

  return (
    <OnboardingScaffold
      step={2}
      totalSteps={2}
      title="Customize your business"
      subtitle="Set up a few preferences. You can change them later."
      topAction={<IconButton icon={ChevronLeft} label="Go back" onPress={goBack} />}
      footer={
        <>
          {saveError && (
            <View
              accessibilityRole="alert"
              style={[styles.error, { backgroundColor: withAlpha(colors.danger, 0.1), borderColor: withAlpha(colors.danger, 0.3) }]}
            >
              <CircleAlert size={18} color={colors.danger} />
              <AppText variant="caption" style={[styles.errorText, { color: colors.danger }]}>
                {saveError}
              </AppText>
            </View>
          )}
          <View style={styles.actions}>
            <Button label="Back" variant="soft" size="lg" disabled={isSubmitting} onPress={goBack} style={styles.back} />
            <Button
              label={isSubmitting ? "Setting up…" : "Complete setup"}
              icon={Rocket}
              size="lg"
              loading={isSubmitting}
              onPress={submit}
              style={styles.complete}
            />
          </View>
        </>
      }
    >
      <BusinessPreferencesForm />
    </OnboardingScaffold>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  back: {
    flex: 1,
  },
  complete: {
    flex: 2,
  },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  errorText: {
    flex: 1,
  },
});
